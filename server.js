// DarwinCars LAN server: serves the game and runs the lobby/race relay.
// Run on any computer on the Wi-Fi; phones open the printed address.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { WebSocketServer } = require('ws');

const PORT = Number(process.env.PORT) || 3000;
const PUB = path.join(__dirname, 'public');
const MAX_PLAYERS = 8;
const FINISH_GRACE_MS = 20000; // time left for others after the first finisher
const START_DELAY_MS = 4000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === 'IPv4' && !a.internal) out.push(`http://${a.address}:${PORT}`);
    }
  }
  return out;
}

const server = http.createServer((req, res) => {
  let url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/info') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ addresses: lanAddresses() }));
  }
  if (url === '/') url = '/index.html';
  const file = path.normalize(path.join(PUB, url));
  if (!file.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  });
});

// ---------------- Game room (one room per server = one Wi-Fi party) ----------------
const room = {
  players: new Map(), // id -> player
  hostId: null,
  phase: 'lobby', // lobby | race | results
  trackId: 'meadow',
  laps: 3,
  race: null, // { participants:[ids], finishes:[{id,time}], graceTimer }
};
let nextId = 1;

function publicPlayer(p) {
  return { id: p.id, name: p.name, character: p.character, skin: p.skin, isBot: p.isBot, ownerId: p.ownerId };
}
function lobbyMsg() {
  return {
    t: 'lobby',
    hostId: room.hostId,
    phase: room.phase,
    trackId: room.trackId,
    laps: room.laps,
    players: [...room.players.values()].map(publicPlayer),
  };
}
function send(ws, msg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); }
function broadcast(msg, exceptWs) {
  const s = JSON.stringify(msg);
  for (const c of wss.clients) if (c !== exceptWs && c.readyState === 1) c.send(s);
}
const humans = () => [...room.players.values()].filter((p) => !p.isBot);
const clean = (s, n) => String(s ?? '').replace(/[<>]/g, '').trim().slice(0, n);

function ownsId(ws, id) {
  const p = room.players.get(id);
  return p && (p.id === ws.playerId || p.ownerId === ws.playerId);
}

function startRace() {
  if (room.race?.graceTimer) clearTimeout(room.race.graceTimer);
  const ids = [...room.players.keys()];
  // shuffle grid order
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  room.phase = 'race';
  room.race = { participants: ids, finishes: [], graceTimer: null, progress: {} };
  broadcast({
    t: 'race-start',
    trackId: room.trackId,
    laps: room.laps,
    startDelay: START_DELAY_MS,
    grid: ids.map((id) => publicPlayer(room.players.get(id))),
  });
  broadcast(lobbyMsg());
}

function finishRace() {
  if (!room.race || room.phase !== 'race') return;
  if (room.race.graceTimer) clearTimeout(room.race.graceTimer);
  const r = room.race;
  const finishedIds = new Set(r.finishes.map((f) => f.id));
  const rest = r.participants
    .filter((id) => !finishedIds.has(id) && room.players.has(id))
    .sort((a, b) => (r.progress[b] || 0) - (r.progress[a] || 0));
  const standings = [
    ...r.finishes.map((f) => ({ id: f.id, time: f.time })),
    ...rest.map((id) => ({ id, time: null })),
  ].map((s, i) => {
    const p = room.players.get(s.id);
    return { ...s, place: i + 1, name: p?.name ?? s.name ?? '?', character: p?.character, skin: p?.skin };
  });
  room.phase = 'results';
  broadcast({ t: 'results', standings });
  broadcast(lobbyMsg());
}

function checkRaceEnd() {
  if (room.phase !== 'race') return;
  const r = room.race;
  const live = r.participants.filter((id) => room.players.has(id));
  const done = new Set(r.finishes.map((f) => f.id));
  if (live.length === 0 || live.every((id) => done.has(id))) return finishRace();
  // all humans done -> no reason to wait for bots
  const liveHumans = live.filter((id) => !room.players.get(id).isBot);
  if (liveHumans.length > 0 && liveHumans.every((id) => done.has(id))) return finishRace();
}

const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    const me = room.players.get(ws.playerId);
    const isHost = ws.playerId && ws.playerId === room.hostId;

    switch (m.t) {
      case 'hello': {
        if (me) return;
        if (room.players.size >= MAX_PLAYERS) return send(ws, { t: 'error', msg: 'Lobby is full (8 racers max).' });
        const id = 'p' + nextId++;
        ws.playerId = id;
        room.players.set(id, {
          id, ws, isBot: false, ownerId: null,
          name: clean(m.name, 14) || 'Racer',
          character: clean(m.character, 20) || 'ziggy',
          skin: clean(m.skin, 20) || 'cherry',
        });
        if (!room.hostId) room.hostId = id;
        send(ws, { t: 'welcome', id });
        broadcast(lobbyMsg());
        if (room.phase !== 'lobby') send(ws, { t: 'spectate' });
        return;
      }
      case 'profile': {
        if (!me) return;
        if (m.name !== undefined) me.name = clean(m.name, 14) || me.name;
        if (m.character) me.character = clean(m.character, 20);
        if (m.skin) me.skin = clean(m.skin, 20);
        return broadcast(lobbyMsg());
      }
      case 'config': {
        if (!isHost || room.phase === 'race') return;
        if (typeof m.trackId === 'string') room.trackId = clean(m.trackId, 20);
        if (Number.isInteger(m.laps)) room.laps = Math.max(1, Math.min(5, m.laps));
        return broadcast(lobbyMsg());
      }
      case 'add-bot': {
        if (!isHost || room.phase === 'race' || room.players.size >= MAX_PLAYERS) return;
        const id = 'b' + nextId++;
        room.players.set(id, {
          id, ws: null, isBot: true, ownerId: ws.playerId,
          name: clean(m.name, 14) || 'Bot', character: clean(m.character, 20) || 'bolt', skin: clean(m.skin, 20) || 'ocean',
        });
        return broadcast(lobbyMsg());
      }
      case 'remove-bot': {
        if (!isHost || room.phase === 'race') return;
        const bots = [...room.players.values()].filter((p) => p.isBot);
        const victim = bots.find((b) => b.id === m.id) || bots[bots.length - 1];
        if (victim) room.players.delete(victim.id);
        return broadcast(lobbyMsg());
      }
      case 'start': {
        if (!isHost || room.phase === 'race') return;
        return startRace();
      }
      case 'to-lobby': {
        if (!isHost || room.phase === 'race') return;
        room.phase = 'lobby';
        return broadcast(lobbyMsg());
      }
      case 'state': {
        if (room.phase !== 'race' || !ownsId(ws, m.id)) return;
        room.race.progress[m.id] = m.prog;
        const s = JSON.stringify(m);
        for (const c of wss.clients) if (c !== ws && c.readyState === 1) c.send(s);
        return;
      }
      case 'event': {
        if (room.phase !== 'race') return;
        return broadcast(m, ws);
      }
      case 'finish': {
        if (room.phase !== 'race' || !ownsId(ws, m.id)) return;
        const r = room.race;
        if (r.finishes.some((f) => f.id === m.id)) return;
        r.finishes.push({ id: m.id, time: Number(m.time) || 0 });
        broadcast({ t: 'finished', id: m.id, time: m.time, place: r.finishes.length });
        if (r.finishes.length === 1) r.graceTimer = setTimeout(finishRace, FINISH_GRACE_MS);
        return checkRaceEnd();
      }
    }
  });

  ws.on('close', () => {
    const id = ws.playerId;
    if (!id) return;
    room.players.delete(id);
    // bots belong to the client that simulates them
    for (const p of [...room.players.values()]) if (p.ownerId === id) room.players.delete(p.id);
    if (room.hostId === id) {
      const h = humans()[0];
      room.hostId = h ? h.id : null;
    }
    if (room.players.size === 0) {
      if (room.race?.graceTimer) clearTimeout(room.race.graceTimer);
      room.phase = 'lobby';
      room.race = null;
    }
    broadcast({ t: 'left', id });
    checkRaceEnd();
    broadcast(lobbyMsg());
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('\n  DarwinCars server running!\n');
  const addrs = lanAddresses();
  if (addrs.length) {
    console.log('  On phones connected to the same Wi-Fi, open:');
    for (const a of addrs) console.log('    ' + a);
  } else {
    console.log(`  No network address found. Open http://localhost:${PORT} on this computer.`);
  }
  console.log('');
});
