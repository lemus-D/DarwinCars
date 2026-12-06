import { CHARACTERS, SKINS, TRACKS, ITEMS, BOT_NAMES, byId } from './data.js';
import { buildTrack } from './track.js';
import { drawKart, drawPortrait, drawDecor, drawItemBox, drawBoostPad, drawHazard, kartPreview } from './draw.js';
import { makeKart, stepKart, bump, botInput } from './physics.js';
import { Net } from './net.js';
import { Sound } from './sound.js';

const $ = (s) => document.querySelector(s);
const AUTOPILOT = new URLSearchParams(location.search).has('autopilot'); // testing aid
const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
if (!isTouch) document.body.classList.add('no-touch');
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

const net = new Net();
const sound = new Sound();

// ---------------- profile ----------------
const saved = JSON.parse(localStorage.getItem('darwincars.profile') || '{}');
const profile = {
  name: saved.name || '',
  character: saved.character || CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)].id,
  skin: saved.skin || SKINS[Math.floor(Math.random() * SKINS.length)].id,
};
const saveProfile = () => localStorage.setItem('darwincars.profile', JSON.stringify(profile));

const S = { myId: null, lobby: null, joined: false, race: null };
const trackCache = {};
const getTrack = (id) => (trackCache[id] ||= buildTrack(byId(TRACKS, id)));

function show(id) {
  document.querySelectorAll('.screen').forEach((el) => el.classList.toggle('active', el.id === id));
}
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}
function hiDpi(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = canvas.clientWidth * dpr; canvas.height = canvas.clientHeight * dpr;
  const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}
function portraitCanvas(chId, size) {
  const c = document.createElement('canvas');
  c.width = size * 2; c.height = size * 2;
  const ctx = c.getContext('2d'); ctx.scale(2, 2);
  drawPortrait(ctx, byId(CHARACTERS, chId), size / 2, size * 0.56, size * 0.32);
  return c;
}

// ---------------- setup screen ----------------
$('#name').addEventListener('input', (e) => { profile.name = e.target.value; });
function renderSetup() {
  $('#name').value = profile.name;
  const chars = $('#chars'); chars.innerHTML = '';
  for (const ch of CHARACTERS) {
    const b = document.createElement('button');
    b.className = 'chip' + (ch.id === profile.character ? ' sel' : '');
    b.appendChild(portraitCanvas(ch.id, 64));
    b.append(ch.name);
    b.onclick = () => { profile.character = ch.id; renderSetup(); };
    chars.appendChild(b);
  }
  const skins = $('#skins'); skins.innerHTML = '';
  for (const sk of SKINS) {
    const b = document.createElement('button');
    b.className = 'chip' + (sk.id === profile.skin ? ' sel' : '');
    const sw = document.createElement('div');
    sw.className = 'swatch';
    sw.style.background = `linear-gradient(135deg, ${sk.base} 55%, ${sk.trim} 55%)`;
    b.appendChild(sw);
    b.onclick = () => { profile.skin = sk.id; renderSetup(); };
    skins.appendChild(b);
  }
  $('#char-name').textContent = `${byId(CHARACTERS, profile.character).name} the ${byId(CHARACTERS, profile.character).species}`;
  $('#skin-name').textContent = byId(SKINS, profile.skin).name;
  kartPreview($('#preview'), profile.character, profile.skin);
}

$('#btn-join').onclick = async () => {
  sound.unlock();
  profile.name = $('#name').value.trim() || 'Racer';
  saveProfile();
  if (S.joined) {
    net.send({ t: 'profile', ...profile });
    show('screen-lobby');
    return;
  }
  $('#btn-join').disabled = true;
  $('#setup-error').textContent = '';
  try {
    await net.connect();
    net.send({ t: 'hello', ...profile });
  } catch (e) {
    $('#setup-error').textContent = e.message + ' Make sure the host computer is running and you are on the same Wi‑Fi.';
    $('#btn-join').disabled = false;
  }
};
$('#btn-edit').onclick = () => { $('#btn-join').textContent = 'Save & back to lobby'; show('screen-setup'); renderSetup(); };

// ---------------- lobby ----------------
let joinAddr = location.origin;
fetch('/info').then((r) => r.json()).then((d) => {
  // show a LAN address so friends know where to go (localhost is useless to them)
  if (/localhost|127\.0\.0\.1/.test(location.hostname) && d.addresses?.length) joinAddr = d.addresses[0];
  renderLobby();
}).catch(() => {});

function drawTrackThumb(canvas, trackId) {
  const ctx = hiDpi(canvas);
  const t = getTrack(trackId);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const b = t.bounds;
  const sc = Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY)) * 1.15;
  ctx.fillStyle = t.def.theme.bg; ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2); ctx.scale(sc, sc);
  ctx.translate(-(b.minX + b.maxX) / 2, -(b.minY + b.maxY) / 2);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = t.def.theme.curbA; ctx.lineWidth = t.def.width * 1.25; ctx.stroke(t.path);
  ctx.strokeStyle = t.def.theme.road; ctx.lineWidth = t.def.width; ctx.stroke(t.path);
  ctx.restore();
}

function renderLobby() {
  const L = S.lobby;
  if (!L) return;
  const isHost = L.hostId === S.myId;
  $('#join-hint').innerHTML = `Friends on the same Wi‑Fi open<br><b>${joinAddr}</b>`;

  const list = $('#players'); list.innerHTML = '';
  for (const p of L.players) {
    const d = document.createElement('div');
    d.className = 'player' + (p.id === S.myId ? ' me' : '');
    const c = document.createElement('canvas');
    d.appendChild(c);
    const nm = document.createElement('div'); nm.textContent = p.name; d.appendChild(nm);
    if (p.id === L.hostId) d.insertAdjacentHTML('beforeend', '<span class="badge">HOST</span>');
    else if (p.isBot) d.insertAdjacentHTML('beforeend', '<span class="badge">BOT</span>');
    list.appendChild(d);
    requestAnimationFrame(() => kartPreview(c, p.character, p.skin));
  }

  const tracks = $('#tracks'); tracks.innerHTML = '';
  for (const tdef of TRACKS) {
    if (!isHost && tdef.id !== L.trackId) continue;
    const card = document.createElement('div');
    card.className = 'track-card' + (tdef.id === L.trackId ? ' sel' : '') + (isHost ? '' : ' readonly');
    const c = document.createElement('canvas');
    card.appendChild(c);
    card.insertAdjacentHTML('beforeend', `<b>${tdef.name}</b><small>${tdef.blurb}</small>`);
    if (isHost) card.onclick = () => net.send({ t: 'config', trackId: tdef.id });
    tracks.appendChild(card);
    requestAnimationFrame(() => drawTrackThumb(c, tdef.id));
  }
  $('#laps').textContent = L.laps;
  document.querySelectorAll('#host-controls .stepper, #btn-start').forEach((el) => (el.style.display = isHost ? '' : 'none'));
  $('#host-controls .pick-title').textContent = isHost ? 'Pick a track' : 'Track';

  const inRace = S.race && !S.race.over;
  if (L.phase === 'race' && !inRace) $('#lobby-wait').textContent = 'A race is in progress — you’ll join the next one.';
  else if (!isHost) $('#lobby-wait').textContent = `Waiting for the host to start… (${L.laps} laps)`;
  else $('#lobby-wait').textContent = L.players.length === 1 ? 'Tip: add a bot or wait for friends to join.' : '';
}

$('#laps-minus').onclick = () => net.send({ t: 'config', laps: Math.max(1, S.lobby.laps - 1) });
$('#laps-plus').onclick = () => net.send({ t: 'config', laps: Math.min(5, S.lobby.laps + 1) });
$('#bot-plus').onclick = () => {
  const used = new Set(S.lobby.players.map((p) => p.name));
  const name = BOT_NAMES.find((n) => !used.has(n)) || 'Bot';
  const ch = CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)].id;
  const sk = SKINS[Math.floor(Math.random() * SKINS.length)].id;
  net.send({ t: 'add-bot', name, character: ch, skin: sk });
};
$('#bot-minus').onclick = () => net.send({ t: 'remove-bot' });
$('#btn-start').onclick = () => { sound.unlock(); net.send({ t: 'start' }); };
$('#btn-again').onclick = () => net.send({ t: 'start' });
$('#btn-lobby').onclick = () => net.send({ t: 'to-lobby' });

// ---------------- network events ----------------
net.on('welcome', (m) => {
  S.myId = m.id; S.joined = true;
  $('#btn-join').disabled = false;
  show('screen-lobby');
});
net.on('error', (m) => { $('#setup-error').textContent = m.msg; $('#btn-join').disabled = false; });
net.on('lobby', (m) => {
  S.lobby = m;
  if (m.phase === 'lobby' && S.race) endRaceView();
  renderLobby();
  if (S.race) updateResultsButtons();
});
net.on('disconnected', () => {
  S.joined = false;
  if (S.race) endRaceView();
  show('screen-setup'); renderSetup();
  $('#btn-join').textContent = 'Reconnect';
  $('#setup-error').textContent = 'Disconnected from the host.';
});
net.on('race-start', (m) => startRace(m));
net.on('state', (m) => {
  const k = S.race?.karts.get(m.id);
  if (!k || k.local) return;
  k.net = { ...m, at: performance.now() };
  k.prog = m.prog; k.spin = m.spin; k.boost = m.boost; k.drifting = !!m.drift; k.driftDir = m.drift; k.driftCharge = m.dc; k.speed = m.s;
  if (!k.seen) { k.x = m.x; k.y = m.y; k.angle = m.a; k.seen = true; }
});
net.on('event', (m) => handleEvent(m, false));
net.on('finished', (m) => {
  const R = S.race; if (!R) return;
  const k = R.karts.get(m.id);
  if (k) { k.finished = true; k.place = m.place; k.finishTime = m.time; }
  if (k && !k.local) toast(`${k.name} finished ${ordinal(m.place)}!`);
});
net.on('results', (m) => showResults(m.standings));
net.on('left', (m) => {
  const R = S.race; if (!R) return;
  const k = R.karts.get(m.id);
  if (k) { toast(`${k.name} left`); R.karts.delete(m.id); }
  for (const [id, kk] of R.karts) if (kk.ownerId === m.id) R.karts.delete(id);
});
net.on('spectate', () => toast('A race is in progress — you’ll join the next one.'));

// ---------------- race ----------------
const canvas = $('#game');
let ctx;
const input = { left: false, right: false, gas: false, brake: false, drift: false, item: false };
const keys = {};

function startRace(m) {
  if (!m.grid.some((p) => p.id === S.myId)) { toast('Race started — you’ll join the next one.'); return; }
  const track = getTrack(m.trackId);
  track.itemBoxes.forEach((b) => { b.active = true; b.respawnAt = 0; });
  const karts = new Map();
  m.grid.forEach((p, slot) => {
    const g = track.gridSlot(slot);
    const local = p.id === S.myId || (p.isBot && p.ownerId === S.myId);
    const k = makeKart({ ...p, x: g.x, y: g.y, angle: g.angle, idx: g.idx, local, isBot: p.isBot });
    k.ownerId = p.ownerId;
    k.prog = g.idx - track.N;
    k.seen = local;
    karts.set(p.id, k);
  });
  const me = karts.get(S.myId);
  S.race = {
    track, laps: m.laps, karts, me,
    startAt: performance.now() + m.startDelay,
    hazards: new Map(), hazardSeq: 0,
    sendAcc: 0, over: false, lastCount: null, results: null,
    cam: { x: me.x, y: me.y, a: me.angle },
    particles: [],
  };
  $('#results').classList.add('hidden');
  show('screen-race');
  resize();
  buildMinimap();
  sound.engineStart();
}

function endRaceView() {
  if (!S.race) return;
  S.race.over = true;
  S.race = null;
  sound.engineStop();
  $('#results').classList.add('hidden');
  show('screen-lobby');
  renderLobby();
}

function resize() {
  if (!canvas.clientWidth) return;
  ctx = hiDpi(canvas);
  if (S.race) buildMinimap();
}
window.addEventListener('resize', resize);

const ordinal = (n) => {
  const suf = ['th', 'st', 'nd', 'rd'], v = n % 100;
  return n + (suf[(v - 20) % 10] || suf[v] || suf[0]);
};
const fmtTime = (ms) => {
  if (ms == null) return '—';
  const s = Math.max(0, ms) / 1000;
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
};

// ---- items ----
function rollItem(k, place, total) {
  const r = Math.random();
  const back = total > 1 ? (place - 1) / (total - 1) : 0.5; // 0 = leader, 1 = last
  if (back > 0.6 && r < 0.35) return 'triple';
  if (r < 0.3 + back * 0.15) return 'turbo';
  if (r < 0.62) return 'zap';
  return back < 0.3 ? 'oil' : r < 0.85 ? 'oil' : 'turbo';
}

function useItem(k) {
  const R = S.race;
  if (!k.item || k.rolling > 0 || k.itemCooldown > 0) return;
  k.itemCooldown = 0.25;
  const it = k.item;
  if (it === 'turbo') { k.boost = Math.max(k.boost, 1.3); k.item = null; if (k === R.me) sound.boost(); }
  else if (it === 'triple') {
    k.boost = Math.max(k.boost, 1.1); k.tripleLeft = (k.tripleLeft || 3) - 1;
    if (k.tripleLeft <= 0) { k.item = null; k.tripleLeft = 0; }
    if (k === R.me) sound.boost();
  } else if (it === 'oil') {
    spawnHazard({ kind: 'oil', x: k.x - Math.cos(k.angle) * 42, y: k.y - Math.sin(k.angle) * 42, vx: 0, vy: 0, owner: k.id });
    k.item = null;
  } else if (it === 'zap') {
    const sp = 760 + Math.max(0, k.speed);
    spawnHazard({ kind: 'zap', x: k.x + Math.cos(k.angle) * 34, y: k.y + Math.sin(k.angle) * 34, vx: Math.cos(k.angle) * sp, vy: Math.sin(k.angle) * sp, owner: k.id });
    k.item = null;
    if (k === R.me) sound.zap();
  }
}

function spawnHazard(h) {
  const id = `${S.myId}-${S.race.hazardSeq++}`;
  const obj = { ...h, id };
  handleEvent({ kind: 'spawn', obj }, true);
  net.send({ t: 'event', kind: 'spawn', obj });
}

function handleEvent(m, local) {
  const R = S.race; if (!R) return;
  if (m.kind === 'spawn') {
    const o = m.obj;
    R.hazards.set(o.id, { ...o, x0: o.x, y0: o.y, born: performance.now() });
  } else if (m.kind === 'remove') {
    const h = R.hazards.get(m.id);
    if (h) burst(h.x, h.y, h.kind === 'zap' ? '#7fe0ff' : '#333');
    R.hazards.delete(m.id);
  } else if (m.kind === 'box') {
    const b = R.track.itemBoxes[m.i];
    if (b) { b.active = false; b.respawnAt = performance.now() + 3000; }
  }
}

function burst(x, y, color) {
  const R = S.race; if (!R) return;
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 160;
    R.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.6, color });
  }
}

function hitKart(k) {
  k.spin = 1.1; k.speed *= 0.35; k.boost = 0;
  if (k === S.race.me) { sound.hit(); navigator.vibrate?.(120); }
}

// ---- main loop ----
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const R = S.race;
  if (!R || !ctx) return;
  update(R, dt, now);
  render(R, now);
}
requestAnimationFrame(frame);

function placeOf(R) {
  const arr = [...R.karts.values()].sort((a, b) => {
    if (a.finished && b.finished) return a.place - b.place;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.prog - a.prog;
  });
  arr.forEach((k, i) => (k.rank = i + 1));
  return arr.length;
}

function update(R, dt, now) {
  const { track } = R;
  const started = now >= R.startAt;
  const total = placeOf(R);
  const t = now / 1000;

  // local karts: physics
  for (const k of R.karts.values()) {
    if (!k.local) continue;
    let inp;
    if (!started) inp = { steer: 0, gas: false, brake: false, drift: false };
    else if (k.isBot || k.finished || AUTOPILOT) {
      if (!k.ai) k.ai = { lane: 0, skill: 0.8, itemDelay: 2, wobble: 0 };
      inp = botInput(k, track, t);
    } else {
      const gas = (isTouch ? !input.brake : input.gas) || keys.gas;
      inp = {
        steer: (input.right || keys.right ? 1 : 0) - (input.left || keys.left ? 1 : 0),
        gas, brake: input.brake || keys.brake, drift: input.drift || keys.drift,
      };
    }
    const steps = Math.ceil(dt / (1 / 120));
    for (let s = 0; s < steps; s++) stepKart(k, inp, dt / steps, track);

    for (const o of R.karts.values()) if (o !== k && bump(k, o) && k === R.me && Math.random() < 0.3) sound.bump();

    // item roulette / use
    if (k.itemCooldown > 0) k.itemCooldown -= dt;
    if (k.rolling > 0) {
      k.rolling -= dt;
      if (k.rolling <= 0) { k.item = rollItem(k, k.rank, total); if (k.item === 'triple') k.tripleLeft = 3; if (k === R.me) sound.pickup(); }
    }
    if (k.isBot && k.item && k.rolling <= 0 && started) {
      k.ai.itemDelay -= dt;
      if (k.ai.itemDelay <= 0) { useItem(k); k.ai.itemDelay = 0.6 + Math.random() * 3; }
    }

    // boost pads
    for (const p of track.boostPads) {
      if (Math.hypot(k.x - p.x, k.y - p.y) < track.half * 0.45) {
        if (k.boost < 0.5 && k === R.me) sound.boost();
        k.boost = Math.max(k.boost, 0.8);
      }
    }
    // item boxes
    track.itemBoxes.forEach((b, i) => {
      if (!b.active || Math.hypot(k.x - b.x, k.y - b.y) > 30) return;
      b.active = false; b.respawnAt = now + 3000;
      net.send({ t: 'event', kind: 'box', i });
      burst(b.x, b.y, '#ffd23f');
      if (!k.item && k.rolling <= 0) { k.rolling = 1.0; if (k === R.me) sound.roll(); }
    });

    // hazards
    for (const h of R.hazards.values()) {
      const age = (now - h.born) / 1000;
      if (h.owner === k.id && (h.kind === 'zap' || age < 0.6)) continue;
      if (k.spin > 0) continue;
      if (Math.hypot(k.x - h.x, k.y - h.y) < (h.kind === 'zap' ? 30 : 32)) {
        hitKart(k);
        handleEvent({ kind: 'remove', id: h.id }, true);
        net.send({ t: 'event', kind: 'remove', id: h.id });
      }
    }

    // finish line
    if (!k.finished && k.prog >= R.laps * track.N) {
      k.finished = true;
      k.finishTime = now - R.startAt;
      net.send({ t: 'finish', id: k.id, time: Math.round(k.finishTime) });
      if (k === R.me) sound.finish();
    }
  }

  // remote karts: smooth toward predicted network position
  for (const k of R.karts.values()) {
    if (k.local || !k.net) continue;
    const age = Math.min(0.25, (now - k.net.at) / 1000);
    const px = k.net.x + k.net.vx * age, py = k.net.y + k.net.vy * age;
    if (Math.hypot(px - k.x, py - k.y) > 250) { k.x = px; k.y = py; }
    const f = 1 - Math.exp(-14 * dt);
    k.x += (px - k.x) * f; k.y += (py - k.y) * f;
    let da = k.net.a - k.angle; da = Math.atan2(Math.sin(da), Math.cos(da));
    k.angle += da * f;
    k.idx = track.nearest(k.x, k.y, k.idx).idx;
  }

  // hazards motion / expiry
  for (const [id, h] of R.hazards) {
    const age = (now - h.born) / 1000;
    if (h.kind === 'zap') {
      h.x = h.x0 + h.vx * age; h.y = h.y0 + h.vy * age;
      if (age > 2.2) R.hazards.delete(id);
    } else if (age > 40) R.hazards.delete(id);
  }
  // item box respawn
  for (const b of track.itemBoxes) if (!b.active && now > b.respawnAt) b.active = true;
  // particles
  for (const p of R.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  R.particles = R.particles.filter((p) => p.life > 0);

  // network send at 20 Hz
  R.sendAcc += dt;
  if (R.sendAcc >= 0.05) {
    R.sendAcc = 0;
    for (const k of R.karts.values()) {
      if (!k.local) continue;
      net.send({
        t: 'state', id: k.id,
        x: Math.round(k.x), y: Math.round(k.y), a: +k.angle.toFixed(3),
        vx: Math.round(k.vx), vy: Math.round(k.vy), s: Math.round(k.speed),
        prog: k.prog, spin: +k.spin.toFixed(2), boost: +k.boost.toFixed(2),
        drift: k.drifting ? k.driftDir : 0, dc: +k.driftCharge.toFixed(2),
      });
    }
  }

  // item button edge
  if ((input.item || keys.item) && !R.itemHeld && started && !R.me.finished) useItem(R.me);
  R.itemHeld = input.item || keys.item;

  // camera
  const me = R.me;
  const cf = 1 - Math.exp(-10 * dt);
  R.cam.x += (me.x - R.cam.x) * cf; R.cam.y += (me.y - R.cam.y) * cf;
  let da = me.angle - R.cam.a; da = Math.atan2(Math.sin(da), Math.cos(da));
  R.cam.a += da * (1 - Math.exp(-5 * dt));

  sound.engine(Math.abs(me.speed) / 360, me.boost > 0);
  updateHud(R, now, started, total);
}

function updateHud(R, now, started, total) {
  const me = R.me;
  const pos = me.rank || 1;
  const posHtml = `${pos}<sup>${ordinal(pos).slice(-2)}</sup>`;
  if (R._pos !== posHtml) { $('#hud-pos').innerHTML = posHtml; R._pos = posHtml; }
  const lap = Math.min(R.laps, Math.max(1, me.lap));
  $('#hud-lap').textContent = `Lap ${lap}/${R.laps}`;
  if (me.lap !== R._lap) {
    if (me.lap === R.laps && R.laps > 1 && R._lap === R.laps - 1) { banner('FINAL LAP!', 'small', 1500); sound.lap(); }
    else if (R._lap && me.lap > R._lap && me.lap <= R.laps) { banner(`LAP ${me.lap}`, 'small', 1000); sound.lap(); }
    R._lap = me.lap;
  }
  const elapsed = me.finished ? me.finishTime : started ? now - R.startAt : 0;
  $('#hud-time').textContent = fmtTime(elapsed);

  const slot = me.rolling > 0 ? Object.values(ITEMS)[Math.floor(now / 80) % 4].icon : me.item ? ITEMS[me.item].icon + (me.item === 'triple' ? `<small style="font-size:14px">×${me.tripleLeft}</small>` : '') : '';
  if (R._slot !== slot) { $('#hud-item').innerHTML = slot; R._slot = slot; }

  // countdown & banners
  if (!started) {
    const n = Math.ceil((R.startAt - now) / 1000);
    if (n !== R.lastCount && n <= 3) { R.lastCount = n; banner(String(n), '', 900); sound.beep(440, 0.15); }
  } else if (R.lastCount !== 0) {
    R.lastCount = 0; banner('GO!', '', 800); sound.beep(880, 0.35);
  }
  if (me.finished && !R._finBanner) { R._finBanner = true; banner(`FINISH! ${ordinal(me.place || pos)}`, 'small', 4000); }
  const b = $('#banner');
  if (started && !me.finished && me.wrongWay && !R._bannerUntil) { b.className = 'banner warn'; b.textContent = 'WRONG WAY!'; }
  else if (!R._bannerUntil && b.classList.contains('warn')) { b.className = 'banner'; b.textContent = ''; }
  if (R._bannerUntil && now > R._bannerUntil) { R._bannerUntil = 0; $('#banner').textContent = ''; }
}
function banner(text, cls, ms) {
  const b = $('#banner');
  b.className = 'banner ' + (cls || '');
  b.textContent = text;
  if (S.race) S.race._bannerUntil = performance.now() + ms;
}

// ---- rendering ----
function render(R, now) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const { track } = R;
  const th = track.def.theme;
  const time = now / 1000;
  const scale = Math.min(1.25, Math.max(0.55, Math.min(w, h) / 480)) * (R.me.boost > 0 ? 0.95 : 1);

  ctx.fillStyle = th.bg;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h * 0.66);
  ctx.scale(scale, scale);
  ctx.rotate(-R.cam.a - Math.PI / 2);
  ctx.translate(-R.cam.x, -R.cam.y);
  const viewR = Math.hypot(w, h) / scale;

  // ground texture
  const cell = 110;
  const cx0 = Math.floor((R.cam.x - viewR) / cell), cx1 = Math.floor((R.cam.x + viewR) / cell);
  const cy0 = Math.floor((R.cam.y - viewR) / cell), cy1 = Math.floor((R.cam.y + viewR) / cell);
  ctx.fillStyle = th.bgDot;
  for (let gx = cx0; gx <= cx1; gx++) for (let gy = cy0; gy <= cy1; gy++) {
    const hsh = Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453;
    const f = hsh - Math.floor(hsh);
    ctx.beginPath(); ctx.arc(gx * cell + f * cell, gy * cell + ((f * 7.3) % 1) * cell, 6 + f * 10, 0, 7); ctx.fill();
  }

  // road
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = th.curbB; ctx.lineWidth = track.def.width + 22; ctx.stroke(track.path);
  ctx.setLineDash([28, 28]); ctx.strokeStyle = th.curbA; ctx.stroke(track.path); ctx.setLineDash([]);
  ctx.strokeStyle = th.road; ctx.lineWidth = track.def.width; ctx.stroke(track.path);
  ctx.setLineDash([36, 44]); ctx.strokeStyle = th.roadLine; ctx.globalAlpha = 0.55; ctx.lineWidth = 5; ctx.stroke(track.path); ctx.setLineDash([]); ctx.globalAlpha = 1;

  // start line
  {
    const p = track.pts[0], a = track.tangents[0];
    ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(a);
    const sq = 14, rows = Math.ceil(track.def.width / sq);
    for (let i = 0; i < rows; i++) for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#111' : '#fff';
      ctx.fillRect(-sq + j * sq, -track.half + i * sq, sq, sq);
    }
    ctx.restore();
  }

  for (const p of track.boostPads) drawBoostPad(ctx, p, time, track.def.width);
  for (const b of track.itemBoxes) if (b.active) drawItemBox(ctx, b, time);
  for (const hz of R.hazards.values()) drawHazard(ctx, hz, time);

  const camAngle = R.cam.a + Math.PI / 2;
  const karts = [...R.karts.values()].sort((a, b) => a.y - b.y);
  for (const k of karts) {
    if (Math.hypot(k.x - R.cam.x, k.y - R.cam.y) > viewR) continue;
    k.isMe = k === R.me; k.camAngle = camAngle;
    drawKart(ctx, k, time);
  }

  for (const p of R.particles) {
    ctx.globalAlpha = Math.max(0, p.life / 0.6);
    ctx.fillStyle = p.color; ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
  }
  ctx.globalAlpha = 1;

  // scenery above the road so trees overlap karts a little
  for (const d of track.decor) {
    if (Math.abs(d.x - R.cam.x) > viewR || Math.abs(d.y - R.cam.y) > viewR) continue;
    drawDecor(ctx, d, th, camAngle);
  }
  ctx.restore();

  // night vignette
  if (th.dark) {
    const g = ctx.createRadialGradient(w / 2, h * 0.66, 100, w / 2, h * 0.6, Math.max(w, h) * 0.7);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,10,0.55)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  // speed lines while boosting
  if (R.me.boost > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const x = Math.random() * w, y = Math.random() * h * 0.6;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 40 + Math.random() * 40); ctx.stroke();
    }
  }
  drawMinimap(R);
}

let mini = null;
function buildMinimap() {
  const c = $('#minimap');
  const mctx = hiDpi(c);
  const R = S.race; if (!R) return;
  const b = R.track.bounds;
  const w = c.clientWidth, h = c.clientHeight;
  const sc = Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY)) * 1.2;
  mini = { mctx, w, h, sc, ox: (b.minX + b.maxX) / 2, oy: (b.minY + b.maxY) / 2 };
}
function drawMinimap(R) {
  if (!mini) return;
  const { mctx, w, h, sc, ox, oy } = mini;
  mctx.clearRect(0, 0, w, h);
  mctx.save();
  mctx.translate(w / 2, h / 2); mctx.scale(sc, sc); mctx.translate(-ox, -oy);
  mctx.lineJoin = 'round';
  mctx.strokeStyle = 'rgba(255,255,255,0.85)'; mctx.lineWidth = R.track.def.width * 0.6; mctx.stroke(R.track.path);
  for (const k of R.karts.values()) {
    const ch = byId(CHARACTERS, k.character);
    mctx.fillStyle = k === R.me ? '#ffd23f' : ch.face;
    mctx.strokeStyle = '#000'; mctx.lineWidth = 2 / sc;
    mctx.beginPath(); mctx.arc(k.x, k.y, (k === R.me ? 6 : 4.5) / sc, 0, 7); mctx.fill(); mctx.stroke();
  }
  mctx.restore();
}

// ---- results ----
function showResults(standings) {
  const R = S.race; if (!R) return;
  R.results = standings;
  const ol = $('#results-list'); ol.innerHTML = '';
  for (const s of standings) {
    const li = document.createElement('li');
    if (s.id === S.myId) li.className = 'me';
    li.innerHTML = `<span class="place">${ordinal(s.place)}</span>`;
    li.appendChild(portraitCanvas(s.character, 36));
    li.insertAdjacentHTML('beforeend', `<span></span><span class="t">${s.time == null ? 'DNF' : fmtTime(s.time)}</span>`);
    li.children[2].textContent = s.name;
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

// ---------------- controls ----------------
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

renderSetup();
