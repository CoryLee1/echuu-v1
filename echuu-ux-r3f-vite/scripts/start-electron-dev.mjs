import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://127.0.0.1:5174/dressing-room.html';

async function canReach(url) {
  try {
    const response = await fetch(url, { method: 'GET' });
    return response.ok;
  } catch {
    return false;
  }
}

async function waitForServer(url) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < 30_000) {
    if (await canReach(url)) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Timed out waiting for Vite dev server at ${url}`);
}

let viteProcess = null;

if (!(await canReach(devUrl))) {
  console.log(`[electron:dev] starting Vite at ${devUrl}`);
  viteProcess = spawn(npmCommand, ['run', 'dev', '--', '--port', '5174', '--strictPort'], {
    cwd: root,
    env: process.env,
    shell: true,
    stdio: 'inherit',
  });
  await waitForServer(devUrl);
} else {
  console.log(`[electron:dev] using existing Vite server at ${devUrl}`);
}

const electronProcess = spawn(npmCommand, ['exec', 'electron', '.'], {
  cwd: root,
  env: { ...process.env, VITE_DEV_SERVER_URL: devUrl },
  shell: true,
  stdio: 'inherit',
});

electronProcess.on('exit', (code) => {
  if (viteProcess) viteProcess.kill();
  process.exit(code ?? 0);
});
