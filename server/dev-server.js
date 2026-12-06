// Desktop host: serves the built game (dist/) and runs the same Room the phones use.
// Handy for development, or for hosting from a laptop. Phones can join it from a browser.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Room } from '../src/shared/room.js';

const PORT = Number(process.env.PORT) || 7777;
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };

const lan = () => Object.values(os.networkInterfaces()).flat().filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => a.address);

const server = http.createServer((req, res) => {
  let url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/info') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ addresses: lan(), port: PORT })); }
  if (url === '/') url = '/index.html';
  const file = path.normalize(path.join(ROOT, url));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found (did you run "npm run build"?)'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

const sockets = new Map();
let nextClient = 1;
const room = new Room({
  send: (id, data) => { const ws = sockets.get(id); if (ws?.readyState === 1) ws.send(data); },
  broadcast: (data) => { for (const ws of sockets.values()) if (ws.readyState === 1) ws.send(data); },
});

new WebSocketServer({ server, path: '/ws', maxPayload: 8192 }).on('connection', (ws) => {
  const id = 'w' + nextClient++;
  sockets.set(id, ws);
  room.onConnect(id);
  ws.on('message', (raw) => room.onMessage(id, raw.toString()));
  ws.on('close', () => { sockets.delete(id); room.onDisconnect(id); });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('\n  DarwinCars desktop host running.');
  for (const a of lan()) console.log(`    Browser: http://${a}:${PORT}    App "Join by address": ${a}`);
  console.log('');
});
