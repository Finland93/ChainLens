/** Local preview: npm start */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, normalize, extname } from 'node:path';
const root = join(import.meta.dirname, '..'); const port = Number(process.env.PORT) || 8000;
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
createServer(async (q, s) => {
  const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  try { const b = await readFile(join(root, p.endsWith('/') ? p + 'index.html' : p)); s.writeHead(200, { 'content-type': type[extname(p)] || (p.endsWith('/') ? 'text/html' : 'application/octet-stream') }); s.end(b); } catch { s.writeHead(404); s.end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
