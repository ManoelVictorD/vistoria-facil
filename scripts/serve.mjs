// serve.mjs — servidor estático mínimo para o console-check local.
// Serve o dist/ em 127.0.0.1 com os MIME types certos. Sem dependência.
// Uso: node scripts/serve.mjs [porta]  (padrão 4173)

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';

const root = process.argv[2] ?? 'dist';
const port = Number(process.argv[3] ?? 4173);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    let path = decodeURIComponent(url.pathname);
    if (path === '/' || path === '') path = '/index.html';
    const file = join(root, normalize(path).replace(/^(\.\.[/\\])+/, ''));
    let body;
    try {
      // Sem stat() antes do read: o par stat→read é uma corrida
      // (TOCTOU — CodeQL js/file-system-race). Ler direto e tratar o
      // ENOENT como 404 é atômico o bastante para um servidor de teste.
      body = await readFile(file);
    } catch (error) {
      if (error && error.code === 'ENOENT') {
        res.writeHead(404, { 'content-type': 'text/plain' });
        res.end('not found');
        return;
      }
      throw error;
    }
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(500, { 'content-type': 'text/plain' });
    res.end('error');
  }
});
server.listen(port, '127.0.0.1', () => {
  // eslint-disable-next-line no-console
  console.log(`Servindo ${root} em http://127.0.0.1:${port}/`);
});
