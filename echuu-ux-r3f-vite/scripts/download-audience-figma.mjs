import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dest = join(__dirname, '../public/figma/audience-view');

const pairs = [
  ['https://www.figma.com/api/mcp/asset/d85c6dc1-a0ef-47fd-a60c-551af6fd9bb2', 'audience-bg-blur.png'],
  ['https://www.figma.com/api/mcp/asset/00e10b68-62de-400f-833d-2c535bd5734a', 'audience-avatar.png'],
  ['https://www.figma.com/api/mcp/asset/ba2bbd75-733e-4798-835c-402e98bf25ed', 'audience-rec-0.png'],
  ['https://www.figma.com/api/mcp/asset/f15de894-b537-4e91-a392-38c11cd73845', 'audience-rec-1.png'],
  ['https://www.figma.com/api/mcp/asset/2cb0574f-6939-4ea9-b7bd-8d29cda42379', 'audience-rec-2.png'],
  ['https://www.figma.com/api/mcp/asset/0261968e-3a50-433a-8742-1373d54ddab8', 'audience-rec-3.png'],
  ['https://www.figma.com/api/mcp/asset/6851c334-034e-4e5b-a011-18fa1e2027be', 'audience-rec-ellipse.svg'],
  ['https://www.figma.com/api/mcp/asset/92539c1e-8209-4820-a689-82d82e3c956d', 'audience-rec-5-bg.png'],
  ['https://www.figma.com/api/mcp/asset/05b52c11-1a8b-41c9-81ce-788758f6cba8', 'audience-stream-poster.png'],
  ['https://www.figma.com/api/mcp/asset/eb20bba4-b7bb-4d71-b4d3-d3cbd8e586aa', 'audience-live-dot.png'],
  ['https://www.figma.com/api/mcp/asset/83b2fafc-31a9-4f61-bbb0-04a6f57bfbeb', 'audience-star-logo.png'],
  ['https://www.figma.com/api/mcp/asset/f8b27989-46f8-4e7b-9873-d7d5ffc74279', 'audience-chat-collapse.png'],
  ['https://www.figma.com/api/mcp/asset/986d1bef-268a-4d7d-8ac6-49563ac246d4', 'audience-social-0.png'],
  ['https://www.figma.com/api/mcp/asset/8fcd3fd4-0290-4fc5-be03-fc83774d891d', 'audience-social-1.png'],
  ['https://www.figma.com/api/mcp/asset/52cb7c48-ef39-469c-be03-81cb15250738', 'audience-social-2.png'],
  ['https://www.figma.com/api/mcp/asset/df9a5208-623d-49cd-8242-0c23a1121ef1', 'audience-social-3.png'],
  ['https://www.figma.com/api/mcp/asset/92cc67ee-c673-47ca-8d3d-b699fa836cea', 'audience-social-4.png'],
  ['https://www.figma.com/api/mcp/asset/b36ca0e4-3dcb-4e20-bf21-d20fd579410e', 'audience-social-5.png'],
  ['https://www.figma.com/api/mcp/asset/78046862-e05b-4087-904d-16565385fbba', 'audience-social-6.png'],
  ['https://www.figma.com/api/mcp/asset/8a1bd011-4d58-4470-8230-f8af6b318bfe', 'audience-social-7.png'],
  ['https://www.figma.com/api/mcp/asset/5172ed2c-c5d9-4b99-8216-63881362d08a', 'audience-social-8.png'],
  ['https://www.figma.com/api/mcp/asset/8be7f9ca-ec10-4605-9b5e-c63eb398b078', 'audience-social-9.png'],
  ['https://www.figma.com/api/mcp/asset/7ac3d4d7-5c4c-40e6-8676-21075254c840', 'audience-web-btn-fullscreen.png'],
  ['https://www.figma.com/api/mcp/asset/499d049a-7615-4af1-a218-676150c06285', 'audience-web-btn-subtitles.png'],
  ['https://www.figma.com/api/mcp/asset/ceaca72d-1697-40d5-97fd-e171ad9dd8c4', 'audience-web-btn-more.png'],
  ['https://www.figma.com/api/mcp/asset/c64d04bf-144c-4c2b-a7ea-01120a481fad', 'audience-web-btn-play.png'],
  ['https://www.figma.com/api/mcp/asset/0a6e28f1-91ed-4924-b2bf-ff5363867d7e', 'audience-web-btn-volume.png'],
  ['https://www.figma.com/api/mcp/asset/22939f47-b4ba-4345-8e8f-4d280128e062', 'audience-web-btn-fwd15.png'],
  ['https://www.figma.com/api/mcp/asset/8e0cc53f-0a7a-4f68-ae71-59494801ebcd', 'audience-web-btn-back15.png'],
];

async function downloadOne(url, name) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 120000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    const buf = Buffer.from(await res.arrayBuffer());
    await writeFile(join(dest, name), buf);
    console.log('ok', name, buf.length);
  } finally {
    clearTimeout(t);
  }
}

await mkdir(dest, { recursive: true });
for (const [url, name] of pairs) {
  try {
    await downloadOne(url, name);
  } catch (e) {
    console.error('FAIL', name, e.message);
  }
}
