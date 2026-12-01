import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const page = ['../public/play.html', 'text/html'];
const files = new Map([
  ['/', page],
  ['/play.html', page],
  ['/public/play.html', page],
  ['/css/game.css', ['../public/css/game.css', 'text/css']],
  ['/public/css/game.css', ['../public/css/game.css', 'text/css']],
  ['/src/engine.js', ['../src/engine.js', 'text/javascript']],
  ['/src/session.js', ['../src/session.js', 'text/javascript']],
  ['/vendor/three.module.js', ['../public/vendor/three.module.js', 'text/javascript']],
  ['/vendor/three.core.js', ['../public/vendor/three.core.js', 'text/javascript']],
  ['/public/vendor/three.module.js', ['../public/vendor/three.module.js', 'text/javascript']],
  ['/public/vendor/three.core.js', ['../public/vendor/three.core.js', 'text/javascript']],
]);
const routes = [
  [/^\/(?:public\/)?(art\/(?:ui|scene|sprite)\/[a-z0-9-]+\.png)$/, 'image/png'],
  [/^\/(?:public\/)?(js\/[a-z0-9-]+\.js)$/, 'text/javascript; charset=utf-8'],
  [/^\/(?:public\/)?(vendor\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.js)$/, 'text/javascript; charset=utf-8'],
];

createServer(async (request, response) => {
  const pathname = request.url.split('?')[0];
  const entry = files.get(pathname);
  let file = entry && [entry[0], `${entry[1]}; charset=utf-8`];
  if (!file) {
    for (const [pattern, mime] of routes) {
      const match = pathname.match(pattern);
      if (!match) continue;
      file = [`../public/${match[1]}`, mime];
      break;
    }
  }
  if (!file) {
    response.writeHead(404).end('Not found');
    return;
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  try {
    const [path, mime] = file;
    const body = await readFile(new URL(path, import.meta.url));
    response.writeHead(200, { 'Content-Type': mime });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch (error) {
    if (!entry && error.code === 'ENOENT') {
      response.writeHead(404).end('Not found');
      return;
    }
    console.error(error);
    response.writeHead(500).end('Could not read asset');
  }
}).listen(4173, '127.0.0.1', () => {
  console.log('http://127.0.0.1:4173/play.html?v=fear');
});
