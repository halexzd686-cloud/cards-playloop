import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const indexPage = ['../public/index.html', 'text/html'];
const files = new Map([
  ['/', indexPage],
  ['/index.html', indexPage],
  ['/public/index.html', indexPage],
  ['/play.html', ['../public/play.html', 'text/html']],
  ['/public/play.html', ['../public/play.html', 'text/html']],
  ['/card.html', ['../public/card.html', 'text/html']],
  ['/public/card.html', ['../public/card.html', 'text/html']],
  ['/models.html', ['../public/models.html', 'text/html']],
  ['/public/models.html', ['../public/models.html', 'text/html']],
  ['/vfx-gallery.html', ['../public/vfx-gallery.html', 'text/html']],
  ['/public/vfx-gallery.html', ['../public/vfx-gallery.html', 'text/html']],
  ['/css/game.css', ['../public/css/game.css', 'text/css']],
  ['/public/css/game.css', ['../public/css/game.css', 'text/css']],
  ['/css/card.css', ['../public/css/card.css', 'text/css']],
  ['/public/css/card.css', ['../public/css/card.css', 'text/css']],
  ['/vendor/three.module.js', ['../public/vendor/three.module.js', 'text/javascript']],
  ['/vendor/three.core.js', ['../public/vendor/three.core.js', 'text/javascript']],
  ['/public/vendor/three.module.js', ['../public/vendor/three.module.js', 'text/javascript']],
  ['/public/vendor/three.core.js', ['../public/vendor/three.core.js', 'text/javascript']],
]);
const routes = [
  [/^\/src\/([a-z0-9-]+\.js)$/, '../src/', 'text/javascript; charset=utf-8'],
  [/^\/(?:public\/)?(art\/(?:ui|scene|sprite)\/[a-z0-9-]+\.png)$/, '../public/', 'image/png'],
  [/^\/(?:public\/)?(art\/(?:ui|scene|sprite)\/[a-z0-9-]+\.svg)$/, '../public/', 'image/svg+xml; charset=utf-8'],
  [/^\/(?:public\/)?(js\/[a-z0-9-]+\.js)$/, '../public/', 'text/javascript; charset=utf-8'],
  [/^\/(?:public\/)?(vendor\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.js)$/, '../public/', 'text/javascript; charset=utf-8'],
];

const port = Number(process.env.PORT) || 4173;
const host = process.env.HOST || '127.0.0.1';

createServer(async (request, response) => {
  const pathname = request.url.split('?')[0];
  const entry = files.get(pathname);
  let file = entry && [entry[0], `${entry[1]}; charset=utf-8`];
  if (!file) {
    for (const [pattern, base, mime] of routes) {
      const match = pathname.match(pattern);
      if (!match) continue;
      file = [`${base}${match[1]}`, mime];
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
}).listen(port, host, () => {
  console.log(`ABYSS-07 running at http://${host}:${port}/`);
});
