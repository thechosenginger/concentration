/* eslint-disable */
import { spawn } from 'child_process';
import { join } from 'path';

declare global {
  var __API_PROCESS__: ReturnType<typeof spawn> | undefined;
}

/** Starts the built API (in-memory storage) for the e2e tests. */
module.exports = async function () {
  const port = process.env.PORT ?? '3333';
  process.env.PORT = port;
  const main = join(__dirname, '../../../../dist/apps/api/main.js');
  const child = spawn(process.execPath, [main], {
    env: { ...process.env, PORT: port, NODE_ENV: 'test', MONGODB_URI: '' },
    stdio: 'inherit',
  });
  globalThis.__API_PROCESS__ = child;

  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://localhost:${port}/api/health`);
      if (res.ok) return;
    } catch {
      // not ready yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  child.kill();
  throw new Error('API did not start');
};
