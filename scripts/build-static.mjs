import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const dist = resolve(root, 'dist');

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(resolve(root, 'public'), resolve(dist, 'public'), { recursive: true });
await cp(resolve(root, 'src'), resolve(dist, 'src'), { recursive: true });

const rootIndex = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="refresh" content="0; url=public/card.html">
  <title>ABYSS-07 · 深渊潜航令</title>
  <style>
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #040a14; color: #bae6fd; font-family: system-ui, sans-serif; }
    a { color: #38bdf8; }
  </style>
</head>
<body>
  <p>正在进入 <strong>ABYSS-07 · 深渊潜航令</strong>… 若未自动跳转，请点击 <a href="public/card.html">开始潜航</a>。</p>
  <script>window.location.replace('public/card.html');</script>
</body>
</html>
`;

await writeFile(resolve(dist, 'index.html'), rootIndex, 'utf8');
console.log('Static deploy bundle built at:', dist);
