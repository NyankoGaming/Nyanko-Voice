'use strict';

const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { EngineManager } = require('./engine.cjs');

const APP_NAME = 'Nyanko Voice Changer';
const PORTABLE_DATA_DIR_NAME = 'NyankoData';
const MIGRATION_STAGE_NAME = '.engine-data.migrating';
app.setName(APP_NAME);
if (process.platform === 'win32') app.setAppUserModelId('com.nyanko.voicechanger');

let mainWindow = null;
let engine = null;
let quitting = false;
let portableMode = false;
let portableDir = null;
const hostNotices = [];

const VIRTUAL_OUTPUT_RE = /(cable input|vb-audio|voicemeeter|magicmic|virtual audio|virtual cable|virtual mic|\bvac\b)/i;

function findVirtualOutput(devices) {
  if (!Array.isArray(devices)) return null;
  const outputs = devices.filter((d) => d && d.output);
  return outputs.find((d) => VIRTUAL_OUTPUT_RE.test(d.name || '')) || null;
}

/* ------------------------------------------------------------------------------------------------
 * Portable data folder
 *
 * When the app runs as the packaged portable exe (or an unpacked build), everything it saves —
 * voices, settings, shared AI models, logs, browser storage — lives in a `NyankoData` folder next
 * to the exe instead of %APPDATA%. Copying that folder together with the exe is a complete backup
 * and restores the whole setup on a fresh Windows install.
 *
 * The first time the portable app runs on a PC that already has a profile library in
 * %APPDATA%\Nyanko Voice Changer, that library is copied into NyankoData (the original is left
 * untouched). Development runs (`npm start`, `npm run dev`) keep using %APPDATA%.
 * Set NYANKO_DATA_DIR to force a specific data folder.
 * ---------------------------------------------------------------------------------------------- */

function isInsideDir(child, parent) {
  const rel = path.relative(path.resolve(parent), path.resolve(child));
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

/** Where NyankoData should live, or null when running from source (normal profile mode). */
function resolvePortableDataCandidate() {
  const override = process.env.NYANKO_DATA_DIR;
  if (override && override.trim()) return path.resolve(override.trim());
  if (!app.isPackaged) return null;
  const portableExeDir = process.env.PORTABLE_EXECUTABLE_DIR;
  if (portableExeDir) return path.join(path.resolve(portableExeDir), PORTABLE_DATA_DIR_NAME);
  const exeDir = path.dirname(app.getPath('exe'));
  // Unpacked build (release\win-unpacked): keep data next to the exe too. Never pick the folder
  // Electron extracts the portable stub into under %TEMP%, or data would disappear on exit.
  if (!isInsideDir(exeDir, os.tmpdir())) return path.join(exeDir, PORTABLE_DATA_DIR_NAME);
  return null;
}

function ensureWritableDir(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, `.nyanko-write-test-${process.pid}`);
    fs.writeFileSync(probe, 'ok');
    fs.rmSync(probe, { force: true });
    return true;
  } catch {
    return false;
  }
}

/** Copies the existing profile library (%APPDATA%) into the portable data folder. */
function migrateProfileData(profileDir, targetDir) {
  const started = Date.now();
  const profileEngineData = path.join(profileDir, 'engine-data');
  const stage = path.join(targetDir, MIGRATION_STAGE_NAME);
  const skipEngineEntries = new Set(['cache', 'tmp', 'logs']);
  try {
    fs.rmSync(stage, { recursive: true, force: true });
    fs.cpSync(profileEngineData, stage, {
      recursive: true,
      force: true,
      filter: (src) => {
        const rel = path.relative(profileEngineData, src);
        if (!rel) return true;
        const parts = rel.split(path.sep);
        if (parts.length === 1 && skipEngineEntries.has(parts[0].toLowerCase())) return false;
        const base = parts[parts.length - 1].toLowerCase();
        if (base.endsWith('.part') || base === '.download.lock') return false;
        return true;
      },
    });

    // Small browser state (onboarding seen, backend fallback notice) carries over too.
    const profileStorage = path.join(profileDir, 'Local Storage');
    if (fs.existsSync(profileStorage)) {
      fs.cpSync(profileStorage, path.join(targetDir, 'Local Storage'), {
        recursive: true,
        force: true,
        filter: (src) => path.basename(src).toLowerCase() !== 'lock',
      });
    }
    const profileConfig = path.join(profileDir, 'nyanko-config.json');
    if (fs.existsSync(profileConfig)) {
      fs.copyFileSync(profileConfig, path.join(targetDir, 'nyanko-config.json'));
    }

    // Rename last so an interrupted copy is retried on the next launch instead of looking migrated.
    fs.renameSync(stage, path.join(targetDir, 'engine-data'));
    return { ok: true, ms: Date.now() - started };
  } catch (err) {
    try {
      fs.rmSync(stage, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
    return { ok: false, error: String(err && err.message ? err.message : err) };
  }
}

/** Decides where app data lives. Runs once at startup, before any window or engine exists. */
function setupDataPaths() {
  const profileDir = app.getPath('userData'); // %APPDATA%\Nyanko Voice Changer
  const candidate = resolvePortableDataCandidate();
  if (!candidate || path.resolve(candidate) === path.resolve(profileDir)) return;

  if (!ensureWritableDir(candidate)) {
    hostNotices.push(`Portable data folder "${candidate}" is not writable; using the user profile folder instead.`);
    return;
  }

  const targetEngineData = path.join(candidate, 'engine-data');
  const profileEngineData = path.join(profileDir, 'engine-data');
  if (!fs.existsSync(targetEngineData) && fs.existsSync(profileEngineData)) {
    const migration = migrateProfileData(profileDir, candidate);
    if (!migration.ok) {
      hostNotices.push(
        `Could not copy the existing library to "${candidate}" (${migration.error}); using the user profile folder instead.`,
      );
      try {
        if (fs.existsSync(candidate) && fs.readdirSync(candidate).length === 0) fs.rmdirSync(candidate);
      } catch {
        /* ignore */
      }
      return;
    }
    hostNotices.push(`Copied your existing library into "${candidate}" (${(migration.ms / 1000).toFixed(1)} s).`);
  }

  app.setPath('userData', candidate);
  try {
    app.setPath('sessionData', candidate);
  } catch {
    /* ignore */
  }
  portableMode = true;
  portableDir = candidate;
}

function resolveEngineDir() {
  const candidates = [];
  if (process.env.NYANKO_ENGINE_DIR) candidates.push(process.env.NYANKO_ENGINE_DIR);
  if (app.isPackaged) candidates.push(path.join(process.resourcesPath, 'engine'));
  candidates.push(path.join(app.getAppPath(), 'engine', 'vcclient-3.0.2-windows-x86_64'));
  candidates.push(path.join(__dirname, '..', 'engine', 'vcclient-3.0.2-windows-x86_64'));
  return candidates.find((dir) => fs.existsSync(path.join(dir, 'vcclient-server.exe'))) || candidates[candidates.length - 1];
}

function getPaths() {
  const userData = app.getPath('userData');
  const engineDir = resolveEngineDir();
  const dataDir = path.join(userData, 'engine-data');
  return {
    appVersion: app.getVersion(),
    userData,
    engineDir,
    dataDir,
    engineLogPath: path.join(dataDir, 'logs', 'vcclient-server.log'),
    configPath: path.join(userData, 'nyanko-config.json'),
    portable: portableMode,
  };
}

/**
 * First-run engine setup: pick the recommended backend (DirectML on this PC) and
 * switch the engine from network mode to real mic → speaker routing.
 */
async function ensureInitialConfig(engineManager) {
  const { configPath } = getPaths();
  let config = {};
  try {
    config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch {
    config = {};
  }
  let changed = false;

  if (!config.backendInitialized) {
    const infoRes = await engineManager.request('GET', '/api/v1/info');
    const info = infoRes.ok ? infoRes.data : null;
    const recommended = info && info.recommended_backend;
    const usable = info && Array.isArray(info.backends)
      ? info.backends.some((b) => b.name === recommended && b.available && b.packaged)
      : false;
    if (usable) {
      const settingsRes = await engineManager.request('GET', '/api/v1/settings');
      const current = settingsRes.ok ? settingsRes.data.settings : null;
      if (current && current.global && current.global.backend !== recommended) {
        await engineManager.request('PATCH', '/api/v1/settings', { body: { backend: recommended } });
      }
    }
    config.backendInitialized = true;
    changed = true;
  }

  if (!config.routeInitialized) {
    const devicesRes = await engineManager.request('GET', '/api/v1/audio/devices');
    const devices = devicesRes.ok ? devicesRes.data.devices : [];
    const virtualOut = findVirtualOutput(devices);
    const routeRes = await engineManager.request('PUT', '/api/v1/route', {
      body: {
        input: 'mic',
        output: 'speaker',
        input_device: null,
        output_device: virtualOut ? virtualOut.id : null,
        monitor_device: null,
      },
    });
    if (routeRes.ok) {
      config.routeInitialized = true;
      changed = true;
    }
  }

  if (changed) {
    try {
      fs.mkdirSync(path.dirname(configPath), { recursive: true });
      fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
    } catch {
      /* ignore */
    }
  }
}

function broadcast(channel, payload) {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(channel, payload);
  }
}

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'build', 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1140,
    minHeight: 720,
    show: false,
    backgroundColor: '#090713',
    title: APP_NAME,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#0a0814',
      symbolColor: '#c4b5fd',
      height: 40,
    },
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
    if (process.env.NYANKO_DEVTOOLS === '1') mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const allowed = devUrl && url.startsWith(devUrl);
    if (!allowed && !url.startsWith('file://')) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });
}

function registerIpc() {
  ipcMain.handle('engine:state', () => (engine ? engine.snapshot() : null));

  ipcMain.handle('engine:restart', async () => {
    if (!engine) return null;
    return engine.restart();
  });

  ipcMain.handle('api:request', async (_event, req) => {
    if (!engine || !req || typeof req !== 'object') {
      return { ok: false, status: 0, error: { code: 'bad_request', message: 'Invalid request' } };
    }
    const { method, path: apiPath, options } = req;
    return engine.request(method, apiPath, options && typeof options === 'object' ? options : {});
  });

  ipcMain.handle('app:info', () => getPaths());

  ipcMain.handle('app:open-external', async (_event, url) => {
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
      await shell.openExternal(url);
      return true;
    }
    return false;
  });

  ipcMain.handle('app:open-data-dir', async () => {
    const { dataDir } = getPaths();
    fs.mkdirSync(dataDir, { recursive: true });
    const err = await shell.openPath(dataDir);
    return err || null;
  });

  ipcMain.handle('app:open-engine-log', async () => {
    const { engineLogPath } = getPaths();
    if (!fs.existsSync(engineLogPath)) {
      return 'The engine log file does not exist yet.';
    }
    const err = await shell.openPath(engineLogPath);
    return err || null;
  });

  ipcMain.handle('app:show-error', async (_event, title, message) => {
    await dialog.showMessageBox(mainWindow, { type: 'error', title: title || APP_NAME, message: message || '' });
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  // Must happen before the first window exists so Chromium picks up the portable userData folder.
  setupDataPaths();

  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    const paths = getPaths();
    engine = new EngineManager({ engineDir: paths.engineDir, dataDir: paths.dataDir });
    for (const note of hostNotices) engine.appendLog(`[host] ${note}`);
    if (portableMode && portableDir) engine.appendLog(`[host] portable data folder: ${portableDir}`);
    engine.onBeforeReady = () => ensureInitialConfig(engine);
    engine.on('state', (snapshot) => broadcast('engine:state', snapshot));
    engine.on('status', (status) => broadcast('engine:status', status));

    registerIpc();
    createWindow();
    engine.start().catch((err) => {
      engine.setPhase('failed', String(err && err.message ? err.message : err));
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    app.quit();
  });

  app.on('before-quit', () => {
    quitting = true;
    if (engine) engine.shutdownSync();
  });

  app.on('will-quit', () => {
    if (engine) engine.shutdownSync();
  });

  process.on('exit', () => {
    if (engine && !quitting) engine.shutdownSync();
  });
}
