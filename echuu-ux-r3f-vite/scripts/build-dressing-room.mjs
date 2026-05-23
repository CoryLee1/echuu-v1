import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');
const dressingHtml = path.join(distDir, 'dressing-room.html');
const indexHtml = path.join(distDir, 'index.html');

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: root,
    env: { ...process.env, ECHUU_DRESSING_ROOM_ONLY: '1' },
    stdio: 'inherit',
    shell: true,
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

console.log('[build:dressing-room] typecheck…');
run('npx', ['tsc', '-b']);

console.log('[build:dressing-room] vite build (dressing room only)…');
run('npx', ['vite', 'build']);

if (!existsSync(dressingHtml)) {
  console.error('[build:dressing-room] missing dist/dressing-room.html');
  process.exit(1);
}

const html = readFileSync(dressingHtml, 'utf8');
writeFileSync(indexHtml, html);
console.log('[build:dressing-room] wrote dist/index.html for Tauri');
