import { createServer } from 'node:http';
import { build } from './build.mjs';

const port = Number(process.env.PORT || 5173);
const host = '127.0.0.1';
createServer((request, response) => {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  if (!['/', '/index.html'].includes(pathname)) {
    response.writeHead(404).end();
    return;
  }
  try {
    // Always assemble fresh source on refresh; project data isn't modified.
    const html = build({ write: false });
    response.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'});
    response.end(html);
  } catch (error) {
    response.writeHead(500, {'Content-Type':'text/plain; charset=utf-8'});
    response.end(String(error.stack || error));
    console.error(error);
  }
}).listen(port, host, () => console.log('Kent Atölyesi: http://'+host+':'+port+' (refresh after editing)'));
