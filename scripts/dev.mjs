import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import electronPath from 'electron';

const server = await createServer({ server: { port: 5173, strictPort: true } });
await server.listen();
const address = server.resolvedUrls?.local?.[0] ?? 'http://localhost:5173/';
console.log(`[nyanko] Vite dev server: ${address}`);

const child = spawn(electronPath, ['.'], {
  stdio: 'inherit',
  env: { ...process.env, VITE_DEV_SERVER_URL: address },
});

let closing = false;
async function shutdown(code) {
  if (closing) return;
  closing = true;
  try {
    await server.close();
  } catch {
    /* ignore */
  }
  process.exit(code ?? 0);
}

child.on('close', (code) => shutdown(code ?? 0));
child.on('error', (err) => {
  console.error('[nyanko] Failed to launch Electron:', err);
  shutdown(1);
});
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    try {
      child.kill();
    } catch {
      /* ignore */
    }
  });
}
