/**
 * Git 不包含 128MB HDR；克隆后从 monorepo 根目录复制到 public/assets/loading/。
 * 在 `echuu-ux-r3f-vite` 目录下执行 npm install 时会自动运行。
 */
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const viteRoot = join(__dirname, '..');
const destDir = join(viteRoot, 'public', 'assets', 'loading');
const destHdr = join(destDir, 'HDR_IntoTheClouds__38_.HDR');

const candidates = [
  join(viteRoot, '..', 'public', 'r3f_export', 'textures', 'HDR_IntoTheClouds__38_.HDR'),
  join(viteRoot, '..', 'echuu-ux-r3f-vite', 'public', 'assets', 'loading', 'HDR_IntoTheClouds__38_.HDR'),
];

if (existsSync(destHdr)) {
  process.exit(0);
}

const src = candidates.find((path) => existsSync(path));
if (!src) {
  console.warn(
    '[echuu-ux-r3f-vite] HDR_IntoTheClouds__38_.HDR missing. Copy to public/assets/loading/ from repo public/r3f_export/textures/ (needed for PlaygroundSky / R3F Environment).',
  );
  process.exit(0);
}

mkdirSync(destDir, { recursive: true });
copyFileSync(src, destHdr);
console.log('[echuu-ux-r3f-vite] Copied HDR for R3F sky from', src);
