import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const page = ['../public/play.html', 'text/html'];
const files = new Map([
  ['/', page],
  ['/play.html', page],
  ['/public/play.html', page],
  ['/css/game.css', ['../public/css/game.css', 'text/css']],
  ['/public/css/game.css', ['../public/css/game.css', 'text/css']],
  ['/js/game.js', ['../public/js/game.js', 'text/javascript']],
  ['/public/js/game.js', ['../public/js/game.js', 'text/javascript']],
  ['/src/engine.js', ['../src/engine.js', 'text/javascript']],
  ['/src/session.js', ['../src/session.js', 'text/javascript']],
]);

createServer(async (request, response) => {
  const pathname = request.url.split('?')[0];
  const artwork = pathname.match(/^\/(?:public\/)?(art\/(?:ui|scene)\/[a-z-]+\.png)$/);
  const file = files.get(pathname) ?? (artwork && [`../public/${artwork[1]}`, 'image/png']);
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
    response.writeHead(200, { 'Content-Type': artwork ? mime : `${mime}; charset=utf-8` });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch (error) {
    if (artwork && error.code === 'ENOENT') {
      response.writeHead(404).end('Not found');
      return;
    }
    console.error(error);
    response.writeHead(500).end('Could not read asset');
  }
}).listen(4173, '127.0.0.1', () => {
  console.log('http://127.0.0.1:4173/play.html?v=fear');
});
