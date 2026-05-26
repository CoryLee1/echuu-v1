#!/usr/bin/env node
// Bundle a curated set of system / open-source fonts into public/fonts/.
// LICENSE RED LINE: commercial fonts (Hanyi/方正/文鼎/造字工房) MUST NOT be added to premium.
// They can only enter via user upload at runtime.
//
// Run via `node scripts/bundle-fonts.mjs`. Skips files it cannot find without erroring.

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_BUILTIN = path.join(ROOT, 'public', 'fonts', 'built-in');
const OUT_PREMIUM = path.join(ROOT, 'public', 'fonts', 'premium');
const MANIFEST_PATH = path.join(ROOT, 'public', 'fonts', 'manifest.json');

const SYSTEM_FONT_DIRS = [
  // Per-user fonts (Windows 10+ user-installed without admin)
  path.join(process.env.LOCALAPPDATA ?? '', 'Microsoft', 'Windows', 'Fonts'),
  // System fonts
  path.join(process.env.WINDIR ?? 'C:\\Windows', 'Fonts'),
];

// IMPORTANT: only OFL / Apache / public domain / Microsoft system fonts here.
// If you add an entry, verify the license allows redistribution in our app.
const BUILT_IN_FONTS = [
  { id: 'inter', family: 'Inter', displayName: 'Inter', file: 'Inter-Regular.ttf', category: 'sans', languages: ['en'], license: 'OFL' },
  { id: 'inter-bold', family: 'Inter', displayName: 'Inter Bold', file: 'Inter-Bold.ttf', category: 'sans', languages: ['en'], license: 'OFL' },
  { id: 'noto-sans-sc', family: 'Noto Sans SC', displayName: 'Noto 思源黑体', file: 'NotoSansSC-Regular.otf', category: 'sans', languages: ['zh', 'en'], license: 'OFL' },
  { id: 'noto-serif-sc', family: 'Noto Serif SC', displayName: 'Noto 思源宋体', file: 'NotoSerifSC-Regular.otf', category: 'serif', languages: ['zh', 'en'], license: 'OFL' },
  { id: 'noto-sans-jp', family: 'Noto Sans JP', displayName: 'Noto Sans 日本語', file: 'NotoSansJP-Regular.otf', category: 'sans', languages: ['ja', 'en'], license: 'OFL' },
  { id: 'jetbrains-mono', family: 'JetBrains Mono', displayName: 'JetBrains Mono', file: 'JetBrainsMono-Regular.ttf', category: 'mono', languages: ['en'], license: 'OFL' },
  { id: 'press-start-2p', family: 'Press Start 2P', displayName: 'Press Start 2P', file: 'PressStart2P-Regular.ttf', category: 'pixel', languages: ['en'], license: 'OFL' },
  { id: 'caveat', family: 'Caveat', displayName: 'Caveat (Handwriting)', file: 'Caveat-Regular.ttf', category: 'handwriting', languages: ['en'], license: 'OFL' },
  { id: 'pacifico', family: 'Pacifico', displayName: 'Pacifico', file: 'Pacifico-Regular.ttf', category: 'display', languages: ['en'], license: 'OFL' },
  { id: 'orbitron', family: 'Orbitron', displayName: 'Orbitron', file: 'Orbitron-Regular.ttf', category: 'display', languages: ['en'], license: 'OFL' },
];

// Premium entries — only LIST them in manifest if file is present locally.
// All listed here MUST be OFL or otherwise commercially-licensed for redistribution.
const PREMIUM_FONTS = [
  { id: 'noto-sans-sc-black', family: 'Noto Sans SC', displayName: 'Noto SC Black', file: 'NotoSansSC-Black.otf', category: 'sans', languages: ['zh', 'en'], tier: 'creator', license: 'OFL' },
  { id: 'noto-serif-sc-bold', family: 'Noto Serif SC', displayName: 'Noto Serif SC Bold', file: 'NotoSerifSC-Bold.otf', category: 'serif', languages: ['zh', 'en'], tier: 'creator', license: 'OFL' },
  { id: 'lxgw-wenkai', family: 'LXGW WenKai', displayName: '霞鹜文楷', file: 'LXGWWenKai-Regular.ttf', category: 'handwriting', languages: ['zh', 'en'], tier: 'creator', license: 'OFL' },
  { id: 'sarasa-gothic-sc', family: 'Sarasa Gothic SC', displayName: '更纱黑体 SC', file: 'SarasaGothicSC-Regular.ttf', category: 'sans', languages: ['zh', 'en', 'ja'], tier: 'creator', license: 'OFL' },
  { id: 'maple-mono', family: 'Maple Mono', displayName: 'Maple Mono', file: 'MapleMono-Regular.ttf', category: 'mono', languages: ['en'], tier: 'spark', license: 'OFL' },
  { id: 'fusion-pixel', family: 'Fusion Pixel', displayName: 'Fusion Pixel 12px', file: 'FusionPixel12pxProportional-Regular.ttf', category: 'pixel', languages: ['zh', 'en', 'ja'], tier: 'creator', license: 'OFL' },
];

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function findInSystemDirs(filename) {
  for (const dir of SYSTEM_FONT_DIRS) {
    if (!dir) continue;
    const candidate = path.join(dir, filename);
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // continue
    }
  }
  return null;
}

async function copyIfFound(entry, destDir) {
  const source = await findInSystemDirs(entry.file);
  if (!source) return null;
  const dest = path.join(destDir, entry.file);
  await fs.copyFile(source, dest);
  return dest;
}

async function main() {
  await ensureDir(OUT_BUILTIN);
  await ensureDir(OUT_PREMIUM);

  const manifest = { generatedAt: Date.now(), builtIn: [], premium: [] };
  let copiedBuiltIn = 0;
  let copiedPremium = 0;
  let skipped = 0;

  for (const entry of BUILT_IN_FONTS) {
    const dest = await copyIfFound(entry, OUT_BUILTIN);
    if (dest) {
      copiedBuiltIn += 1;
      manifest.builtIn.push({
        id: entry.id,
        family: entry.family,
        displayName: entry.displayName,
        file: `/fonts/built-in/${entry.file}`,
        category: entry.category,
        languages: entry.languages,
        license: entry.license,
        source: 'builtin',
      });
    } else {
      skipped += 1;
    }
  }

  for (const entry of PREMIUM_FONTS) {
    const dest = await copyIfFound(entry, OUT_PREMIUM);
    if (dest) {
      copiedPremium += 1;
      manifest.premium.push({
        id: entry.id,
        family: entry.family,
        displayName: entry.displayName,
        file: `/fonts/premium/${entry.file}`,
        category: entry.category,
        languages: entry.languages,
        tier: entry.tier,
        license: entry.license,
        source: 'premium',
      });
    } else {
      skipped += 1;
    }
  }

  await fs.writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2), 'utf8');

  // eslint-disable-next-line no-console
  console.log(`Built-in fonts copied: ${copiedBuiltIn}`);
  // eslint-disable-next-line no-console
  console.log(`Premium fonts copied:  ${copiedPremium}`);
  // eslint-disable-next-line no-console
  console.log(`Skipped (not found):   ${skipped}`);
  // eslint-disable-next-line no-console
  console.log(`Manifest written: ${path.relative(ROOT, MANIFEST_PATH)}`);
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('bundle-fonts failed:', error);
  process.exit(1);
});
