import './style.css';
import { CHARACTERS, SKINS, TRACKS, BOT_NAMES, byId } from './shared/data.js';
import { buildTrack } from './shared/track.js';
import { PROTOCOL } from './shared/room.js';
import { TICK, makeKart, stepKart, botInput, trackEffects, collide } from './shared/physics.js';
import { HostSession, GuestConn, normalizeCode } from './net/net.js';
import { RaceClient } from './game/race.js';
import { RaceView, CAM } from './render/view.js';
import { Turntable, portrait, kartShot } from './render/showroom.js';
import { Sound } from './ui/sound.js';
import { ICONS, ITEM_ORDER } from './ui/icons.js';

const $ = (s) => document.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const params = new URLSearchParams(location.search);
const AUTOPILOT = params.has('autopilot'); // testing aid: steers for you
const isTouch = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches);
document.body.classList.toggle('touch', isTouch);
document.addEventListener('gesturestart', (e) => e.preventDefault());
const setOrientation = () => document.body.classList.toggle('portrait', innerHeight > innerWidth);
setOrientation();

const sound = new Sound();
const sfx = {
  move: () => sound.tone(620, 0.035, 'square', 0.06),
  ok: () => { sound.tone(700, 0.05, 'square', 0.1); setTimeout(() => sound.tone(1050, 0.08, 'square', 0.1), 45); },
  back: () => sound.tone(380, 0.07, 'square', 0.08, -120),
};
const buzz = (heavy) => navigator.vibrate?.(heavy ? 90 : 25);

// ---------------------------------------------------------------- profile
const saved = JSON.parse(localStorage.getItem('darwincars.profile') || '{}');
const pick = (list) => list[Math.floor(Math.random() * list.length)].id;
const valid = (list, id) => list.some((x) => x.id === id);
const profile = {
  name: saved.name || '',
  character: valid(CHARACTERS, saved.character) ? saved.character : pick(CHARACTERS),
  skin: valid(SKINS, saved.skin) ? saved.skin : pick(SKINS),
};
const course = { trackId: valid(TRACKS, saved.trackId) ? saved.trackId : TRACKS[0].id, laps: saved.laps || 3, cpus: saved.cpus ?? 5 };
const save = () => localStorage.setItem('darwincars.profile', JSON.stringify({ ...profile, ...course }));
const displayName = () => profile.name.trim() || byId(CHARACTERS, profile.character).name;

// conn, host, myId, lobby, race, mode: 'solo' | 'host' | 'guest', code
const S = { screen: 'title', mode: null, conn: null, host: null, myId: null, lobby: null, race: null, code: null, courseMode: 'solo' };
const trackCache = {};
const getTrack = (id) => (trackCache[id] ||= buildTrack(byId(TRACKS, id)));

const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return s[(v - 20) % 10] || s[v] || s[0]; };
const fmtTime = (ms) => {
  if (ms == null) return '—';
  const s = Math.max(0, ms) / 1000;
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
};
// .btn is skewed; its label sits in a span that is skewed back upright
$$('.btn').forEach((b) => { b.innerHTML = `<span>${b.innerHTML}</span>`; });
const setLabel = (b, text) => { b.firstElementChild.textContent = text; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

let toastTimer;
function toast(msg, ms = 2800) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

// ---------------------------------------------------------------- screens + navigation
const BACK = { menu: 'title', racer: 'menu', join: 'menu', howto: 'menu' };
function show(id) {
  S.screen = id;
  $$('.screen').forEach((el) => el.classList.toggle('active', el.id === 'screen-' + id));
  document.body.classList.toggle('racing', id === 'race');
  document.body.classList.toggle('deep', !['title', 'menu', 'race'].includes(id));
  if (id === 'menu') renderCard();
  if (id === 'racer') renderRacer();
  if (id === 'course') renderCourse();
  if (id === 'lobby') renderLobby();
  if (id === 'join') openJoin();
  if (id !== 'race') startAttract();
  focusFirst();
}
function goBack() {
  if (S.screen === 'course') return show(S.courseMode === 'lobby' ? 'lobby' : 'menu');
  if (S.screen === 'lobby') return leave();
  if (BACK[S.screen]) show(BACK[S.screen]);
}

// keyboard / controller focus: a highlighted element in whatever is on top
let kbNav = false;
let focused = null;
function navRoot() {
  for (const id of ['#results', '#pause']) if (!$(id).classList.contains('hidden') && S.screen === 'race') return $(id);
  return $('#screen-' + S.screen);
}
const isVisible = (el) => el.offsetParent !== null && !el.disabled && getComputedStyle(el).visibility !== 'hidden';
const navItems = () => $$('[data-nav]', navRoot()).filter(isVisible);
function setFocus(el, quiet) {
  if (focused === el) return;
  focused?.classList.remove('focus');
  focused = el;
  if (!el) return;
  if (kbNav) el.classList.add('focus');
  el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  if (!quiet) sfx.move();
}
function focusFirst() {
  const items = navItems();
  const pref = items.find((e) => e.classList.contains('sel')) || items.find((e) => e.classList.contains('primary') || e.classList.contains('tile')) || items[0];
  focused?.classList.remove('focus'); focused = null;
  setFocus(pref || null, true);
}
function moveFocus(dx, dy) {
  const items = navItems();
  if (!items.length) return;
  if (!focused || !items.includes(focused)) return setFocus(items[0]);
  const r = focused.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let best = null, bestScore = Infinity;
  for (const el of items) {
    if (el === focused) continue;
    const b = el.getBoundingClientRect();
    const ex = b.left + b.width / 2 - cx, ey = b.top + b.height / 2 - cy;
    const along = ex * dx + ey * dy;
    if (along <= 4) continue;
    const across = Math.abs(ex * dy - ey * dx);
    const score = along + across * 2.2;
    if (score < bestScore) { bestScore = score; best = el; }
  }
  if (best) setFocus(best);
}
function activate() {
  if (!focused) return;
  focused.click();
}
document.addEventListener('pointerdown', () => {
  if (kbNav) { kbNav = false; focused?.classList.remove('focus'); }
}, true);
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-nav]');
  if (el) { focused?.classList.remove('focus'); focused = el; if (kbNav) el.classList.add('focus'); }
  if (e.target.closest('[data-back]')) { sfx.back(); goBack(); }
});

// ---------------------------------------------------------------- menu backdrop: CPU karts lapping a course
const view = new RaceView($('#world'));
view.resize();
let attract = null;
function startAttract() {
  if (attract) { view.attract = true; return; }
  const track = getTrack(TRACKS[Math.floor(Math.random() * TRACKS.length)].id);
  view.load(track);
  view.attract = true;
  const karts = [];
  for (let i = 0; i < 6; i++) {
    const g = track.gridSlot(i);
    const k = makeKart({ id: 'a' + i, name: '', character: CHARACTERS[i % CHARACTERS.length].id, skin: SKINS[(i * 3) % SKINS.length].id, x: g.x, y: g.y, angle: g.angle, idx: g.idx, isBot: true });
    k.ai.skill = 0.8 + Math.random() * 0.15;
    karts.push(k);
  }
  attract = { track, karts, acc: 0, t: 0, follow: 0, nextSwitch: 9 };
}
function stopAttract() { attract = null; view.attract = false; }
function stepAttract(dt, time) {
  const A = attract;
  A.acc += dt;
  while (A.acc >= TICK) {
    A.acc -= TICK; A.t += TICK;
    for (const k of A.karts) {
      const inp = botInput(k, A.track, A.t);
      inp.gas = inp.gas && Math.random() < k.ai.skill + 0.12;
      stepKart(k, inp, TICK, A.track);
      trackEffects(k, A.track);
    }
    for (let i = 0; i < A.karts.length; i++) for (let j = i + 1; j < A.karts.length; j++) collide(A.karts[i], A.karts[j]);
  }
  if (A.t > A.nextSwitch) { A.follow = (A.follow + 1) % A.karts.length; A.nextSwitch = A.t + 9; view.cam = null; }
  const shown = A.karts.map((k) => ({ ...k, isMe: true }));
  view.render(dt, time, shown, shown[A.follow], [], new Set());
}

// ---------------------------------------------------------------- title + main menu
$('#btn-press').onclick = () => { sound.unlock(); sfx.ok(); show('menu'); };
$$('[data-go]').forEach((b) => b.addEventListener('click', () => {
  sound.unlock(); sfx.ok();
  const go = b.dataset.go;
  if (go === 'solo' || go === 'host') { S.courseMode = go; show('course'); } else show(go);
}));

function renderCard() {
  const ch = byId(CHARACTERS, profile.character), sk = byId(SKINS, profile.skin);
  $('#card-kart').src = kartShot(profile.character, profile.skin);
  $('#card-name').textContent = displayName();
  $('#card-sub').textContent = `${ch.name} the ${ch.species} · ${sk.name}`;
}

// ---------------------------------------------------------------- racer select
const turntable = new Turntable($('#turntable'));
function buildRoster() {
  const roster = $('#roster');
  for (const ch of CHARACTERS) {
    const b = document.createElement('button');
    b.className = 'slot'; b.dataset.nav = ''; b.dataset.id = ch.id;
    b.style.setProperty('--c', ch.face);
    b.setAttribute('aria-label', `${ch.name} the ${ch.species}`);
    b.innerHTML = `<img alt="" src="${portrait(ch.id)}"><span class="slot-name">${ch.name}</span>`;
    b.onclick = () => { profile.character = ch.id; save(); sfx.ok(); renderRacer(); };
    b.addEventListener('pointerenter', () => { if (!isTouch) previewChar(ch.id); });
    b.addEventListener('pointerleave', () => { if (!isTouch) previewChar(profile.character); });
    roster.appendChild(b);
  }
  const paints = $('#paints');
  for (const sk of SKINS) {
    const b = document.createElement('button');
    b.className = 'paint'; b.dataset.nav = ''; b.dataset.id = sk.id;
    b.style.background = `linear-gradient(135deg, ${sk.base} 58%, ${sk.trim} 58%)`;
    b.setAttribute('aria-label', sk.name);
    b.onclick = () => { profile.skin = sk.id; save(); sfx.ok(); renderRacer(); };
    paints.appendChild(b);
  }
  $('#name').value = profile.name;
  $('#name').placeholder = 'Racer';
  $('#name').addEventListener('input', (e) => { profile.name = e.target.value; save(); });
  $('#name').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.target.blur(); } });
}
let previewing = null;
function previewChar(id) {
  if (previewing === id + profile.skin) return;
  previewing = id + profile.skin;
  turntable.show(id, profile.skin);
  const ch = byId(CHARACTERS, id);
  $('#np-name').textContent = ch.name;
  $('#np-species').textContent = 'the ' + ch.species;
}
function renderRacer() {
  $$('#roster .slot').forEach((b) => b.classList.toggle('sel', b.dataset.id === profile.character));
  $$('#paints .paint').forEach((b) => b.classList.toggle('sel', b.dataset.id === profile.skin));
  $('#paint-name').textContent = byId(SKINS, profile.skin).name;
  previewChar(profile.character);
  pushProfile();
}
$('#racer-ok').onclick = () => { sfx.ok(); show('menu'); };
function pushProfile() { S.conn?.send({ t: 'profile', ...profile, name: displayName() }); }

// ---------------------------------------------------------------- course select
function drawCourse(canvas, trackId, { pad = 1.12, line = true } = {}) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const t = getTrack(trackId), b = t.bounds;
  const sc = Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY)) / pad;
  ctx.save();
  ctx.translate(w / 2, h / 2); ctx.scale(sc, sc); ctx.translate(-(b.minX + b.maxX) / 2, -(b.minY + b.maxY) / 2);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath(); t.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
  ctx.strokeStyle = '#161a2e'; ctx.lineWidth = t.def.width * 0.55 + 8 / sc; ctx.stroke();
  ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = t.def.width * 0.55; ctx.stroke();
  if (line) {
    const [x, y] = t.pts[0], a = t.tangents[0];
    ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = '#ef4136'; ctx.strokeStyle = '#161a2e'; ctx.lineWidth = 3 / sc;
    ctx.fillRect(-6 / sc, -t.def.width * 0.4, 12 / sc, t.def.width * 0.8); ctx.strokeRect(-6 / sc, -t.def.width * 0.4, 12 / sc, t.def.width * 0.8);
  }
  ctx.restore();
}
function buildCourses() {
  const box = $('#courses');
  for (const def of TRACKS) {
    const b = document.createElement('button');
    b.className = 'course'; b.dataset.nav = ''; b.dataset.id = def.id;
    b.style.setProperty('--c', def.theme.bg);
    b.innerHTML = `<canvas></canvas><span>${def.name}</span>`;
    b.onclick = () => { course.trackId = def.id; save(); sfx.ok(); renderCourse(); };
    box.appendChild(b);
  }
}
function renderCourse() {
  const def = byId(TRACKS, course.trackId);
  $$('#courses .course').forEach((b) => {
    b.classList.toggle('sel', b.dataset.id === course.trackId);
    requestAnimationFrame(() => drawCourse(b.querySelector('canvas'), b.dataset.id, { pad: 1.25, line: false }));
  });
  $('#course-name').textContent = def.name;
  $('#course-blurb').textContent = def.blurb;
  requestAnimationFrame(() => drawCourse($('#course-map'), def.id));
  $('#laps').textContent = course.laps;
  $('#cpus').textContent = course.cpus;
  $('#cpu-minus').parentElement.style.display = S.courseMode === 'lobby' ? 'none' : '';
  setLabel($('#course-ok'), { solo: 'Race!', host: 'Open room', lobby: 'Done' }[S.courseMode]);
}
const stepper = (id, key, min, max, d) => ($(id).onclick = () => {
  const v = Math.max(min, Math.min(max, course[key] + d));
  if (v !== course[key]) { course[key] = v; save(); sfx.move(); renderCourse(); }
});
stepper('#laps-minus', 'laps', 1, 5, -1); stepper('#laps-plus', 'laps', 1, 5, 1);
stepper('#cpu-minus', 'cpus', 0, 7, -1); stepper('#cpu-plus', 'cpus', 0, 7, 1);
$('#course-ok').onclick = () => {
  sound.unlock(); sfx.ok();
  if (S.courseMode === 'solo') startSession('solo');
  else if (S.courseMode === 'host') startSession('host');
  else {
    S.conn?.send({ t: 'config', trackId: course.trackId, laps: course.laps });
    if (S.mode === 'solo') S.conn?.send({ t: 'start' }); else show('lobby');
  }
};

// ---------------------------------------------------------------- join by code
function openJoin() {
  const inp = $('#code-input');
  if (!S.joining) $('#join-status').textContent = '';
  $('#join-status').classList.remove('error');
  renderCode();
  if (!isTouch) setTimeout(() => inp.focus({ preventScroll: true }), 50);
}
function renderCode() {
  const v = normalizeCode($('#code-input').value);
  $('#code-input').value = v;
  $$('#code-boxes span').forEach((s, i) => { s.textContent = v[i] || ''; s.classList.toggle('cur', i === Math.min(v.length, 3) && document.activeElement === $('#code-input')); });
  $('#join-ok').disabled = v.length !== 4 || !!S.joining;
}
$('#code-input').addEventListener('input', () => { renderCode(); if ($('#code-input').value.length === 4) sfx.move(); });
$('#code-input').addEventListener('focus', renderCode);
$('#code-input').addEventListener('blur', renderCode);
$('#code-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); $('#join-ok').click(); }
  if (e.key === 'Escape') { e.preventDefault(); e.target.blur(); sfx.back(); goBack(); }
});
$('#code-boxes').onclick = () => $('#code-input').focus();
$('#join-ok').onclick = () => {
  const code = normalizeCode($('#code-input').value);
  if (code.length === 4) startSession('guest', code);
};

// ---------------------------------------------------------------- sessions
async function startSession(mode, code) {
  if (S.busy) return;
  S.busy = true;
  sound.unlock();
  try {
    let conn;
    if (mode === 'guest') {
      S.joining = true;
      $('#join-status').classList.remove('error');
      $('#join-status').textContent = 'Connecting…';
      renderCode();
      conn = await new GuestConn().open(code);
      S.code = code;
    } else {
      const host = new HostSession();
      if (mode === 'host') toast('Getting a room code…');
      conn = await host.start({ online: mode === 'host' });
      S.host = host;
      S.code = host.code || null;
    }
    S.mode = mode;
    attach(conn);
  } catch (e) {
    const msg = e?.message || String(e);
    if (mode === 'guest') { $('#join-status').textContent = msg; $('#join-status').classList.add('error'); }
    else toast(msg, 5000);
  } finally {
    S.busy = false; S.joining = false;
    if (S.screen === 'join') renderCode();
  }
}

function attach(conn) {
  S.conn = conn;
  conn.onmessage = onMessage;
  conn.onclose = (reason) => { leave(); toast(reason || 'Disconnected.', 4000); };
  conn.send({ t: 'hello', v: PROTOCOL, ...profile, name: displayName() });
}

function leave() {
  const { conn, host } = S;
  Object.assign(S, { conn: null, host: null, lobby: null, myId: null, mode: null, code: null });
  if (conn) { conn.onclose = null; conn.close(); }
  host?.stop();
  endRace();
  show('menu');
}
$('#btn-leave').onclick = () => { sfx.back(); leave(); };

function addBot() {
  const used = new Set((S.lobby?.players || []).map((p) => p.name));
  const name = BOT_NAMES.find((n) => !used.has(n)) || 'CPU';
  S.conn.send({ t: 'add-bot', name, character: pick(CHARACTERS), skin: pick(SKINS) });
}

function onMessage(m) {
  switch (m.t) {
    case 'welcome':
      S.myId = m.id;
      if (S.mode !== 'guest') {
        S.conn.send({ t: 'config', trackId: course.trackId, laps: course.laps });
        for (let i = 0; i < course.cpus; i++) addBot();
      }
      if (S.mode === 'solo') S.conn.send({ t: 'start' });
      else show('lobby');
      break;
    case 'error': { const msg = m.msg; leave(); toast(msg, 5000); break; }
    case 'lobby': {
      const prev = S.lobby;
      S.lobby = m;
      if (m.phase === 'lobby' && S.race) {
        endRace();
        if (S.mode !== 'solo') show('lobby');
      } else if (S.screen === 'lobby') renderLobby();
      if (prev && S.screen === 'lobby') {
        const before = new Set(prev.players.map((p) => p.id));
        for (const p of m.players) if (!before.has(p.id) && !p.isBot && p.id !== S.myId) { toast(`${p.name} joined`); sfx.ok(); }
      }
      updateResultsButtons();
      break;
    }
    case 'race-start': startRace(m); break;
    case 'snap': S.race?.client.onSnapshot(m, performance.now()); break;
    case 'results': showResults(m.standings); break;
    case 'left': {
      const p = S.race?.client.players.get(m.id) || S.lobby?.players.find((q) => q.id === m.id);
      if (p) toast(`${p.name} left`);
      break;
    }
    case 'spectate': toast('A race is on. You’ll join the next one.'); break;
  }
}

// ---------------------------------------------------------------- lobby
function inviteLink() {
  const u = new URL(location.href);
  u.search = '';
  const peer = params.get('peer');
  if (peer) u.searchParams.set('peer', peer);
  u.searchParams.set('join', S.code);
  return u.toString();
}
$('#btn-share').onclick = async () => {
  const url = inviteLink();
  try {
    if (isTouch && navigator.share) { await navigator.share({ title: 'DarwinCars', text: `Race me! Room code ${S.code}`, url }); return; }
    await navigator.clipboard.writeText(url);
    toast('Invite link copied');
  } catch (e) {
    if (e?.name !== 'AbortError') toast(url, 6000);
  }
};
$('#btn-course').onclick = () => { sfx.ok(); S.courseMode = 'lobby'; course.trackId = S.lobby.trackId; course.laps = S.lobby.laps; show('course'); };
$('#lob-cpu-minus').onclick = () => { sfx.move(); S.conn?.send({ t: 'remove-bot' }); };
$('#lob-cpu-plus').onclick = () => { sfx.move(); addBot(); };
$('#btn-start').onclick = () => { sound.unlock(); sfx.ok(); S.conn?.send({ t: 'start' }); };

function renderLobby() {
  const L = S.lobby;
  if (!L) return;
  const isHost = L.hostId === S.myId;
  const def = byId(TRACKS, L.trackId);
  $('#lobby-title').textContent = isHost ? 'Your room' : 'Lobby';
  $('#code-card').style.display = S.code ? '' : 'none';
  $('#big-code').textContent = S.code || '····';
  $('#btn-share').style.display = isHost ? '' : 'none';
  $('#course-chip').innerHTML = `<span>${esc(def.name)} · ${L.laps} lap${L.laps > 1 ? 's' : ''}</span>`;
  $('#host-tools').style.display = isHost ? '' : 'none';
  $('#btn-start').style.display = isHost ? '' : 'none';
  const humans = L.players.filter((p) => !p.isBot).length;
  const racing = L.phase === 'race' || L.phase === 'countdown';
  $('#lobby-status').textContent = racing ? 'A race is on. You’ll join the next one.'
    : !isHost ? 'Waiting for the host to start…'
      : humans === 1 ? 'Waiting for friends. You can start with CPU racers any time.' : '';

  const ol = $('#entrants');
  const html = L.players.map((p, i) => {
    const tag = p.id === L.hostId ? 'Host' : p.isBot ? 'CPU' : '';
    return `<li class="entrant${p.id === S.myId ? ' me' : ''}" style="animation-delay:${i * 40}ms"><img alt="" src="${kartShot(p.character, p.skin)}"><span class="who">${esc(p.name)}</span>${tag ? `<span class="tag">${tag}</span>` : ''}</li>`;
  }).join('');
  if (ol.dataset.html !== html) { ol.innerHTML = html; ol.dataset.html = html; }
  if (focused && !isVisible(focused)) focusFirst();
}

// ---------------------------------------------------------------- race
const touch = { steer: 0, brake: false, drift: false, item: false };
const keys = {};
let pad = { steer: 0, gas: false, brake: false, drift: false, item: false };

function startRace(m) {
  if (!m.grid.some((p) => p.id === S.myId)) { toast('Race started. You’ll join the next one.'); return; }
  stopAttract();
  const track = getTrack(m.trackId);
  view.load(track);
  const client = new RaceClient({ myId: S.myId, track, laps: m.laps, grid: m.grid, send: (o) => S.conn?.send(o) });
  S.race = { client, track, laps: m.laps, hud: {}, bannerUntil: 0, lastCount: null, finishMs: null, paused: false };
  $('#results').classList.add('hidden');
  $('#pause').classList.add('hidden');
  setBanner('');
  $('#lap-of').textContent = '/' + m.laps;
  $('#steer-hint').style.display = '';
  show('race');
  view.resize();
  buildMinimap(track);
  sound.engineStart();
  if (isTouch && document.documentElement.requestFullscreen && !document.fullscreenElement && !/iPhone|iPad/.test(navigator.userAgent)) {
    document.documentElement.requestFullscreen().then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  }
}

function endRace() {
  if (!S.race) return;
  S.race = null;
  sound.engineStop();
  $('#results').classList.add('hidden');
  $('#pause').classList.add('hidden');
  if (S.host?.room) S.host.room.paused = false;
}

function readInput() {
  const kSteer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const steer = Math.max(-1, Math.min(1, kSteer || pad.steer || touch.steer));
  const brake = !!(keys.brake || pad.brake || touch.brake);
  const gas = isTouch ? !brake : !!(keys.gas || pad.gas);
  const inp = { steer, gas, brake, drift: !!(keys.drift || pad.drift || touch.drift), item: !!(keys.item || pad.item || touch.item) };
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

// banners: countdown numbers punch in, everything else wipes across on a slanted strip
function setBanner(text, cls = '', ms = 0) {
  const b = $('#banner');
  b.className = 'banner';
  $('#banner-text').textContent = text;
  if (text) { void b.offsetWidth; b.className = `banner show ${cls}`; }
  if (S.race) S.race.bannerUntil = ms ? performance.now() + ms : 0;
}

function handleEvents(R) {
  for (const e of R.client.takeEvents()) {
    const mine = e.id === S.myId;
    if (e.e === 'hit') {
      view.burst(e.x, e.y, e.kind === 'zap' ? 0x7fe0ff : 0x333344);
      if (mine) { sound.hit(); buzz(true); }
    } else if (e.e === 'boost' && mine) sound.boost();
    else if (e.e === 'roll' && mine) sound.roll();
    else if (e.e === 'zap' && mine) sound.zap();
    else if (e.e === 'bump' && (e.a === S.myId || e.b === S.myId)) { sound.bump(); buzz(false); }
    else if (e.e === 'finish') {
      if (mine) { R.finishMs = e.time; sound.finish(); setBanner('Finish!', '', 3500); }
      else toast(`${R.client.players.get(e.id)?.name || 'Someone'} finished ${e.place}${ordinal(e.place)}`);
    }
  }
}

const PLACE_COLORS = ['#ffc928', '#e3e9f2', '#f0a35e'];
function itemHtml(hud, now) {
  if (hud.rolling) return ICONS[ITEM_ORDER[Math.floor(now / 70) % ITEM_ORDER.length]];
  if (!hud.item) return '';
  return ICONS[hud.item] + (hud.item === 'triple' && hud.triple > 1 ? `<span class="count">×${hud.triple}</span>` : '');
}
function updateHud(R, now) {
  const c = R.client, hud = c.hud;
  const pos = hud.finished ? hud.place : hud.rank;
  if (R.hud.pos !== pos && pos) {
    const el = $('#hud-place');
    el.innerHTML = `${pos}<sup>${ordinal(pos)}</sup>`;
    el.style.setProperty('--c', PLACE_COLORS[pos - 1] || '#fffaf0');
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    R.hud.pos = pos;
  }
  const lap = Math.min(R.laps, Math.max(1, c.me.lap));
  if (R.hud.lapN !== lap) {
    $('#lap-n').textContent = lap;
    $('#hud-lap').classList.toggle('final', lap === R.laps && R.laps > 1);
    if (R.hud.lapN && lap > R.hud.lapN && !hud.finished) {
      if (lap === R.laps) setBanner('Final lap!', '', 1600); else setBanner(`Lap ${lap}`, '', 1100);
      sound.lap();
    }
    R.hud.lapN = lap;
  }
  const ms = c.phase === 'race' ? c.raceMs + (now - c.lastSnapAt) : c.raceMs;
  $('#hud-time').textContent = fmtTime(R.finishMs ?? (c.phase === 'countdown' ? 0 : ms));
  const slot = itemHtml(hud, now);
  if (R.hud.slot !== slot) {
    R.hud.slot = slot;
    for (const el of [$('#item-icon'), $('#t-item-icon')]) { el.innerHTML = slot; el.classList.toggle('rolling', hud.rolling); }
    if (!hud.rolling && hud.item && R.hud.had !== hud.item) sound.pickup();
    R.hud.had = hud.rolling ? null : hud.item;
  }

  if (c.phase === 'countdown') {
    const n = Math.ceil(c.countdown);
    if (n !== R.lastCount && n <= 3 && n > 0) { R.lastCount = n; setBanner(String(n), 'count', 950); sound.beep(440, 0.15); }
  } else if (c.phase === 'race' && R.lastCount) {
    R.lastCount = 0; setBanner('Go!', 'count go', 800); sound.beep(880, 0.35);
  }
  if (R.bannerUntil && now > R.bannerUntil) setBanner('');
  if (!R.bannerUntil) {
    const wrong = c.phase === 'race' && !hud.finished && c.me.wrongWay;
    if (wrong !== !!R.wrong) { R.wrong = wrong; setBanner(wrong ? 'Wrong way' : '', 'warn'); }
  }
}

let mini = null;
function buildMinimap(track) {
  const c = $('#minimap');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = c.clientWidth, h = c.clientHeight;
  c.width = w * dpr; c.height = h * dpr;
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const b = track.bounds;
  const sc = Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY)) / 1.15;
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
  ctx.strokeStyle = '#161a2e'; ctx.lineWidth = mini.width * 0.5 + 6 / sc; ctx.stroke(path);
  ctx.strokeStyle = 'rgba(255,250,240,0.95)'; ctx.lineWidth = mini.width * 0.5; ctx.stroke(path);
  for (const k of [...karts].sort((a, b) => a.isMe - b.isMe)) {
    ctx.fillStyle = k.isMe ? '#ffc928' : byId(CHARACTERS, k.character).face;
    ctx.strokeStyle = '#161a2e'; ctx.lineWidth = 2.5 / sc;
    ctx.beginPath(); ctx.arc(k.x, k.y, (k.isMe ? 7 : 4.5) / sc, 0, 7); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function showResults(standings) {
  if (!S.race) return;
  const ol = $('#results-list');
  ol.innerHTML = standings.map((s, i) => `<li class="${s.id === S.myId ? 'me' : ''}" style="animation-delay:${i * 70}ms">` +
    `<span class="pl">${s.place}${ordinal(s.place)}</span><img alt="" src="${portrait(s.character)}"><span class="nm">${esc(s.name)}</span>` +
    `<span class="tm">${s.time == null ? 'DNF' : fmtTime(s.time)}</span></li>`).join('');
  $('#pause').classList.add('hidden');
  $('#results').classList.remove('hidden');
  updateResultsButtons();
  sound.engineStop();
  setBanner('');
  focusFirst();
}
function updateResultsButtons() {
  const isHost = S.lobby?.hostId === S.myId;
  $('#results-host').style.display = isHost ? '' : 'none';
  $('#results-wait').style.display = isHost ? 'none' : '';
  setLabel($('#btn-results-lobby'), S.mode === 'solo' ? 'Change course' : 'Back to lobby');
}
$('#btn-again').onclick = () => { sfx.ok(); S.conn?.send({ t: 'start' }); };
$('#btn-results-lobby').onclick = () => {
  sfx.ok();
  S.conn?.send({ t: 'to-lobby' });
  if (S.mode === 'solo') { endRace(); S.courseMode = 'lobby'; show('course'); }
};
$('#btn-results-quit').onclick = () => { sfx.back(); leave(); };

function setPaused(on) {
  const R = S.race;
  if (!R || !$('#results').classList.contains('hidden')) return;
  R.paused = on;
  $('#pause').classList.toggle('hidden', !on);
  if (S.mode === 'solo' && S.host?.room) S.host.room.paused = on;
  $('#pause-note').textContent = S.mode === 'solo' ? '' : S.mode === 'host'
    ? 'Online races keep going while you’re paused. Quitting closes the room for everyone.'
    : 'Online races keep going while you’re paused.';
  if (on) { sound.engineStop(); focusFirst(); } else sound.engineStart();
}
$('#btn-pause').onclick = () => setPaused(true);
$('#btn-resume').onclick = () => { sfx.ok(); setPaused(false); };
$('#btn-quit').onclick = () => { sfx.back(); leave(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && S.race && !S.race.paused) setPaused(true); });

// ---------------------------------------------------------------- touch controls
{
  const zone = $('#steer-zone'), knob = $('#steer-knob');
  let id = null, ox = 0;
  const RANGE = 70;
  zone.addEventListener('pointerdown', (e) => {
    e.preventDefault(); sound.unlock();
    id = e.pointerId; ox = e.clientX;
    zone.setPointerCapture(id);
    const r = zone.getBoundingClientRect();
    knob.style.left = (e.clientX - r.left) + 'px'; knob.style.top = (e.clientY - r.top) + 'px';
    knob.classList.add('on');
    $('#steer-hint').style.display = 'none';
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    let dx = e.clientX - ox;
    // the anchor follows a finger that goes past the range, so reversing is instant
    if (Math.abs(dx) > RANGE) { ox = e.clientX - Math.sign(dx) * RANGE; dx = Math.sign(dx) * RANGE; }
    touch.steer = dx / RANGE;
    const r = zone.getBoundingClientRect();
    knob.style.left = (ox - r.left + dx) + 'px';
  });
  const end = (e) => { if (e.pointerId !== id) return; id = null; touch.steer = 0; knob.classList.remove('on'); };
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', end);
}
$$('.tbtn').forEach((btn) => {
  const k = btn.dataset.k;
  const down = (e) => { e.preventDefault(); touch[k] = true; btn.classList.add('on'); sound.unlock(); buzz(false); };
  const up = (e) => { e.preventDefault(); touch[k] = false; btn.classList.remove('on'); };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('pointerleave', up);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
});

// ---------------------------------------------------------------- keyboard
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake',
  Space: 'drift', ShiftLeft: 'drift', ShiftRight: 'drift', KeyE: 'item', KeyX: 'item', KeyQ: 'item',
};
const DIRS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const inMenu = () => S.screen !== 'race' || (S.race && (S.race.paused || !$('#results').classList.contains('hidden')));
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  sound.unlock();
  if (S.screen === 'title') { e.preventDefault(); $('#btn-press').click(); return; }
  if (S.screen === 'join' && /^Key[A-Z]$/.test(e.code)) { $('#code-input').focus(); return; }
  if (!inMenu()) {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { e.preventDefault(); setPaused(true); return; }
    const k = KEYMAP[e.code];
    if (k) { keys[k] = true; e.preventDefault(); }
    return;
  }
  if (DIRS[e.key]) { e.preventDefault(); if (!kbNav) { kbNav = true; focused?.classList.add('focus'); if (!focused) focusFirst(); return; } moveFocus(...DIRS[e.key]); return; }
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (focused) activate(); return; }
  if (e.key === 'Escape' || e.key === 'Backspace') {
    e.preventDefault();
    if (S.race?.paused) { sfx.ok(); setPaused(false); return; }
    if (S.screen !== 'race') { sfx.back(); goBack(); }
  }
});
window.addEventListener('keyup', (e) => { const k = KEYMAP[e.code]; if (k) keys[k] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

// ---------------------------------------------------------------- controllers
const padPrev = {};
function pollPads() {
  const gp = [...(navigator.getGamepads?.() || [])].find(Boolean);
  if (!gp) { pad = { steer: 0 }; return; }
  const b = (i) => !!gp.buttons[i]?.pressed;
  const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
  const steer = Math.abs(ax) > 0.2 ? ax : (b(15) ? 1 : 0) - (b(14) ? 1 : 0);
  pad = { steer, gas: b(0), brake: b(1), drift: b(5) || b(7), item: b(4) || b(6) };
  const edge = (name, on) => { const fired = on && !padPrev[name]; padPrev[name] = on; return fired; };
  const up = edge('up', b(12) || ay < -0.6), down = edge('down', b(13) || ay > 0.6);
  const left = edge('left', b(14) || ax < -0.6), right = edge('right', b(15) || ax > 0.6);
  const a = edge('a', b(0)), back = edge('b', b(1)), start = edge('start', b(9));
  if (S.screen === 'title') { if (a || start) $('#btn-press').click(); return; }
  if (!inMenu()) { if (start) setPaused(true); return; }
  if (up || down || left || right) {
    if (!kbNav) { kbNav = true; if (focused) focused.classList.add('focus'); else focusFirst(); }
    else moveFocus(right ? 1 : left ? -1 : 0, down ? 1 : up ? -1 : 0);
  }
  if (a) activate();
  if (back || start) {
    if (S.race?.paused) setPaused(false);
    else if (S.screen !== 'race' && back) { sfx.back(); goBack(); }
  }
}

// ---------------------------------------------------------------- main loop
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  pollPads();
  if (attract && S.screen !== 'race') stepAttract(dt, time);
  if (S.screen === 'racer') turntable.frame(dt, time);
  const R = S.race;
  if (!R || S.screen !== 'race') return;
  if (!R.paused) {
    const inp = readInput();
    R.client.update(dt, inp);
    R.steer = inp.steer;
  }
  handleEvents(R);
  const karts = R.client.kartsForRender();
  const me = karts.find((k) => k.isMe);
  if (me) me.steerInput = R.steer;
  view.render(R.paused ? 0 : dt, time, karts, me, R.client.hazards, R.client.inactiveBoxes);
  if (me && !R.paused) sound.engine(Math.abs(me.speed) / 360, me.boost > 0);
  updateHud(R, now);
  drawMinimap(karts);
}

window.addEventListener('resize', () => {
  setOrientation();
  view.resize();
  if (S.race) buildMinimap(S.race.track);
  if (S.screen === 'course') renderCourse();
});

// ---------------------------------------------------------------- boot
buildRoster();
buildCourses();
renderCard();
window.__cam = CAM;
window.__darwincars = S; // for automated tests
const invite = normalizeCode(params.get('join'));
if (invite.length === 4) {
  show('join');
  $('#code-input').value = invite;
  renderCode();
  $('#join-ok').click();
} else show('title');
requestAnimationFrame(frame);
