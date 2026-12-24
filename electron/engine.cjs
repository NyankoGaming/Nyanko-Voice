'use strict';

const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const net = require('node:net');
const { EventEmitter } = require('node:events');
const { Readable } = require('node:stream');

const ENGINE_EXE = 'vcclient-server.exe';

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Owns the bundled VC Client v3 server process and exposes a tiny HTTP/WS client for it.
 * Emits:
 *   'state'  (snapshot)  - lifecycle changes
 *   'status' (status)    - status frames relayed from /ws/events
 */
class EngineManager extends EventEmitter {
  constructor({ engineDir, dataDir }) {
    super();
    this.engineDir = engineDir;
    this.dataDir = dataDir;
    this.child = null;
    this.port = null;
    this.phase = 'starting';
    this.error = null;
    this.version = null;
    this.logs = [];
    this.restarts = 0;
    this.stopping = false;
    this.ws = null;
    this.wsRetryTimer = null;
    this.restartTimer = null;
    this.readyInfo = null;
    this.onBeforeReady = null;
  }

  get exePath() {
    return path.join(this.engineDir, ENGINE_EXE);
  }

  get baseUrl() {
    return this.port ? `http://127.0.0.1:${this.port}` : null;
  }

  snapshot() {
    return {
      phase: this.phase,
      error: this.error,
      port: this.port,
      pid: this.child ? this.child.pid : null,
      version: this.version,
      logs: this.logs.slice(-120),
    };
  }

  setPhase(phase, error = null) {
    this.phase = phase;
    this.error = error;
    this.emit('state', this.snapshot());
  }

  appendLog(chunk) {
    const text = String(chunk);
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trimEnd();
      if (!trimmed) continue;
      this.logs.push(trimmed);
    }
    if (this.logs.length > 500) this.logs.splice(0, this.logs.length - 500);
  }

  async start() {
    if (this.child) return;
    this.stopping = false;
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    this.error = null;
    if (this.phase !== 'restarting') this.setPhase('starting');

    if (!fs.existsSync(this.exePath)) {
      this.setPhase('failed', `Conversion engine not found at ${this.exePath}`);
      return;
    }

    try {
      await fsp.mkdir(this.dataDir, { recursive: true });
      this.port = await getFreePort();
    } catch (err) {
      this.setPhase('failed', `Could not prepare the engine: ${err.message}`);
      return;
    }

    let child;
    try {
      child = spawn(
        this.exePath,
        ['--data-dir', this.dataDir, '--listen', '127.0.0.1', '--port', String(this.port)],
        {
          cwd: this.engineDir,
          windowsHide: true,
          stdio: ['ignore', 'pipe', 'pipe'],
        },
      );
    } catch (err) {
      this.setPhase('failed', `Could not start the engine: ${err.message}`);
      return;
    }

    this.child = child;
    child.stdout.on('data', (d) => this.appendLog(d));
    child.stderr.on('data', (d) => this.appendLog(d));
    child.once('error', (err) => {
      this.appendLog(`[host] engine process error: ${err.message}`);
    });
    child.once('exit', (code, signal) => {
      this.appendLog(`[host] engine exited (code=${code}, signal=${signal})`);
      this.child = null;
      this.closeEvents();
      if (this.stopping) {
        this.setPhase('stopped');
        return;
      }
      if (this.restarts >= 5) {
        this.setPhase('failed', `The voice engine stopped unexpectedly (exit code ${code ?? 'unknown'}).`);
        return;
      }
      this.restarts += 1;
      this.setPhase('restarting', `The voice engine stopped unexpectedly. Restarting (${this.restarts}/5)…`);
      this.restartTimer = setTimeout(() => {
        this.start().catch((err) => this.setPhase('failed', String(err && err.message ? err.message : err)));
      }, Math.min(1000 * this.restarts, 5000));
    });

    const info = await this.waitForReady(20000);
    if (!info) {
      // The exit handler (or timeout) reports the failure.
      if (this.child && !this.stopping) {
        this.appendLog('[host] engine did not become ready in time; killing it.');
        this.killChild();
      }
      if (!this.stopping && this.phase !== 'failed') {
        this.setPhase('failed', 'The voice engine did not respond in time.');
      }
      return;
    }

    this.readyInfo = info;
    this.version = info.version || null;
    this.restarts = 0;

    if (typeof this.onBeforeReady === 'function') {
      try {
        await this.onBeforeReady(this);
      } catch (err) {
        this.appendLog(`[host] first-run setup failed: ${err && err.message ? err.message : err}`);
      }
    }
    if (this.stopping || !this.child) return;

    this.connectEvents();
    this.setPhase('ready');
  }

  async waitForReady(timeoutMs) {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      if (!this.child) return null;
      try {
        const res = await fetch(`${this.baseUrl}/api/v1/info`, { signal: AbortSignal.timeout(1500) });
        if (res.ok) return await res.json();
      } catch {
        // not up yet
      }
      await sleep(200);
    }
    return null;
  }

  killChild() {
    const child = this.child;
    if (!child || !child.pid) return;
    try {
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
      } else {
        child.kill('SIGKILL');
      }
    } catch {
      try {
        child.kill();
      } catch {
        /* ignore */
      }
    }
  }

  async stop() {
    this.stopping = true;
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.wsRetryTimer) {
      clearTimeout(this.wsRetryTimer);
      this.wsRetryTimer = null;
    }
    this.closeEvents();
    const child = this.child;
    this.killChild();
    if (child) {
      await Promise.race([
        new Promise((resolve) => child.once('exit', resolve)),
        sleep(3000),
      ]);
    }
    this.child = null;
  }

  /** Synchronous best-effort kill, used while the app is quitting. */
  shutdownSync() {
    this.stopping = true;
    if (this.restartTimer) clearTimeout(this.restartTimer);
    if (this.wsRetryTimer) clearTimeout(this.wsRetryTimer);
    this.closeEvents();
    this.killChild();
    this.child = null;
  }

  async restart() {
    await this.stop();
    this.restarts = 0;
    this.phase = 'starting';
    await this.start();
    return this.snapshot();
  }

  closeEvents() {
    if (this.ws) {
      const ws = this.ws;
      this.ws = null;
      try {
        ws.close();
      } catch {
        /* ignore */
      }
    }
  }

  scheduleEventsReconnect() {
    if (this.wsRetryTimer || this.stopping) return;
    this.wsRetryTimer = setTimeout(() => {
      this.wsRetryTimer = null;
      if (!this.stopping && this.child && this.phase === 'ready') this.connectEvents();
    }, 1000);
  }

  connectEvents() {
    this.closeEvents();
    if (typeof WebSocket === 'undefined') return;
    let ws;
    try {
      ws = new WebSocket(`ws://127.0.0.1:${this.port}/ws/events`);
    } catch {
      this.scheduleEventsReconnect();
      return;
    }
    this.ws = ws;
    ws.addEventListener('message', (ev) => {
      if (this.ws !== ws) return;
      try {
        const text = typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString('utf8');
        const msg = JSON.parse(text);
        if (msg && msg.type === 'status') this.emit('status', msg);
      } catch {
        /* ignore malformed frames */
      }
    });
    ws.addEventListener('close', () => {
      if (this.ws === ws) this.ws = null;
      if (!this.stopping && this.child && this.phase === 'ready') this.scheduleEventsReconnect();
    });
    ws.addEventListener('error', () => {
      try {
        ws.close();
      } catch {
        /* ignore */
      }
    });
  }

  /**
   * Calls the engine REST API.
   * options: { body?: object, filePath?: string, buffer?: Uint8Array, contentType?: string,
   *            responseType?: 'base64', timeoutMs?: number }
   * Returns { ok, status, data } or { ok:false, status, error:{ code, message } }.
   */
  async request(method, apiPath, options = {}) {
    const m = String(method || 'GET').toUpperCase();
    if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(m)) {
      return { ok: false, status: 0, error: { code: 'bad_request', message: `Unsupported method ${m}` } };
    }
    if (typeof apiPath !== 'string' || !apiPath.startsWith('/api/v1/')) {
      return { ok: false, status: 0, error: { code: 'bad_request', message: 'Invalid API path' } };
    }
    if (!this.baseUrl || !this.child) {
      return { ok: false, status: 0, error: { code: 'engine_unavailable', message: 'The voice engine is not running yet.' } };
    }

    const url = this.baseUrl + apiPath;
    const headers = {};
    let body;
    let duplex;
    let isStream = false;

    try {
      if (options && options.filePath) {
        const stat = await fsp.stat(options.filePath);
        if (!stat.isFile()) throw new Error('Not a file');
        body = Readable.toWeb(fs.createReadStream(options.filePath));
        duplex = 'half';
        isStream = true;
        headers['Content-Type'] = options.contentType || 'application/octet-stream';
        headers['Content-Length'] = String(stat.size);
      } else if (options && options.buffer) {
        body = Buffer.from(options.buffer);
        isStream = true;
        headers['Content-Type'] = options.contentType || 'application/octet-stream';
        headers['Content-Length'] = String(body.length);
      } else if (options && options.body !== undefined) {
        body = JSON.stringify(options.body);
        headers['Content-Type'] = 'application/json';
      }
    } catch (err) {
      return { ok: false, status: 0, error: { code: 'file_error', message: String(err && err.message ? err.message : err) } };
    }

    const timeoutMs = options && options.timeoutMs ? options.timeoutMs : (isStream ? 900000 : 45000);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(url, {
        method: m,
        headers,
        body,
        duplex,
        signal: controller.signal,
      });

      if (options && options.responseType === 'base64') {
        const ab = await res.arrayBuffer();
        if (!res.ok) {
          let parsed = null;
          try {
            parsed = JSON.parse(Buffer.from(ab).toString('utf8'));
          } catch {
            /* ignore */
          }
          const err = parsed && parsed.error ? parsed.error : { code: 'http_error', message: `The engine returned HTTP ${res.status}.` };
          return { ok: false, status: res.status, error: { code: err.code || 'http_error', message: err.message || `HTTP ${res.status}` } };
        }
        return {
          ok: true,
          status: res.status,
          data: {
            base64: Buffer.from(ab).toString('base64'),
            contentType: res.headers.get('content-type') || 'application/octet-stream',
          },
        };
      }

      const text = await res.text();
      let data = null;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = text;
        }
      }
      if (!res.ok) {
        const err = data && typeof data === 'object' && data.error ? data.error : null;
        return {
          ok: false,
          status: res.status,
          error: {
            code: (err && err.code) || 'http_error',
            message: (err && err.message) || (typeof data === 'string' && data.trim()) || `The engine returned HTTP ${res.status}.`,
          },
        };
      }
      return { ok: true, status: res.status, data };
    } catch (err) {
      const aborted = err && (err.name === 'AbortError' || err.name === 'TimeoutError');
      return {
        ok: false,
        status: 0,
        error: {
          code: aborted ? 'timeout' : 'network',
          message: aborted
            ? 'The voice engine took too long to respond.'
            : `Could not reach the voice engine: ${err && err.message ? err.message : err}`,
        },
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

module.exports = { EngineManager, getFreePort };
