import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { CHARACTERS, SKINS, TRACKS, ITEMS, BOT_NAMES, byId } from './shared/data.js';
import { buildTrack } from './shared/track.js';
import { PROTOCOL } from './shared/room.js';
import { isNative, WebSocketConn, NativeConn, HostSession, discoverHosts, GAME_PORT } from './net/net.js';
import { RaceClient } from './game/race.js';
import { RaceView } from './render/view.js';
import { Turntable, portrait, kartShot } from './render/showroom.js';
import { Sound } from './ui/sound.js';

const $ = (s) => document.querySelector(s);
const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
const AUTOPILOT = new URLSearchParams(location.search).has('autopilot'); // testing aid: steer for me
if (!isTouch) document.body.classList.add('no-touch');
document.addEventListener('gesturestart', (e) => e.preventDefault());

const sound = new Sound();
const buzz = (heavy) => {
  if (isNative) Haptics.impact({ style: heavy ? ImpactStyle.Heavy : ImpactStyle.Light }).catch(() => {});
  else navigator.vibrate?.(heavy ? 120 : 30);
};

// ---------------------------------------------------------------- profile
const saved = JSON.parse(localStorage.getItem('darwincars.profile') || '{}');
const pick = (list) => list[Math.floor(Math.random() * list.length)].id;
const profile = {
  name: saved.name || '',
  character: byId(CHARACTERS, saved.character).id === saved.character ? saved.character : pick(CHARACTERS),
  skin: byId(SKINS, saved.skin).id === saved.skin ? saved.skin : pick(SKINS),
};
const saveProfile = () => localStorage.setItem('darwincars.profile', JSON.stringify(profile));

const S = { conn: null, host: null, myId: null, lobby: null, race: null, view: null, screen: 'home' };
const trackCache = {};
const getTrack = (id) => (trackCache[id] ||= buildTrack(byId(TRACKS, id)));

function show(id) {
  S.screen = id;
  document.querySelectorAll('.screen').forEach((el) => el.classList.toggle('active', el.id === 'screen-' + id));
}
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}
const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const fmtTime = (ms) => {
  if (ms == null) return '—';
  const s = Math.max(0, ms) / 1000;
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ---------------------------------------------------------------- garage
const turntable = new Turntable($('#turntable'));
function renderGarage() {
  $('#name').value = profile.name;
  const chars = $('#chars'); chars.innerHTML = '';
  for (const ch of CHARACTERS) {
    const b = document.createElement('button');
    b.className = 'chip' + (ch.id === profile.character ? ' sel' : '');
    b.innerHTML = `<img alt="" src="${portrait(ch.id)}">${ch.name}`;
    b.onclick = () => { profile.character = ch.id; saveProfile(); renderGarage(); };
    chars.appendChild(b);
  }
  const skins = $('#skins'); skins.innerHTML = '';
  for (const sk of SKINS) {
    const b = document.createElement('button');
    b.className = 'chip' + (sk.id === profile.skin ? ' sel' : '');
    b.title = sk.name;
    b.innerHTML = `<div class="swatch" style="background:linear-gradient(135deg, ${sk.base} 55%, ${sk.trim} 55%)"></div>`;
    b.onclick = () => { profile.skin = sk.id; saveProfile(); renderGarage(); };
    skins.appendChild(b);
  }
  const ch = byId(CHARACTERS, profile.character);
  $('#char-name').textContent = `${ch.name} the ${ch.species}`;
  $('#skin-name').textContent = byId(SKINS, profile.skin).name;
  turntable.show(profile.character, profile.skin);
}
$('#name').addEventListener('input', (e) => { profile.name = e.target.value; saveProfile(); });

// On the web build there is no plugin: hosting happens on the desktop server instead.
if (!isNative) $('#btn-host').style.display = 'none';

function homeError(msg) { $('#home-error').textContent = msg || ''; }
function busy(on) { document.querySelectorAll('.actions button').forEach((b) => (b.disabled = on)); }

$('#btn-host').onclick = async () => {
  sound.unlock(); homeError(''); busy(true);
  try {
    const host = new HostSession();
    const conn = await host.start({ lan: true, serviceName: `${(profile.name || 'Racer').slice(0, 14)}'s race` });
    S.host = host;
    attach(conn);
  } catch (e) {
    homeError('Could not start hosting: ' + (e.message || e));
  }
  busy(false);
};
$('#btn-practice').onclick = async () => {
  sound.unlock(); homeError('');
  const host = new HostSession();
  const conn = await host.start({ lan: false });
  S.host = host;
  S.practice = true;
  attach(conn);
};
$('#btn-join').onclick = async () => {
  sound.unlock(); homeError('');
  if (!isNative) {
    // web: the page's own server is the host
    busy(true);
    try {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      attach(await new WebSocketConn().open(`${proto}://${location.host}/ws`));
    } catch (e) { homeError(e.message + ' Is the desktop host running?'); }
    busy(false);
    return;
  }
  openJoinScreen();
};

// ---------------------------------------------------------------- join (app)
let stopDiscovery = null;
async function openJoinScreen() {
  show('join');
  $('#join-error').textContent = '';
  $('#hosts').innerHTML = '<p class="wait">Looking for races on this Wi‑Fi…</p>';
  try {
    stopDiscovery = await discoverHosts((list) => {
      const el = $('#hosts');
      if (!list.length) { el.innerHTML = '<p class="wait">Looking for races on this Wi‑Fi…</p>'; return; }
      el.innerHTML = '';
      for (const h of list) {
        const b = document.createElement('button');
        b.className = 'btn host-btn';
        b.innerHTML = `<span>${esc(h.name)}</span><small>${esc(h.host)}</small>`;
        b.onclick = () => joinAddress(h.host, h.port);
        el.appendChild(b);
      }
    });
  } catch (e) {
    $('#hosts').innerHTML = '<p class="wait">Automatic search is unavailable. Type the host’s address below.</p>';
  }
}
function closeJoinScreen() { stopDiscovery?.(); stopDiscovery = null; }
$('#btn-join-back').onclick = () => { closeJoinScreen(); show('home'); };
$('#manual').onsubmit = (e) => {
  e.preventDefault();
  const v = $('#manual-addr').value.trim();
  const m = v.match(/^([\w.-]+)(?::(\d+))?$/);
  if (!m) { $('#join-error').textContent = 'That doesn’t look like an address.'; return; }
  joinAddress(m[1], Number(m[2]) || GAME_PORT);
};
async function joinAddress(host, port) {
  $('#join-error').textContent = 'Connecting…';
  try {
    const conn = await new NativeConn().open(host, port);
    closeJoinScreen();
    $('#join-error').textContent = '';
    attach(conn);
  } catch (e) { $('#join-error').textContent = e.message; }
}

// ---------------------------------------------------------------- session
function attach(conn) {
  S.conn = conn;
  conn.onmessage = onMessage;
  conn.onclose = (reason) => { leave(); homeError(reason); };
  conn.send({ t: 'hello', v: PROTOCOL, ...profile, name: profile.name || 'Racer' });
}

function leave() {
  const { conn, host } = S;
  S.conn = null; S.host = null; S.lobby = null; S.myId = null; S.practice = false;
  if (conn) { conn.onclose = null; conn.close(); }
  host?.stop();
  endRaceView();
  show('home');
}
$('#btn-leave').onclick = leave;

function onMessage(m) {
  switch (m.t) {
    case 'welcome':
      S.myId = m.id;
      show('lobby');
      if (S.practice) { // practice: fill the grid with bots and go
        for (let i = 0; i < 5; i++) addBot();
      }
      break;
    case 'error': homeError(m.msg); leave(); homeError(m.msg); break;
    case 'lobby':
      S.lobby = m;
      if (m.phase === 'lobby' && S.race) endRaceView();
      renderLobby();
      updateResultsButtons();
      break;
    case 'race-start': startRace(m); break;
    case 'snap': S.race?.client.onSnapshot(m, performance.now()); break;
    case 'results': showResults(m.standings); break;
    case 'left': {
      const p = S.race?.client.players.get(m.id);
      if (p) toast(`${p.name} left`);
      break;
    }
    case 'spectate': toast('A race is in progress — you’ll join the next one.'); break;
  }
}

// ---------------------------------------------------------------- lobby
function drawTrackThumb(canvas, trackId) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = canvas.clientWidth * dpr; canvas.height = canvas.clientHeight * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const t = getTrack(trackId);
  const w = canvas.clientWidth, h = canvas.clientHeight, b = t.bounds;
  const sc = Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY)) * 1.15;
  ctx.fillStyle = t.def.theme.bg; ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2); ctx.scale(sc, sc); ctx.translate(-(b.minX + b.maxX) / 2, -(b.minY + b.maxY) / 2);
  ctx.lineJoin = 'round';
  ctx.beginPath(); t.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
  ctx.strokeStyle = t.def.theme.curbA; ctx.lineWidth = t.def.width * 1.25; ctx.stroke();
  ctx.strokeStyle = t.def.theme.road; ctx.lineWidth = t.def.width; ctx.stroke();
  ctx.restore();
}

function renderLobby() {
  const L = S.lobby;
  if (!L || S.screen === 'home') return;
  const isHost = L.hostId === S.myId;
  $('#lobby-title').textContent = S.practice ? 'Practice' : 'Lobby';
  const addr = S.host?.addresses?.[0];
  $('#join-hint').style.display = S.practice ? 'none' : '';
  $('#join-hint').innerHTML = S.host
    ? `Friends on the same Wi‑Fi: open DarwinCars → <b>Join race</b>.${addr ? `<br>Not listed? Type <b>${esc(addr)}</b>` : ''}`
    : `You’re in! Waiting for the host to start the race.`;

  const list = $('#players'); list.innerHTML = '';
  for (const p of L.players) {
    const d = document.createElement('div');
    d.className = 'player' + (p.id === S.myId ? ' me' : '');
    d.innerHTML = `<img alt="" src="${kartShot(p.character, p.skin)}"><div>${esc(p.name)}</div>` +
      (p.id === L.hostId ? '<span class="badge">HOST</span>' : p.isBot ? '<span class="badge">BOT</span>' : '');
    list.appendChild(d);
  }

  const tracks = $('#tracks'); tracks.innerHTML = '';
  for (const tdef of TRACKS) {
    if (!isHost && tdef.id !== L.trackId) continue;
    const card = document.createElement('div');
    card.className = 'track-card' + (tdef.id === L.trackId ? ' sel' : '') + (isHost ? '' : ' readonly');
    const c = document.createElement('canvas');
    card.appendChild(c);
    card.insertAdjacentHTML('beforeend', `<b>${tdef.name}</b><small>${tdef.blurb}</small>`);
    if (isHost) card.onclick = () => S.conn.send({ t: 'config', trackId: tdef.id });
    tracks.appendChild(card);
    requestAnimationFrame(() => drawTrackThumb(c, tdef.id));
  }
  $('#laps').textContent = L.laps;
  $('#host-steppers').style.display = isHost ? '' : 'none';
  $('#btn-start').style.display = isHost ? '' : 'none';
  $('#host-controls .pick-title').textContent = isHost ? 'Pick a track' : 'Track';
  const racing = L.phase === 'race' || L.phase === 'countdown';
  if (racing && !S.race) $('#lobby-wait').textContent = 'A race is in progress — you’ll join the next one.';
  else if (!isHost) $('#lobby-wait').textContent = `${L.laps} laps · waiting for the host…`;
  else $('#lobby-wait').textContent = L.players.length === 1 ? 'Tip: add bots, or wait for friends to join.' : '';
}

function addBot() {
  const used = new Set((S.lobby?.players || []).map((p) => p.name));
  const name = BOT_NAMES.find((n) => !used.has(n)) || 'Bot';
  S.conn.send({ t: 'add-bot', name, character: pick(CHARACTERS), skin: pick(SKINS) });
  used.add(name);
}
$('#laps-minus').onclick = () => S.conn.send({ t: 'config', laps: Math.max(1, S.lobby.laps - 1) });
$('#laps-plus').onclick = () => S.conn.send({ t: 'config', laps: Math.min(5, S.lobby.laps + 1) });
$('#bot-plus').onclick = addBot;
$('#bot-minus').onclick = () => S.conn.send({ t: 'remove-bot' });
$('#btn-start').onclick = () => { sound.unlock(); S.conn.send({ t: 'start' }); };
$('#btn-again').onclick = () => S.conn.send({ t: 'start' });
$('#btn-lobby').onclick = () => S.conn.send({ t: 'to-lobby' });

// ---------------------------------------------------------------- race
const input = { left: false, right: false, brake: false, drift: false, item: false };
const keys = {};

function startRace(m) {
  if (!m.grid.some((p) => p.id === S.myId)) { toast('Race started — you’ll join the next one.'); return; }
  const track = getTrack(m.trackId);
  S.view ||= new RaceView($('#game'));
  show('race');
  S.view.resize();
  S.view.load(track);
  const client = new RaceClient({ myId: S.myId, track, laps: m.laps, grid: m.grid, send: (o) => S.conn?.send(o) });
  S.race = { client, track, laps: m.laps, hud: {}, bannerUntil: 0, lastCount: null };
  $('#results').classList.add('hidden');
  $('#banner').textContent = '';
  buildMinimap(track);
  sound.engineStart();
}

function endRaceView() {
  if (!S.race) return;
  S.race = null;
  sound.engineStop();
  $('#results').classList.add('hidden');
  if (S.conn) { show('lobby'); renderLobby(); }
}

function readInput() {
  const steer = (input.right || keys.right ? 1 : 0) - (input.left || keys.left ? 1 : 0);
  const brake = input.brake || keys.brake;
  // phones accelerate automatically; keyboards use up/W
  const gas = isTouch ? !brake : !!keys.gas;
  const inp = { steer, gas, brake, drift: input.drift || keys.drift, item: input.item || keys.item };
  if (AUTOPILOT && S.race) Object.assign(inp, autopilot(S.race.client));
  return inp;
}
function autopilot(c) {
  const k = c.me, t = c.track;
  const i = (k.idx + 9 + Math.floor(Math.abs(k.speed) / 40)) % t.N;
  const want = Math.atan2(t.pts[i][1] - k.y, t.pts[i][0] - k.x);
  let d = want - k.angle; d = Math.atan2(Math.sin(d), Math.cos(d));
  return { steer: Math.max(-1, Math.min(1, d * 2.2)), gas: true, brake: false, item: !!c.hud.item && Math.random() < 0.02 };
}

function banner(text, cls, ms) {
  const b = $('#banner');
  b.className = 'banner ' + (cls || '');
  b.textContent = text;
  if (S.race) S.race.bannerUntil = performance.now() + ms;
}

function handleEvents(R) {
  for (const e of R.client.takeEvents()) {
    const mine = e.id === S.myId;
    if (e.e === 'hit') {
      S.view.burst(e.x, e.y, e.kind === 'zap' ? 0x7fe0ff : 0x333344);
      if (mine) { sound.hit(); buzz(true); }
    } else if (e.e === 'boost' && mine) sound.boost();
    else if (e.e === 'roll' && mine) sound.roll();
    else if (e.e === 'zap' && mine) sound.zap();
    else if (e.e === 'bump' && (e.a === S.myId || e.b === S.myId)) { sound.bump(); buzz(false); }
    else if (e.e === 'finish') {
      if (mine) { R.finishMs = e.time; sound.finish(); banner(`FINISH! ${ordinal(e.place)}`, 'small', 4000); }
      else toast(`${R.client.players.get(e.id)?.name || 'Someone'} finished ${ordinal(e.place)}!`);
    }
  }
}

function updateHud(R, now) {
  const c = R.client, hud = c.hud;
  // after finishing, show the final place (not a live position)
  const pos = hud.finished ? hud.place : hud.rank;
  const posHtml = `${pos}<sup>${ordinal(pos).slice(-2)}</sup>`;
  if (R.hud.pos !== posHtml) { $('#hud-pos').innerHTML = posHtml; R.hud.pos = posHtml; }
  const lap = Math.min(R.laps, Math.max(1, c.me.lap));
  const lapText = hud.finished ? 'Finished!' : `Lap ${lap}/${R.laps}`;
  if (R.hud.lap !== lapText) { $('#hud-lap').textContent = lapText; R.hud.lap = lapText; }
  if (!hud.finished && R.hud.lapN && lap > R.hud.lapN) {
    if (lap === R.laps) banner('FINAL LAP!', 'small', 1500); else banner(`LAP ${lap}`, 'small', 1000);
    sound.lap();
  }
  R.hud.lapN = lap;
  // race clock: host time plus time since the last snapshot
  const ms = c.phase === 'race' ? c.raceMs + (now - c.lastSnapAt) : c.raceMs;
  $('#hud-time').textContent = fmtTime(R.finishMs ?? ms);
  const icons = Object.values(ITEMS).map((i) => i.icon);
  const slot = hud.rolling ? icons[Math.floor(now / 80) % icons.length] : hud.item ? ITEMS[hud.item].icon + (hud.item === 'triple' ? `<small style="font-size:14px">×${hud.triple}</small>` : '') : '';
  if (R.hud.slot !== slot) { $('#hud-item').innerHTML = slot; R.hud.slot = slot; }

  if (c.phase === 'countdown') {
    const n = Math.ceil(c.countdown);
    if (n !== R.lastCount && n <= 3 && n > 0) { R.lastCount = n; banner(String(n), '', 900); sound.beep(440, 0.15); }
  } else if (c.phase === 'race' && R.lastCount !== 0 && R.lastCount !== null) {
    R.lastCount = 0; banner('GO!', '', 800); sound.beep(880, 0.35);
  }
  const b = $('#banner');
  if (R.bannerUntil && now > R.bannerUntil) { R.bannerUntil = 0; b.textContent = ''; b.className = 'banner'; }
  if (!R.bannerUntil) {
    const wrong = c.phase === 'race' && !hud.finished && c.me.wrongWay;
    b.className = wrong ? 'banner warn' : 'banner';
    b.textContent = wrong ? 'WRONG WAY!' : '';
  }
}

let mini = null;
function buildMinimap(track) {
  const c = $('#minimap');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = c.clientWidth * dpr; c.height = c.clientHeight * dpr;
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const b = track.bounds, w = c.clientWidth, h = c.clientHeight;
  const sc = Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY)) * 1.2;
  const path = new Path2D();
  track.pts.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  path.closePath();
  mini = { ctx, w, h, sc, ox: (b.minX + b.maxX) / 2, oy: (b.minY + b.maxY) / 2, path, width: track.def.width };
}
function drawMinimap(karts) {
  if (!mini) return;
  const { ctx, w, h, sc, ox, oy, path } = mini;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2); ctx.scale(sc, sc); ctx.translate(-ox, -oy);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = mini.width * 0.6; ctx.stroke(path);
  for (const k of [...karts].sort((a) => (a.isMe ? 1 : -1))) {
    ctx.fillStyle = k.isMe ? '#ffd23f' : byId(CHARACTERS, k.character).face;
    ctx.strokeStyle = '#000'; ctx.lineWidth = 2 / sc;
    ctx.beginPath(); ctx.arc(k.x, k.y, (k.isMe ? 6 : 4.5) / sc, 0, 7); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function showResults(standings) {
  if (!S.race) return;
  const ol = $('#results-list'); ol.innerHTML = '';
  for (const s of standings) {
    const li = document.createElement('li');
    if (s.id === S.myId) li.className = 'me';
    li.innerHTML = `<span class="place">${ordinal(s.place)}</span><img alt="" src="${portrait(s.character)}"><span>${esc(s.name)}</span><span class="t">${s.time == null ? 'DNF' : fmtTime(s.time)}</span>`;
    ol.appendChild(li);
  }
  $('#results').classList.remove('hidden');
  updateResultsButtons();
  sound.engineStop();
}
function updateResultsButtons() {
  const isHost = S.lobby?.hostId === S.myId;
  $('#results-host').style.display = isHost ? '' : 'none';
  $('#results-wait').style.display = isHost ? 'none' : '';
}

// ---------------------------------------------------------------- main loop
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  if (S.screen === 'home') turntable.frame(dt, time);
  const R = S.race;
  if (!R || S.screen !== 'race') return;
  const inp = readInput();
  R.client.update(dt, inp);
  handleEvents(R);
  const karts = R.client.kartsForRender();
  const me = karts.find((k) => k.isMe);
  if (me) me.steerInput = inp.steer;
  S.view.render(dt, time, karts, me, R.client.hazards, R.client.inactiveBoxes);
  if (me) sound.engine(Math.abs(me.speed) / 360, me.boost > 0);
  updateHud(R, now);
  drawMinimap(karts);
}
requestAnimationFrame(frame);
window.addEventListener('resize', () => { S.view?.resize(); if (S.race) buildMinimap(S.race.track); });

// ---------------------------------------------------------------- controls
document.querySelectorAll('.ctl').forEach((btn) => {
  const k = btn.dataset.k;
  const down = (e) => { e.preventDefault(); input[k] = true; btn.classList.add('on'); sound.unlock(); };
  const up = (e) => { e.preventDefault(); input[k] = false; btn.classList.remove('on'); };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('pointerleave', up);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
});
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake',
  Space: 'drift', ShiftLeft: 'drift', ShiftRight: 'drift', KeyE: 'item', KeyX: 'item', Enter: 'item',
};
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  const k = KEYMAP[e.code]; if (k) { keys[k] = true; e.preventDefault(); }
});
window.addEventListener('keyup', (e) => { const k = KEYMAP[e.code]; if (k) keys[k] = false; });
$('#btn-sound').onclick = () => { $('#btn-sound').textContent = sound.toggle() ? '🔊' : '🔇'; };

renderGarage();
window.__darwincars = S; // for automated tests
