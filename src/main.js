import './style.css';
import { CHARACTERS, KARTS, SKINS, TRACKS, ITEMS, CLASSES, DEFAULT_CC, classById, byId } from './shared/data.js';
import { buildTrack } from './shared/track.js';
import { PROTOCOL, GP_POINTS, GP_MIN, GP_MAX } from './shared/room.js';
import { TICK, kartStats, makeKart, stepKart, botInput, botTraffic, trackEffects, collide } from './shared/physics.js';
import { Session, normalizeCode, CODE_ALPHABET } from './net/net.js';
import { qrSvg } from './ui/qr.js';
import { buildKeypad } from './ui/keypad.js';
import { RaceClient } from './game/race.js';
import { Trials, Recorder, TRIAL_LAPS } from './game/trials.js';
import { encodeSave, decodeSave } from './game/savecode.js';
import { RaceView, CAM } from './render/view.js';
import { Turntable, portrait, kartShot } from './render/showroom.js';
import { Sound } from './ui/sound.js';
import { ICONS, ITEM_ORDER } from './ui/icons.js';
import { Confetti } from './ui/confetti.js';
import { Coach, tutorialDone, markTutorialDone } from './ui/coach.js';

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
const sfx = { move: () => sound.move(), ok: () => sound.ok(), back: () => sound.back(), pick: () => sound.pick() };
let vibrateOn = true; // set from saved settings below
const buzz = (heavy) => { if (vibrateOn) navigator.vibrate?.(heavy ? 90 : 25); };

// ---------------------------------------------------------------- profile
const saved = JSON.parse(localStorage.getItem('darwincars.profile') || '{}');
const pick = (list) => list[Math.floor(Math.random() * list.length)].id;
const valid = (list, id) => list.some((x) => x.id === id);
const profile = {
  name: saved.name || '',
  character: valid(CHARACTERS, saved.character) ? saved.character : pick(CHARACTERS),
  kart: valid(KARTS, saved.kart) ? saved.kart : KARTS[0].id,
  skin: valid(SKINS, saved.skin) ? saved.skin : pick(SKINS),
};
const course = {
  trackId: valid(TRACKS, saved.trackId) ? saved.trackId : TRACKS[0].id, laps: saved.laps || 3, cpus: saved.cpus ?? 5, cc: valid(CLASSES, saved.cc) ? saved.cc : DEFAULT_CC,
  // Grand Prix: type 'gp' races every course in `cup`, in order, with points that carry over
  type: saved.type === 'gp' ? 'gp' : 'single',
  cup: Array.isArray(saved.cup) ? saved.cup.filter((id) => valid(TRACKS, id)).slice(0, GP_MAX) : TRACKS.slice(0, 4).map((t) => t.id),
};
const isGp = () => !S.trial && course.type === 'gp';
// the settings the host sends the room (a cup of fewer than 2 courses is just a single race)
const configMsg = () => ({ t: 'config', trackId: course.trackId, laps: S.trial ? TRIAL_LAPS : course.laps, cc: course.cc, trial: S.trial, cup: isGp() && course.cup.length >= GP_MIN ? course.cup : null });
const save = () => localStorage.setItem('darwincars.profile', JSON.stringify({ ...profile, ...course }));
const displayName = () => profile.name.trim() || byId(CHARACTERS, profile.character).name;

// conn, myId, lobby, race, mode: 'solo' | 'host' | 'guest', code; trial: a solo race against the clock;
// frozen: the race stands still while it changes hosts or this browser reconnects (lost)
const trials = new Trials((() => { try { return localStorage; } catch { return null; } })());
const S = { screen: 'title', mode: null, trial: false, conn: null, frozen: false, lost: false, myId: null, lobby: null, race: null, code: null, courseMode: 'solo' };
const trackCache = {};
const getTrack = (id) => (trackCache[id] ||= buildTrack(byId(TRACKS, id)));

const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return s[(v - 20) % 10] || s[v] || s[0]; };
const fmtTime = (ms) => {
  if (ms == null) return '—';
  const s = Math.max(0, ms) / 1000;
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
};
// a button's label sits in its own span so it can change without losing an icon
$$('.btn').forEach((b) => { if (!b.querySelector('.lbl')) b.innerHTML = b.innerHTML.replace(/([^>]+)$/, '<span class="lbl">$1</span>'); });
const setLabel = (b, text) => { (b.querySelector('.lbl') || b).textContent = text; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

let toastTimer;
function toast(msg, ms = 2800) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

/** A notice that stays up until it is cleared: the host is away, the race is changing hosts. */
function note(msg = '') {
  const n = $('#host-note');
  if (msg) n.textContent = msg;
  n.classList.toggle('show', !!msg);
}

// ---------------------------------------------------------------- screens + navigation
const BACK = { menu: 'title', racer: 'menu', join: 'menu', howto: 'menu', save: 'menu' };
function show(id) {
  // the old screen fades out under the new one (the race cuts straight in)
  const old = S.screen !== id && S.screen !== 'race' && id !== 'race' ? $('#screen-' + S.screen) : null;
  $$('.screen.leaving').forEach((el) => el.classList.remove('leaving'));
  if (old) { old.classList.add('leaving'); setTimeout(() => old.classList.remove('leaving'), 180); }
  S.screen = id;
  hideSheets();
  $$('.screen').forEach((el) => el.classList.toggle('active', el.id === 'screen-' + id));
  document.body.classList.toggle('racing', id === 'race');
  document.body.classList.toggle('deep', !['title', 'menu', 'race'].includes(id));
  if (id === 'menu') renderCard();
  if (id === 'racer') { $('#roster').fill(); renderRacer(); }
  if (id === 'course') renderCourse();
  if (id === 'lobby') renderLobby();
  if (id === 'join') openJoin();
  if (id === 'save') openSave();
  if (id !== 'race') startAttract();
  focusFirst();
}
function goBack() {
  if (closeSheet()) return;
  if (S.screen === 'save' && !$('#save-confirm').classList.contains('hidden')) return closeSaveConfirm();
  if (S.screen === 'course' && S.trial && S.conn) return leave(); // after a run: there is no lobby to go back to
  if (S.screen === 'course') return show(S.courseMode === 'lobby' ? 'lobby' : 'menu');
  if (S.screen === 'lobby') return leave();
  if (S.screen === 'racer' && S.conn) return show('lobby'); // joined a room: Back keeps you in it
  if (BACK[S.screen]) show(BACK[S.screen]);
}

// keyboard / controller focus: a highlighted element in whatever is on top
let kbNav = false;
let focused = null;
// sheets (settings, QR code) open over whatever screen is showing
const SHEETS = ['#settings', '#qr'];
const openSheet = () => SHEETS.find((id) => !$(id).classList.contains('hidden'));
const hideSheets = () => SHEETS.forEach((id) => $(id).classList.add('hidden'));
/** Close the open sheet, if any, and put the focus back on the button that opened it. */
function closeSheet() {
  const id = openSheet();
  if (!id) return false;
  if (id === '#settings') showSettings(false); else showQr(false);
  return true;
}
function navRoot() {
  if (openSheet()) return $(openSheet());
  for (const id of ['#results', '#pause']) if (!$(id).classList.contains('hidden') && S.screen === 'race') return $(id);
  if (S.screen === 'racer' && !$('#name-sheet').classList.contains('hidden')) return $('#name-sheet');
  if (S.screen === 'save' && !$('#save-confirm').classList.contains('hidden')) return $('#save-confirm');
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
if (import.meta.env.DEV) window.__dc = { S, view }; // dev-server only: lets test scripts reach the race
view.resize();
let attract = null;
function startAttract(trackId) {
  if (attract) { view.attract = true; return; }
  // the course that is already built, or else the one most likely to be raced next: that race then starts without building it again
  const track = trackId ? getTrack(trackId) : view.track || getTrack(tutorialDone() || AUTOPILOT ? (isGp() && course.cup[0]) || course.trackId : 'meadow');
  view.attract = true;
  view.load(track);
  const karts = [];
  // a plain stretch of road well past the start banner and the grandstands
  let from = 60; while (from < track.N / 2 && [0, 20, 40, 60].some((d) => track.zoneAt(from + d))) from += 10;
  for (let i = 0; i < 6; i++) {
    const idx = from + 30 - i * 5, p = track.pts[idx], a = track.tangents[idx], lat = (i % 2 ? 0.35 : -0.35) * track.half;
    const g = { x: p[0] - Math.sin(a) * lat, y: p[1] + Math.cos(a) * lat, angle: a, idx };
    const k = makeKart({ id: 'a' + i, name: '', character: CHARACTERS[i % CHARACTERS.length].id, kart: KARTS[i % KARTS.length].id, skin: SKINS[(i * 3) % SKINS.length].id, x: g.x, y: g.y, angle: g.angle, idx: g.idx, isBot: true });
    k.ai.skill = 0.8 + Math.random() * 0.15;
    karts.push(k);
  }
  attract = { track, karts, acc: 0, t: 0, follow: 0, nextSwitch: 9 };
}
function stopAttract() { attract = null; view.attract = false; clearTimeout(nextUpTimer); }
/** In the lobby there is time to spare: put the course that comes next behind it, so the race can start at once. */
let nextUpTimer = 0;
function nextUp(trackId) {
  clearTimeout(nextUpTimer);
  if (!attract || view.track?.def.id === trackId) return;
  nextUpTimer = setTimeout(() => { // a moment later, in case the host is still choosing
    if (!attract || S.screen !== 'lobby' || S.lobby?.trackId !== trackId) return;
    attract = null; startAttract(trackId);
  }, 700);
}
let attractWait = 0;
function stepAttract(dt, time) {
  const A = attract;
  // phones: behind the frosted sub-menus the backdrop runs at half rate, which leaves more time for the menu itself
  if (isTouch && document.body.classList.contains('deep') && !attractWait) { attractWait = dt; return; }
  dt += attractWait; attractWait = 0;
  A.acc += dt;
  while (A.acc >= TICK) {
    A.acc -= TICK; A.t += TICK;
    for (const k of A.karts) {
      botTraffic(k, A.karts, A.track, TICK);
      const inp = botInput(k, A.track, A.t);
      inp.gas = inp.gas && Math.random() < k.ai.skill + 0.12;
      stepKart(k, inp, TICK, A.track);
      trackEffects(k, A.track);
    }
    for (let i = 0; i < A.karts.length; i++) for (let j = i + 1; j < A.karts.length; j++) collide(A.karts[i], A.karts[j]);
  }
  if (A.t > A.nextSwitch) { A.follow = (A.follow + 1) % A.karts.length; A.nextSwitch = A.t + 9; view.cam = null; }
  const shown = A.karts.map((k) => ({ ...k, isMe: true, z: k.z || 0, mode: k.mode || 'road', shield: false }));
  view.render(dt, time, shown, shown[A.follow], [], new Set());
}

// ---------------------------------------------------------------- title + main menu
$('#btn-press').onclick = () => {
  sound.unlock(); sound.music('menu'); sfx.ok(); goFullscreen();
  if (tutorialDone() || AUTOPILOT) show('menu'); else startTutorial();
};
$$('[data-go]').forEach((b) => b.addEventListener('click', () => {
  sound.unlock(); sfx.ok();
  const go = b.dataset.go;
  if (go === 'tutorial') startTutorial();
  else if (go === 'solo' || go === 'host' || go === 'trial') { S.trial = go === 'trial'; S.courseMode = S.trial ? 'solo' : go; show('course'); } else show(go);
}));

function renderCard() {
  const ch = byId(CHARACTERS, profile.character), sk = byId(SKINS, profile.skin), kt = byId(KARTS, profile.kart);
  $('#card-kart').src = kartShot(profile.character, profile.kart, profile.skin);
  $('#card-name').textContent = displayName();
  $('#card-sub').innerHTML = `${displayName() === ch.name ? 'The ' + esc(ch.species) : esc(ch.name) + ' the ' + esc(ch.species)}<br>${esc(kt.name)} · ${esc(sk.name)}`;
}

// ---------------------------------------------------------------- full screen
// Phones go full screen on the first tap. Someone who leaves it is left alone; the corner button brings it back.
// iPhones can't do this from a web page, so there the button explains Add to Home Screen instead.
const root = document.documentElement;
const reqFull = root.requestFullscreen || root.webkitRequestFullscreen;
const fullEl = () => document.fullscreenElement || document.webkitFullscreenElement;
const standalone = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
let leftFull = false, wasFull = false;
function goFullscreen(asked = false) {
  if (!isTouch || !reqFull || fullEl() || standalone) return;
  if (!asked && (leftFull || /iPhone|iPad/.test(navigator.userAgent))) return;
  try { reqFull.call(root)?.catch?.(() => {}); } catch {}
}
function lockOrientation(on) {
  try {
    if (!on) screen.orientation?.unlock?.();
    else if (fullEl()) screen.orientation?.lock?.(innerHeight > innerWidth ? 'portrait' : 'landscape')?.catch?.(() => {});
  } catch {}
}
function onFullChange() {
  const on = !!fullEl();
  leftFull = wasFull && !on;
  wasFull = on;
  document.body.classList.toggle('is-full', on);
  if (on && S.race) lockOrientation(true);
}
document.addEventListener('fullscreenchange', onFullChange);
document.addEventListener('webkitfullscreenchange', onFullChange);
document.body.classList.toggle('standalone', !!standalone);
$('#btn-full').onclick = () => {
  sfx.ok();
  if (reqFull) goFullscreen(true); else toast('To play full screen: Share, then Add to Home Screen', 5000);
};

// ---------------------------------------------------------------- tutorial: a practice drive on your own
async function startTutorial() {
  if (S.busy) return;
  S.tutorial = true; S.trial = false; S.courseMode = 'solo';
  await startSession('solo');
  if (!S.conn) { S.tutorial = false; show('menu'); }
}
function endTutorial() {
  if (!S.tutorial) return;
  markTutorialDone();
  sfx.ok();
  leave();
}

// ---------------------------------------------------------------- racer select
const turntable = new Turntable($('#turntable'));
const confetti = new Confetti($('#confetti'));
const WEIGHT = {
  light: { label: 'Light', dots: 1 },
  medium: { label: 'Medium', dots: 2 },
  heavy: { label: 'Heavy', dots: 3 },
};
const STATS = [['speed', 'Speed', '--pink'], ['accel', 'Quick start', '--peach'], ['handling', 'Handling', '--mint'], ['drift', 'Drift', '--sky'], ['weight', 'Weight', '--lilac']];
// What the stat bars show: the kart's 1..5 numbers, nudged by the combined weight the physics uses
// (top speed is the kart's alone; heavier = slower start, wider turns). Same slopes as physics.kartStats().
function comboStats(characterId, kartId) {
  const base = byId(KARTS, kartId).stats, w = kartStats(characterId, kartId).weight, d = w - 3;
  const raw = { speed: base.speed, accel: base.accel - 0.67 * d, handling: base.handling - 0.45 * d, drift: base.drift, weight: w };
  const out = {};
  for (const [k] of STATS) out[k] = Math.max(1, Math.min(5, Math.round(raw[k] * 2) / 2));
  return out;
}
function buildRoster() {
  const roster = $('#roster');
  for (const ch of CHARACTERS) {
    const b = document.createElement('button');
    b.className = 'slot'; b.dataset.nav = ''; b.dataset.id = ch.id;
    b.style.setProperty('--c', ch.face || ch.accent || '#ece5ff');
    b.setAttribute('aria-label', `${ch.name} the ${ch.species}`);
    b.innerHTML = `<img alt=""><span class="slot-name">${ch.name}</span>`;
    b.onclick = () => { profile.character = ch.id; save(); sfx.pick(); renderRacer(); };
    b.addEventListener('pointerenter', () => { if (!isTouch) previewChar(ch.id); });
    b.addEventListener('pointerleave', () => { if (!isTouch) previewChar(profile.character); });
    roster.appendChild(b);
  }
  // the portraits are drawn one at a time once the first course is up, or when the garage opens before that
  const left = $$('.slot', roster), draw = () => { const b = left.shift(); if (b) b.querySelector('img').src = portrait(b.dataset.id); };
  roster.fill = () => { while (left.length) draw(); };
  (async () => { while (!view.ready || S.screen === 'race') await new Promise((r) => setTimeout(r, 200)); kartShot(profile.character, profile.kart, profile.skin); while (left.length) { await new Promise((r) => setTimeout(r, 60)); if (S.screen !== 'race') draw(); else await new Promise((r) => setTimeout(r, 1000)); } })();
  const karts = $('#karts');
  for (const kt of KARTS) {
    const b = document.createElement('button');
    b.className = 'kart'; b.dataset.nav = ''; b.dataset.id = kt.id;
    b.setAttribute('aria-label', kt.name);
    b.innerHTML = `<img alt=""><span>${kt.name.split(' ')[0]}</span>`;
    b.onclick = () => { profile.kart = kt.id; save(); sfx.pick(); renderRacer(); };
    b.addEventListener('pointerenter', () => { if (!isTouch) previewKart(kt.id); });
    b.addEventListener('pointerleave', () => { if (!isTouch) previewKart(profile.kart); });
    karts.appendChild(b);
  }
  $('#stats').innerHTML = STATS.map(([k, label, c]) =>
    `<div class="stat" data-k="${k}" style="--c:var(${c})"><span>${label}</span><div class="segs"><i></i><i></i><i></i><i></i><i></i></div><em></em></div>`).join('');
  const paints = $('#paints');
  for (const sk of SKINS) {
    const b = document.createElement('button');
    b.className = 'paint'; b.dataset.nav = ''; b.dataset.id = sk.id;
    b.style.background = `linear-gradient(135deg, ${sk.base} 56%, ${sk.trim} 56%)`;
    b.setAttribute('aria-label', sk.name);
    b.onclick = () => { profile.skin = sk.id; save(); sfx.pick(); renderRacer(); };
    paints.appendChild(b);
  }
  $('#name').value = profile.name;
  $('#name').placeholder = 'Racer';
  $('#name').addEventListener('input', (e) => { profile.name = e.target.value; save(); });
  $('#name').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.target.blur(); } });
  if (isTouch) {
    $('#name').readOnly = true;
    $('#name').setAttribute('inputmode', 'none');
    $('#name').addEventListener('click', openNameSheet);
    buildKeypad($('#name-pad'), { digits: true, space: true, done: 'Done', onKey: typeName });
    $('#name-sheet').addEventListener('pointerdown', (e) => { if (e.target.id === 'name-sheet') closeNameSheet(); });
  }
  $('#item-list').innerHTML = ITEM_ORDER.map((id) => `<li>${ICONS[id]}<span><b>${ITEMS[id].name}</b><small>${ITEMS[id].desc}</small></span></li>`).join('');
}
function openNameSheet() {
  sfx.ok();
  $('#name-sheet').classList.remove('hidden');
  renderNameSheet();
  focusFirst();
}
function closeNameSheet() {
  $('#name-sheet').classList.add('hidden');
  $('#name').value = profile.name;
  renderRacer();
  focusFirst();
}
function renderNameSheet() {
  $('#name-text').textContent = profile.name;
  $('#name-display').classList.toggle('empty', !profile.name);
  $('#name-display').dataset.placeholder = byId(CHARACTERS, profile.character).name;
}
function typeName(k) {
  let n = profile.name;
  if (k === 'done') { sfx.ok(); closeNameSheet(); return; }
  if (k === 'back') n = n.slice(0, -1);
  else if (n.length < 12 && !(k === ' ' && (!n || n.endsWith(' ')))) {
    // capital at the start of each word, lower case after: names look right without a shift key
    n += (!n || n.endsWith(' ')) ? k : k.toLowerCase();
  } else { buzz(true); return; }
  profile.name = n; save(); sfx.move(); renderNameSheet();
}
let previewing = null;
let shownStats = null;
function showStats(characterId, kartId) {
  const key = characterId + kartId;
  if (shownStats === key) return;
  shownStats = key;
  const st = comboStats(characterId, kartId), base = byId(KARTS, kartId).stats;
  for (const [k] of STATS) {
    const row = $(`.stat[data-k=${k}]`);
    const v = st[k];
    $$('i', row).forEach((seg, i) => { seg.classList.toggle('on', v >= i + 1); seg.classList.toggle('half', v === i + 0.5); });
    const delta = v - base[k], em = $('em', row);
    em.className = delta >= 0.5 ? 'up' : delta <= -0.5 ? 'down' : '';
    em.title = delta >= 0.5 ? 'Boosted by your racer' : delta <= -0.5 ? 'Lowered by your racer' : '';
  }
}
function previewChar(id) { previewShow(id, profile.kart); }
function previewKart(id) { previewShow(profile.character, id); }
function previewShow(charId, kartId) {
  const key = charId + kartId + profile.skin;
  showStats(charId, kartId);
  const ch = byId(CHARACTERS, charId), w = WEIGHT[ch.weight] || WEIGHT.medium;
  $('#np-name').textContent = ch.name;
  $('#np-species').textContent = 'the ' + ch.species;
  const wc = $('#np-weight');
  wc.className = 'wclass ' + ch.weight;
  wc.innerHTML = `<i class="${w.dots > 0 ? 'on' : ''}"></i><i class="${w.dots > 1 ? 'on' : ''}"></i><i class="${w.dots > 2 ? 'on' : ''}"></i>${w.label}`;
  const kt = byId(KARTS, kartId);
  $('#kart-blurb').innerHTML = `<b>${esc(kt.name)}</b> ${esc(kt.blurb)}`;
  if (previewing === key) return;
  previewing = key;
  turntable.show(charId, kartId, profile.skin);
}
function renderRacer() {
  $$('#roster .slot').forEach((b) => b.classList.toggle('sel', b.dataset.id === profile.character));
  $$('#karts .kart').forEach((b) => {
    b.classList.toggle('sel', b.dataset.id === profile.kart);
    b.querySelector('img').src = kartShot(profile.character, b.dataset.id, profile.skin);
  });
  $$('#paints .paint').forEach((b) => b.classList.toggle('sel', b.dataset.id === profile.skin));
  $('#paint-name').textContent = byId(SKINS, profile.skin).name;
  previewChar(profile.character);
  pushProfile();
}
$('#racer-ok').onclick = () => { sfx.ok(); show(S.conn ? 'lobby' : 'menu'); };
function pushProfile() { S.conn?.send({ t: 'profile', ...profile, name: displayName() }); }

// ---------------------------------------------------------------- course select
// water / glide stretches of a lap as {kind, a, b} with a < b in 0..1 (built track first, course data as fallback)
function zoneRanges(t) {
  const out = [];
  if (Array.isArray(t.zones) && t.zones.length) { for (const z of t.zones) out.push({ kind: z.kind, a: z.from / t.N, b: z.to / t.N }); return out; }
  const z = t.def.zones;
  if (z && !Array.isArray(z)) for (const kind of ['water', 'glide']) for (const [a, b] of z[kind] || []) out.push({ kind, a, b });
  else if (Array.isArray(z)) for (const q of z) out.push({ kind: q.kind, a: q.from, b: q.to });
  return out;
}
const zoneKinds = (def) => {
  const z = def.zones, kinds = new Set();
  if (Array.isArray(z)) z.forEach((q) => kinds.add(q.kind));
  else if (z) { if (z.water?.length) kinds.add('water'); if (z.glide?.length) kinds.add('glide'); }
  return kinds;
};
const ZONE_COL = { water: '#58bdf7', glide: '#9a7cff' };
const courseTint = (def) => (def.dark ? '#d9ccff' : mix(def.theme.bg, '#ffffff', 0.5));
// trace the centreline between two fractions of the lap
function tracePart(ctx, t, a, b) {
  const n = t.pts.length, i0 = Math.floor(a * n), i1 = Math.ceil(b * n);
  ctx.beginPath();
  for (let i = i0; i <= i1; i++) { const [x, y] = t.pts[i % n]; i === i0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
}
const mix = (hex, to, k) => {
  const c = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const a = c(hex), b = c(to);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join('');
};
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
  const road = t.def.width * 0.55, rim = 7 / sc;
  tracePart(ctx, t, 0, 1); ctx.closePath();
  ctx.strokeStyle = '#4a2d5c'; ctx.lineWidth = road + rim * 1.6; ctx.stroke();
  ctx.strokeStyle = '#fff8fc'; ctx.lineWidth = road; ctx.stroke();
  for (const z of zoneRanges(t)) {
    tracePart(ctx, t, z.a, z.b);
    if (z.kind === 'glide') { ctx.strokeStyle = '#4a2d5c'; ctx.lineWidth = road * 0.45; ctx.setLineDash([road * 0.5, road * 0.5]); ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle = ZONE_COL.glide; ctx.lineWidth = road * 0.28; ctx.setLineDash([road * 0.5, road * 0.5]); ctx.stroke(); ctx.setLineDash([]); }
    else { ctx.strokeStyle = ZONE_COL.water; ctx.lineWidth = road * 0.86; ctx.stroke(); }
  }
  if (line) {
    const [x, y] = t.pts[0], a = t.tangents[0];
    ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = '#ff8fc7'; ctx.strokeStyle = '#4a2d5c'; ctx.lineWidth = 3.5 / sc;
    ctx.beginPath(); ctx.roundRect(-7 / sc, -t.def.width * 0.4, 14 / sc, t.def.width * 0.8, 5 / sc); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
const PIN = { water: '#i-drop', glide: '#i-plane' };
const PIN_LABEL = { water: 'Splash zone', glide: 'Glide jump' };
function buildCourses() {
  const box = $('#courses');
  for (const def of TRACKS) {
    const b = document.createElement('button');
    b.className = 'course'; b.dataset.nav = ''; b.dataset.id = def.id;
    b.style.setProperty('--c', courseTint(def));
    const pins = [...zoneKinds(def)].map((k) => `<svg class="pin ${k}" viewBox="0 0 24 24"><title>${PIN_LABEL[k]}</title><use href="${PIN[k]}"/></svg>`).join('');
    b.innerHTML = `<canvas></canvas><span>${def.name}</span><div class="pins">${pins}</div><b class="cup-n"></b>`;
    b.setAttribute('aria-label', def.name);
    b.onclick = () => {
      course.trackId = def.id;
      if (isGp()) {
        // tap to add a course to the end of the cup, tap again to take it out
        const i = course.cup.indexOf(def.id);
        if (i >= 0) course.cup.splice(i, 1);
        else if (course.cup.length < GP_MAX) course.cup.push(def.id);
        else { buzz(true); toast(`A cup has up to ${GP_MAX} races`); }
      }
      save(); sfx.pick(); renderCourse();
    };
    box.appendChild(b);
  }
}
function renderCourse() {
  const def = byId(TRACKS, course.trackId), gp = isGp();
  $('#screen-course').classList.toggle('gp', gp);
  $('#screen-course').classList.toggle('trial', S.trial);
  $('#course-title').textContent = S.trial ? 'Time trial' : 'Choose a course';
  if (S.trial) renderTrialBest();
  $$('#race-type .rt').forEach((b) => { const on = b.dataset.type === course.type; b.classList.toggle('sel', on); b.setAttribute('aria-checked', on); });
  $$('#courses .course').forEach((b) => {
    const n = course.cup.indexOf(b.dataset.id);
    b.classList.toggle('sel', !gp && b.dataset.id === course.trackId);
    b.classList.toggle('in-cup', gp && n >= 0);
    b.querySelector('.cup-n').textContent = gp && n >= 0 ? n + 1 : '';
    requestAnimationFrame(() => drawCourse(b.querySelector('canvas'), b.dataset.id, { pad: 1.18, line: false }));
  });
  if (gp) {
    const n = course.cup.length;
    $('#course-name').textContent = n ? `Grand Prix · ${n} race${n > 1 ? 's' : ''}` : 'Grand Prix';
    $('#course-blurb').textContent = n < GP_MIN
      ? `Tap at least ${GP_MIN} courses, in the order you want to race them.`
      : `Points carry over: ${GP_POINTS.join(', ')}. The cup leader starts each race at the back.`;
    $('#course-badges').innerHTML = course.cup.map((id, i) => `<span class="badge cup"><i>${i + 1}</i>${esc(byId(TRACKS, id).name)}</span>`).join('') || '<span class="badge plain">No courses yet</span>';
  } else {
    $('#course-name').textContent = def.name;
    $('#course-blurb').textContent = def.blurb;
    const kinds = [...zoneKinds(def)];
    $('#course-badges').innerHTML = kinds.length
      ? kinds.map((k) => `<span class="badge ${k}"><svg viewBox="0 0 24 24"><use href="${PIN[k]}"/></svg>${PIN_LABEL[k]}</span>`).join('')
      : '<span class="badge plain">Classic road</span>';
  }
  $('#course-map').style.setProperty('--c', courseTint(def));
  requestAnimationFrame(() => drawCourse($('#course-map'), def.id, { pad: 1.08 }));
  const cls = classById(course.cc);
  $('#cc-blurb').textContent = S.trial ? '' : cls.blurb; // it talks about CPU racers
  $('#cc-minus').disabled = cls.id === CLASSES[0].id;
  $('#cc-plus').disabled = cls.id === CLASSES[CLASSES.length - 1].id;
  for (const [id, v] of [['#laps', course.laps], ['#cpus', course.cpus], ['#cc', cls.name]]) {
    const el = $(id);
    if (el.textContent !== String(v)) { el.textContent = v; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  }
  $('#cpu-minus').parentElement.style.display = S.courseMode === 'lobby' ? 'none' : '';
  const short = gp && course.cup.length < GP_MIN;
  $('#course-ok').disabled = short;
  if (S.trial) setLabel($('#course-ok'), 'Start');
  else setLabel($('#course-ok'), { solo: gp ? 'Start Grand Prix' : 'Race!', host: 'Open room', lobby: S.mode === 'solo' ? (gp ? 'Start Grand Prix' : 'Race!') : 'Done' }[S.courseMode]);
  if (focused && !isVisible(focused)) focusFirst();
}
/** Time trial: the record to beat on the course and class being picked. */
function renderTrialBest() {
  const best = trials.best(course.trackId, course.cc), el = $('#trial-best');
  el.innerHTML = best
    ? `<span>Best time<b>${fmtTime(best.time)}</b></span><span>Best lap<b>${fmtTime(best.lap)}</b></span>`
    : `<span>${TRIAL_LAPS} laps, no items, no rivals. Set a time, then race your ghost.</span>`;
  el.classList.toggle('empty', !best);
  setLabel($('#btn-ghost'), `Ghost: ${settings.ghost ? 'On' : 'Off'}`);
}
$('#btn-ghost').onclick = () => { settings.ghost = !settings.ghost; applySettings(); sfx.ok(); renderTrialBest(); };
$$('#race-type .rt').forEach((b) => (b.onclick = () => {
  if (course.type === b.dataset.type) return;
  course.type = b.dataset.type;
  // switching to a Grand Prix with an empty cup starts it from the course you were looking at
  if (isGp() && !course.cup.length) course.cup = [course.trackId];
  save(); sfx.move(); renderCourse();
}));
$('#cup-all').onclick = () => { course.cup = TRACKS.map((t) => t.id).slice(0, GP_MAX); save(); sfx.pick(); renderCourse(); };
$('#cup-clear').onclick = () => { course.cup = []; save(); sfx.back(); renderCourse(); };
const stepper = (id, key, min, max, d) => ($(id).onclick = () => {
  const v = Math.max(min, Math.min(max, course[key] + d));
  if (v !== course[key]) { course[key] = v; save(); sfx.move(); renderCourse(); }
});
stepper('#laps-minus', 'laps', 1, 5, -1); stepper('#laps-plus', 'laps', 1, 5, 1);
stepper('#cpu-minus', 'cpus', 0, 7, -1); stepper('#cpu-plus', 'cpus', 0, 7, 1);
for (const [id, d] of [['#cc-minus', -1], ['#cc-plus', 1]]) $(id).onclick = () => {
  const i = CLASSES.findIndex((c) => c.id === course.cc);
  const n = CLASSES[Math.max(0, Math.min(CLASSES.length - 1, i + d))];
  if (n.id !== course.cc) { course.cc = n.id; save(); sfx.move(); renderCourse(); }
};
$('#course-ok').onclick = () => {
  sound.unlock(); sfx.ok(); sound.prime(isGp() ? course.cup[0] : course.trackId);
  if (S.courseMode === 'solo') startSession('solo');
  else if (S.courseMode === 'host') startSession('host');
  else {
    S.conn?.send(configMsg());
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
  $$('#code-boxes span').forEach((s, i) => { s.textContent = v[i] || ''; s.classList.toggle('cur', i === Math.min(v.length, 3) && (isTouch || document.activeElement === $('#code-input'))); });
  $('#join-ok').disabled = v.length !== 4 || !!S.joining;
}
$('#code-input').addEventListener('input', () => { renderCode(); if ($('#code-input').value.length === 4) sfx.move(); });
$('#code-input').addEventListener('focus', renderCode);
$('#code-input').addEventListener('blur', renderCode);
$('#code-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); $('#join-ok').click(); }
  if (e.key === 'Escape') { e.preventDefault(); e.target.blur(); sfx.back(); goBack(); }
});
$('#code-boxes').onclick = () => { if (!isTouch) $('#code-input').focus(); };
if (isTouch) buildKeypad($('#code-pad'), {
  allowed: CODE_ALPHABET,
  onKey: (k) => {
    const inp = $('#code-input');
    if (S.joining) return;
    if (k === 'back') { if (!inp.value) return; inp.value = inp.value.slice(0, -1); sfx.back(); }
    else if (inp.value.length < 4) { inp.value += k; sfx.move(); }
    else { buzz(true); return; }
    $('#join-status').textContent = ''; $('#join-status').classList.remove('error');
    renderCode();
    if (inp.value.length === 4) setFocus($('#join-ok'), true);
  },
});
$('#join-ok').onclick = () => {
  const code = normalizeCode($('#code-input').value);
  if (code.length === 4) startSession('guest', code);
};

// ---------------------------------------------------------------- save code: this device's progress as text (game/savecode.js)
let incoming = null; // a code that has been read and waits for a yes
function openSave() {
  $('#save-code').textContent = encodeSave({ ...profile, settings, steer: steerMode }, (t, cc) => trials.best(t, cc));
  $('#save-input').value = ''; $('#save-status').textContent = '';
  $('#save-paste').classList.toggle('hidden', !navigator.clipboard?.readText);
}
async function copySave(text, done) {
  try { await navigator.clipboard.writeText(text); sfx.ok(); toast(done); }
  catch { // no clipboard access: mark the code so it can be copied by hand
    getSelection().selectAllChildren($('#save-code'));
    toast('Couldn’t copy. The code is selected: copy it from there.', 5000);
  }
}
$('#save-copy').onclick = () => copySave($('#save-code').textContent, 'Code copied');
// after the #, so the code is never sent to the web server
$('#save-link').onclick = () => copySave(`${location.origin}${location.pathname}#save=${$('#save-code').textContent}`, 'Link copied');
$('#save-paste').onclick = async () => {
  try { $('#save-input').value = (await navigator.clipboard.readText()).trim(); } catch { $('#save-input').focus(); return; }
  readSave();
};
$('#save-check').onclick = () => readSave();
$('#save-input').addEventListener('input', () => { $('#save-status').textContent = ''; });
$('#save-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); readSave(); }
  if (e.key === 'Escape') { e.preventDefault(); e.target.blur(); }
});
const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
function readSave() {
  const text = $('#save-input').value;
  $('#save-status').textContent = '';
  if (!text.trim()) { $('#save-status').textContent = 'Paste a code first.'; return; }
  try { incoming = decodeSave(text); } catch (e) { $('#save-status').textContent = e.message; buzz(true); return; }
  sfx.ok();
  const { records, retired } = incoming, better = records.filter((r) => { const c = trials.compare(r.trackId, r.cc, r); return c.record || c.bestLap; }).length;
  $('#save-who').textContent = `${incoming.name.trim() || byId(CHARACTERS, incoming.character).name} · ${byId(CHARACTERS, incoming.character).name} · ${byId(KARTS, incoming.kart).name} · ${byId(SKINS, incoming.skin).name}`;
  $('#save-what').textContent = (records.length ? `${count(records.length, 'time trial record')}, ${better ? `${better} better than` : 'none better than'} here` : 'No time trial records')
    + (retired ? `. ${count(retired, 'old time')} left out: the course has changed.` : '');
  $('#save-records').disabled = !better;
  $('#save-note').textContent = 'Load everything replaces your name, racer and settings. Your faster times are always kept.';
  $('#save-confirm').classList.remove('hidden');
  focusFirst();
}
function closeSaveConfirm() { incoming = null; $('#save-confirm').classList.add('hidden'); focusFirst(); }
function loadSave(everything) {
  const got = incoming;
  closeSaveConfirm();
  if (!got) return;
  let added = 0, stored = true;
  for (const r of got.records) {
    const m = trials.merge(r.trackId, r.cc, r);
    if (m.record || m.bestLap) added++;
    stored &&= m.stored;
  }
  if (everything) {
    Object.assign(profile, { name: got.name, character: got.character, kart: got.kart, skin: got.skin });
    try { save(); } catch { stored = false; }
    $('#name').value = profile.name;
    Object.assign(settings, got.settings); applySettings();
    if (STEER_MODES.includes(got.steer)) setSteerMode(got.steer);
  }
  sfx.ok();
  toast(!stored ? 'This browser is out of storage or blocks it. What you loaded lasts until you close the game.'
    : [everything && 'Save loaded', added && `${count(added, 'record')} added`].filter(Boolean).join(' · ') || 'Nothing to add', stored ? 2800 : 6000);
  show('menu');
}
$('#save-all').onclick = () => loadSave(true);
$('#save-records').onclick = () => loadSave(false);
$('#save-cancel').onclick = () => { sfx.back(); closeSaveConfirm(); };
/** Opened from a save link: asks before anything is loaded. Returns whether there was a code. */
function openSaveLink() {
  if (!/^#save=./.test(location.hash)) return false;
  if (S.conn || S.busy) { toast('Finish your race first, then open the save link again.', 5000); return false; }
  const link = location.hash;
  history.replaceState(null, '', location.pathname + location.search); // so a reload or an invite link doesn't carry it along
  $('#save-confirm').classList.add('hidden');
  show('save');
  $('#save-input').value = link.slice(6);
  readSave();
  return true;
}
window.addEventListener('hashchange', openSaveLink);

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
      conn = await new Session().join(code);
    } else {
      if (mode === 'host') toast('Getting a room code…');
      conn = await new Session().host({ online: mode === 'host' });
    }
    S.code = conn.code || null;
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

// A player's seat: the room and the token that gets them back into it after reloading the page. Kept for this tab only.
const SEAT_KEY = 'darwincars.seat';
const seat = {
  get(code) { try { const s = JSON.parse(sessionStorage.getItem(SEAT_KEY)); return s?.code === code ? s.token : undefined; } catch { return undefined; } },
  set(code, token) { try { sessionStorage.setItem(SEAT_KEY, JSON.stringify({ code, token })); } catch {} },
  clear() { try { sessionStorage.removeItem(SEAT_KEY); } catch {} },
};

function attach(conn) {
  S.conn = conn;
  conn.onmessage = onMessage;
  conn.onclose = (reason) => { leave(); toast(reason || 'Disconnected.', 4000); };
  sayHello();
}
const sayHello = () => S.conn.send({ t: 'hello', v: PROTOCOL, ...profile, name: displayName(), token: S.mode === 'guest' ? seat.get(S.code) : undefined });
/** Hold the race still, or let it go on from wherever the host has it. */
function freeze(on) {
  if (on || S.frozen) S.race?.client.freeze();
  if (S.race && !S.race.paused && on !== S.frozen) sound.pause(on);
  S.frozen = on;
}

function leave() {
  const { conn } = S;
  if (S.tutorial) markTutorialDone(); // quitting counts as skipping
  freeze(false);
  seat.clear();
  Object.assign(S, { conn: null, lost: false, lobby: null, myId: null, mode: null, code: null, tutorial: false, trial: false });
  if (conn) { conn.onclose = null; conn.close(); }
  note();
  endRace();
  show('menu');
}
$('#btn-leave').onclick = () => { sfx.back(); leave(); };

function addBot() { // the room picks the name
  S.conn.send({ t: 'add-bot', character: pick(CHARACTERS), kart: pick(KARTS), skin: pick(SKINS) });
}

const hostName = () => S.lobby?.players.find((p) => p.id === S.lobby.hostId)?.name || 'The host';
const hostLine = () => (S.lobby?.hostId === S.myId ? 'You’re hosting now.' : `${hostName()} is hosting now.`);
function onMessage(m) {
  switch (m.t) {
    case 'welcome':
      if (S.code) seat.set(S.code, m.token);
      S.myId = m.id;
      if (m.back) { freeze(!!m.held); show('lobby'); toast('You’re back!', 3500); break; } // a race in progress follows
      if (S.tutorial) S.conn.send({ t: 'config', trackId: 'meadow', laps: 5, cc: 50, cup: null });
      else if (S.mode !== 'guest') {
        S.conn.send(configMsg());
        if (!S.trial) for (let i = 0; i < course.cpus; i++) addBot();
      }
      if (S.mode === 'solo') S.conn.send({ t: 'start' });
      else if (S.mode === 'guest') show('racer'); // pick a racer before the lobby; picks go to the room as you make them
      else show('lobby');
      break;
    case 'error': { const msg = m.msg; leave(); toast(msg, 5000); break; }
    case 'lobby': {
      const prev = S.lobby;
      S.lobby = m;
      if (prev && prev.hostId !== m.hostId && !S.frozen) toast(hostLine(), 4000); // a race that is on hold says so itself
      if (m.phase === 'lobby' && S.race) {
        endRace();
        if (S.mode !== 'solo') show('lobby');
      } else if (S.screen === 'lobby') renderLobby();
      if (prev && S.screen === 'lobby') {
        const before = new Set(prev.players.map((p) => p.id));
        for (const p of m.players) if (!before.has(p.id) && !p.isBot && p.id !== S.myId) { toast(`${p.name} joined`); sound.fx('join'); }
      }
      updateResultsButtons();
      break;
    }
    case 'race-start': if (S.race?.no !== m.no) startRace(m); break;
    case 'snap': S.race?.client.onSnapshot(m, performance.now()); S.race?.trial?.recorder.add(m); break;
    case 'results':
      if (S.results) break; // sent again to whoever missed them
      if (m.trial && S.race?.trial) showTrialResults(m.trial, m.standings[0]); else showResults(m.standings, m.gp);
      break;
    case 'left': case 'dropped': case 'returned': {
      if (m.id === S.myId) break;
      const p = S.race?.client.players.get(m.id) || S.lobby?.players.find((q) => q.id === m.id);
      if (p) toast(m.t === 'left' ? `${p.name} left` : m.t === 'dropped' ? `${p.name} lost connection. Holding their spot…` : `${p.name} is back`);
      break;
    }
    case 'lost': S.lost = true; freeze(true); note('Connection lost. Reconnecting…'); break;
    // the host is away or the room is changing hosts (see net.js)
    case 'away': note(m.on ? `${hostName()} is away. The game waits a moment.` : ''); break;
    case 'moving':
      S.mode = 'guest';
      S.lost = false;
      freeze(true);
      if (m.mine) S.handedOver = true;
      note(m.mine ? `You’re away. Handing over to ${m.to}…`
        : `${m.from || 'The host'} ${{ away: 'is away', left: 'left', lost: 'isn’t answering' }[m.why]}. Handing over to ${m.you ? 'you' : m.to || 'the next player'}…`);
      break;
    case 'hosting': S.mode = 'host'; break;
    case 'back': // reached the new host (or the old one again)
      S.myId = m.id;
      freeze(m.held);
      if (!m.held) note();
      if (S.lost) toast('You’re back!', 3500);
      S.lost = false;
      break;
    case 'resume':
      if (m.in) { note(`${hostLine()} The race goes on in ${m.in}…`); break; }
      freeze(false);
      note();
      break;
    case 'gone': // back too late: the seat is taken, so join again
      freeze(false); S.lost = false; S.lobby = null;
      note();
      endRace();
      toast('The race went on without you. Joining again…', 4000);
      sayHello();
      break;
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
    if (isTouch && navigator.share) { await navigator.share({ title: 'Kartero', text: `Race me! Room code ${S.code}`, url }); return; }
    await navigator.clipboard.writeText(url);
    toast('Invite link copied');
  } catch (e) {
    if (e?.name !== 'AbortError') toast(url, 6000);
  }
};
function showQr(on) {
  $('#qr').classList.toggle('hidden', !on);
  if (on) {
    $('#qr-code').innerHTML = qrSvg(inviteLink());
    $('#qr-code').setAttribute('aria-label', `QR code to join room ${S.code}`);
    $('#qr-room').textContent = S.code;
  }
  focusFirst();
  if (!on) setFocus($('#btn-qr'), true);
}
$('#btn-qr').onclick = () => { sfx.ok(); showQr(true); };
$('#btn-qr-done').onclick = () => { sfx.back(); showQr(false); };
$('#btn-course').onclick = () => {
  sfx.ok(); S.courseMode = 'lobby';
  const L = S.lobby;
  course.trackId = L.trackId; course.laps = L.laps; if (L.cc) course.cc = L.cc;
  course.type = L.gp ? 'gp' : 'single';
  if (L.gp) course.cup = L.gp.tracks.slice();
  show('course');
};
$('#lob-cpu-minus').onclick = () => { sfx.move(); S.conn?.send({ t: 'remove-bot' }); };
$('#lob-cpu-plus').onclick = () => { sfx.move(); addBot(); };
$('#btn-start').onclick = () => { sound.unlock(); sfx.ok(); S.conn?.send({ t: 'start' }); };

function renderLobby() {
  const L = S.lobby;
  if (!L) return;
  const isHost = L.hostId === S.myId;
  const def = byId(TRACKS, L.trackId);
  nextUp(L.trackId);
  $('#lobby-title').textContent = isHost ? 'Your room' : 'Lobby';
  $('#code-card').style.display = S.code ? '' : 'none';
  $('#big-code').innerHTML = [...(S.code || '····')].map((c, i) => `<i style="animation-delay:${i * 60}ms">${esc(c)}</i>`).join('');
  $('#invite').style.display = isHost ? '' : 'none';
  const where = L.gp
    ? `Grand Prix · ${L.gp.started && !L.gp.done ? `race ${L.gp.round + 1} of ${L.gp.rounds}` : `${L.gp.rounds} races`}`
    : esc(def.name);
  $('#course-chip').innerHTML = `<span>${where} · ${L.laps} lap${L.laps > 1 ? 's' : ''} · ${classById(L.cc).name}</span>`;
  $('#host-tools').style.display = isHost ? '' : 'none';
  $('#btn-start').style.display = isHost ? '' : 'none';
  const humans = L.players.filter((p) => !p.isBot).length;
  const racing = L.phase === 'race' || L.phase === 'countdown';
  $('#lobby-status').textContent = racing ? 'A race is on. You’ll join the next one.'
    : !isHost ? 'Waiting for the host to start…'
      : humans === 1 ? 'Waiting for friends. You can start with CPU racers any time.' : '';

  const ol = $('#entrants');
  const html = L.players.map((p, i) => {
    const tag = p.away ? ['Reconnecting', 'away'] : p.id === L.hostId ? ['Host', 'host'] : p.isBot ? ['CPU', 'cpu'] : p.id === S.myId ? ['You', 'you'] : null;
    return `<li class="entrant${p.id === S.myId ? ' me' : ''}" style="animation-delay:${i * 40}ms"><img alt="" src="${kartShot(p.character, p.kart || KARTS[0].id, p.skin)}"><span class="who">${esc(p.name)}</span>${tag ? `<span class="tag ${tag[1]}">${tag[0]}</span>` : ''}</li>`;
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
  const best = m.trial ? trials.best(m.trackId, m.cc) : null, ghost = best && settings.ghost ? trials.ghost(m.trackId, m.cc) : null;
  view.load(track, [...m.grid.map((p) => ({ ...p, isMe: p.id === S.myId })), ...(ghost ? [ghost.pose()] : [])]);
  const client = new RaceClient({ myId: S.myId, track, laps: m.laps, cc: m.cc, grid: m.grid, send: (o) => S.conn?.send(o) });
  S.race = { no: m.no, client, track, trackId: m.trackId, laps: m.laps, cc: m.cc, speedMul: classById(m.cc).speed, hud: {}, bannerUntil: 0, lastCount: null, finishMs: null, paused: false, gp: m.gp, trial: m.trial ? { best, ghost, recorder: new Recorder(S.myId), laps: [] } : null };
  document.body.classList.toggle('trialing', !!m.trial);
  renderSplits(S.race);
  applySettings(false); // sets this race's steering assist
  S.results = null; clearTimeout(resTabTimer);
  $('#results').classList.add('hidden');
  $('#pause').classList.add('hidden');
  setBanner('');
  confetti.clear();
  $$('#callouts .callout').forEach((c) => c.remove());
  $('#lap-of').textContent = '/' + m.laps;
  $('#steer-hint').style.display = '';
  $('#start-hint').innerHTML = `Hold <b>${isTouch ? 'Drift' : 'the gas'}</b> just before Go! for a boost. Too early stalls.`;
  show('race');
  view.resize();
  buildMinimap(track);
  // my kart first, so its engine is ready first
  const mine = m.grid.find((p) => p.id === S.myId);
  sound.grid(m.trackId, [mine, ...m.grid]);
  if (m.gp) toast(`Grand Prix · race ${m.gp.round + 1} of ${m.gp.rounds} · ${byId(TRACKS, m.trackId).name}`, 3200);
  document.body.classList.toggle('tutoring', !!S.tutorial);
  S.coach = S.tutorial ? new Coach($('#coach'), {
    touch: isTouch, steerMode, steerModes: STEER_MODES.map((m) => [m, STEER_NAMES[m]]), onSteer: (m) => { sfx.ok(); setSteerMode(m); },
    onStep: () => { sound.fx('step'); buzz(false); }, onEnd: endTutorial,
  }) : null;
  goFullscreen();
  lockOrientation(true);
}

function endRace() {
  confetti.clear();
  if (!S.race) return;
  S.race = null;
  S.results = null;
  S.coach?.close(); S.coach = null;
  document.body.classList.remove('tutoring', 'trialing');
  lockOrientation(false);
  clearTimeout(resTabTimer);
  sound.driveStop();
  sound.music('menu');
  $('#results').classList.add('hidden');
  $('#pause').classList.add('hidden');
  if (S.conn?.room) S.conn.room.paused = false;
}

// Keyboard steering eases in (about 0.15 s to full lock) and lets go at once, so a quick tap is a small
// correction instead of a 15-degree swerve at top speed.
let kbSteer = 0;
let gridDrift = false; // Drift is still held from the grid
function readInput(dt = 1 / 60) {
  const kTarget = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (!kTarget || Math.sign(kTarget) !== Math.sign(kbSteer)) kbSteer = 0;
  if (kTarget) kbSteer = Math.max(-1, Math.min(1, kbSteer + kTarget * 7 * dt));
  const steer = Math.max(-1, Math.min(1, kbSteer || pad.steer || touch.steer));
  const brake = !!(keys.brake || pad.brake || touch.brake);
  const gas = isTouch ? !brake : !!(keys.gas || pad.gas);
  const inp = { steer, gas, brake, drift: !!(keys.drift || pad.drift || touch.drift), item: !!(keys.item || pad.item || touch.item) };
  // the start boost: phones have no throttle, so Drift revs the engine on the grid (and must be let go before it hops)
  const grid = S.race?.client.phase === 'countdown';
  inp.rev = grid && !S.tutorial && !AUTOPILOT && !!(keys.gas || pad.gas || (isTouch && inp.drift));
  if (isTouch) {
    if (grid) gridDrift = inp.drift; else if (!inp.drift) gridDrift = false;
    if (gridDrift) inp.drift = false;
  }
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

// banners: the countdown is a bubble, laps and finish are a ribbon that bounces in, warnings are a pill
function setBanner(text, cls = '', ms = 0, sub = '') {
  const b = $('#banner');
  b.className = 'banner';
  $('#banner-text').textContent = text;
  $('#banner-sub').textContent = sub;
  if (text) {
    b.style.setProperty('--life', ms + 'ms');
    void b.offsetWidth;
    b.className = `banner show ${ms ? 'timed ' : ''}${cls}`;
  }
  if (S.race) S.race.bannerUntil = ms ? performance.now() + ms : 0;
}
const CALLOUT_COL = { sky: '--sky', mint: '--mint', lemon: '--lemon', pink: '--pink', lilac: '--lilac', peach: '--peach' };
function callout(text, color = 'pink') {
  const box = $('#callouts');
  while (box.children.length >= 2) box.firstElementChild.remove();
  const el = document.createElement('div');
  el.className = 'callout'; el.textContent = text;
  el.style.setProperty('--c', `var(${CALLOUT_COL[color]})`);
  box.appendChild(el);
  setTimeout(() => el.remove(), 1500);
}

// Time trial: the time to beat, and each finished lap against the same lap of that run
const gapText = (ms) => `${ms < 0 ? '−' : '+'}${(Math.abs(ms) / 1000).toFixed(2)}`;
function renderSplits(R) {
  if (!R.trial) return;
  const { best, laps } = R.trial;
  $('#hud-trial').innerHTML = `<div><span>Best</span><b>${best ? fmtTime(best.time) : '—'}</b></div>` + laps.map((lap, i) => {
    const gap = best ? lap - best.laps[i] : 0;
    return `<div><span>Lap ${i + 1}</span><b>${fmtTime(lap)}</b>${best ? `<i class="${gap < 0 ? 'up' : 'down'}">${gapText(gap)}</i>` : ''}</div>`;
  }).join('');
}

// Every event of the race: sparks, callouts, and a sound. Things that happen to others are heard from where they happen.
function handleEvents(R) {
  const me = R.client.me;
  for (const e of R.client.takeEvents()) {
    const mine = e.id === S.myId;
    if (e.e === 'launch' && mine && !e.local) continue; // already shown when it was pressed
    view.itemFx(e);
    const who = R.client.players.get(e.id)?.character, k = mine ? null : R.client.others.get(e.id)?.k;
    const at = mine ? null : sound.hear(me, e.x ?? k?.x, e.y ?? k?.y);
    const play = (name, vol = 1) => sound.fx(name, { at, vol });
    const say = (mood, delay = 0) => sound.say(who, mood, { at, delay, vol: mine ? 1 : 0.8 });
    if (e.e === 'hit') {
      if (e.kind !== 'bomb') view.burst(e.x, e.y, e.kind === 'zap' ? 0x8fd3ff : e.kind === 'rush' ? 0xffe36e : 0xb9a2ff);
      if (e.kind === 'zap') play('zapHit');
      play('spin'); say('ow', 0.12);
      if (mine) { sound.mix?.dip(0.5, 0.5); buzz(true); if (e.air) callout('Shot down!', 'peach'); }
    } else if (e.e === 'boom') {
      view.boom(e.x, e.y, e.z); sound.fx('boom', { at: sound.hear(me, e.x, e.y) });
    } else if (e.e === 'lap' && mine && R.trial) {
      const { best, laps } = R.trial;
      laps.push(e.lap); renderSplits(R);
      if (best && e.n < R.laps) { const gap = e.time - best.laps.slice(0, e.n).reduce((a, b) => a + b, 0); callout(gapText(gap), gap <= 0 ? 'mint' : 'peach'); }
    } else if (e.e === 'hop' && mine) play('hop');
    else if (e.e === 'trick' && mine) { play('trick'); say('yay', 0.1); callout('Trick!', 'lemon'); }
    else if (e.e === 'ring') { if (mine) { play('ring'); view.ringBurst(me.x, me.y, me.z); } }
    else if (e.e === 'draft' && mine) { play('draft'); callout('Slipstream!', 'sky'); }
    else if (e.e === 'bomb') play('lob');
    else if (e.e === 'rush') { play('rush'); say('yay', 0.35); if (mine) callout('Sugar Rush!', 'pink'); }
    else if (e.e === 'spring') { play('spring'); if (mine) { say('yay', 0.2); callout('Boing!', 'mint'); } }
    else if (e.e === 'boost') { // an item, or a boost pad / landing a trick
      const item = mine && ['turbo', 'triple'].includes(R.hud.had);
      if (mine) play(item ? 'boost' : 'pad'); else sound.fx('pad', { at, vol: 0.5, gap: 0.8 }); // the pack boosts all the time
      if (item && Math.random() < 0.5) say('yay', 0.15);
    } else if (e.e === 'launch') {
      if (e.how === 'stall') { if (mine) { sound.fx('down', { rate: 0.6, vol: 2 }); say('ow', 0.1); callout('Too early!', 'peach'); buzz(true); } }
      else if (mine) { play(e.how === 'perfect' ? 'miniOrange' : 'miniBlue'); say('yay', 0.2); callout(e.how === 'perfect' ? 'Perfect start!' : 'Good start!', e.how === 'perfect' ? 'lemon' : 'sky'); buzz(false); }
      else sound.fx('pad', { at, vol: 0.5, gap: 0.8 });
    } else if (e.e === 'roll' && mine) play('box');
    else if (e.e === 'zap') play('zapFire');
    else if (e.e === 'bump') {
      if (e.a === S.myId || e.b === S.myId) { sound.fx('bump', { gap: 0.2 }); buzz(false); }
      else { const o = R.client.others.get(e.a)?.k; sound.fx('bump', { at: sound.hear(me, o?.x, o?.y), vol: 0.6, gap: 0.6 }); }
    } else if (e.e === 'barged') { play('barged'); say('ow', 0.1); if (mine) { buzz(true); callout('Barged!', 'peach'); } }
    else if (e.e === 'shield') { play('shieldUp'); if (mine) callout('Shield up!', 'sky'); }
    else if (e.e === 'block') { play('shieldPop'); if (mine) { say('yay', 0.2); callout('Blocked!', 'mint'); buzz(false); } }
    else if (e.e === 'bee') { play('bee'); if (mine) callout('Buzzy Bee away!', 'lemon'); }
    else if (e.e === 'magnet') { play('magnet'); if (mine) callout('Magnet!', 'pink'); }
    else if (e.e === 'cloud') { play('cloud'); if (mine) { say('ow', 0.4); callout('Rain cloud on you!', 'lilac'); } }
    else if (e.e === 'splash') { play('splash'); if (mine) callout('Splash!', 'sky'); }
    else if (e.e === 'route') { if (mine) { play('ring'); callout(R.client.track.routes[R.client.me.route - 1]?.kind === 'alt' ? 'Side route!' : 'Shortcut!', 'mint'); } }
    else if (e.e === 'fall') { play('barged'); say('ow', 0.1); if (mine) { buzz(true); callout(fallTip(R, e), 'peach'); } }
    else if (e.e === 'bonk') { play('bump'); if (mine) { buzz(true); callout('Hop over it!', 'lemon'); } }
    else if (e.e === 'glide') { play('glide'); if (mine) callout('Glide!', 'lilac'); }
    else if (e.e === 'finish') {
      if (mine) {
        R.finishMs = e.time; sound.finish(e.place); setBanner('Finish!', 'finish', 3500, R.trial ? fmtTime(e.time) : `${e.place}${ordinal(e.place)} place`);
        if (e.place === 1 && !R.trial) confetti.burst(110, 0.5, 0.3);
        if (e.place <= 3) sound.say(who, 'yay', { delay: 0.5 });
      } else toast(`${R.client.players.get(e.id)?.name || 'Someone'} finished ${e.place}${ordinal(e.place)}`);
    }
  }
}

/** What to do differently, after falling off a shortcut or side route. */
function fallTip(R, e) {
  const r = R.client.track.routes[R.client.me.route - 1];
  if (!r) return 'Fell off!';
  const w = r.where(e.x, e.y), hole = r.hole(w.s);
  if (Math.abs(w.lat) > r.half) return 'Ease off in the bends!';
  return hole?.leap ? 'Boost across the gap!' : 'Hop over the gaps!';
}

// Sounds and music that follow how I drive rather than single events: engine, drift sparks, landings, how hot the race is.
function raceSound(R, dt, karts, me, inp) {
  const c = R.client, top = 360 * (R.speedMul || 1), was = R.heard || {}, racing = c.phase === 'race' && !c.hud.finished;
  const rivals = karts.filter((k) => !k.isMe && !k.ghost).map((k) => {
    const dx = k.x - me.x, dy = k.y - me.y, dist = Math.hypot(dx, dy) || 1;
    const vx = Math.cos(k.angle) * k.speed - Math.cos(me.angle) * me.speed, vy = Math.sin(k.angle) * k.speed - Math.sin(me.angle) * me.speed;
    return { id: k.id, kart: k.kart, dist, pan: Math.max(-1, Math.min(1, (-dx * Math.sin(me.angle) + dy * Math.cos(me.angle)) / Math.max(100, dist))), closing: -(vx * dx + vy * dy) / dist, speed: Math.abs(k.speed) / top, boost: k.boost, rush: k.rush, drifting: k.drifting };
  }).sort((a, b) => a.dist - b.dist);
  sound.driveFrame(dt, {
    speed: Math.abs(me.speed) / top, gas: c.phase === 'countdown' ? inp.rev : inp.gas && !(me.stall > 0), brake: inp.brake, steer: me.steerInput || 0, drifting: me.drifting, charge: me.driftCharge, boost: me.boost, offroad: me.offroad,
    mode: me.mode, z: me.z, rush: me.rush, spin: me.spin, draft: me.draft, final: !!R.hud.final, finished: c.hud.finished, phase: c.phase, rivals,
  });
  if (racing) {
    const tier = me.drifting ? (me.driftCharge > 1.3 ? 2 : me.driftCharge > 0.7 ? 1 : 0) : 0;
    if (tier > (was.tier || 0)) sound.fx(tier === 2 ? 'driftOrange' : 'driftBlue');
    if (was.tier && !me.drifting && me.boost > (was.boost || 0)) sound.fx(was.tier === 2 ? 'miniOrange' : 'miniBlue');
    const air = me.mode === 'air', hop = c.me.hop > 0 || c.me.spring > 0;
    if (was.air && !air) sound.fx('land');
    if (was.mode === 'water' && me.mode === 'road') sound.fx('splashOut');
    if (was.hop && !hop && !air) sound.fx('hopLand');
    Object.assign(was, { tier, boost: me.boost, air, hop, mode: me.mode });
    R.heard = was;
  }
  // the band plays harder near the front, in a scrap, or on a boost
  // (not while everyone is still bunched up after the start, so the song has somewhere to go)
  const near = c.raceMs > 9000 && (rivals[0]?.dist < 140 || (c.hud.rank <= 2 && rivals[0]?.dist < 400));
  sound.mood({ heat: racing && (near || me.boost > 0.3 || !!R.hud.final), rush: racing && me.rush > 0, mode: racing ? me.mode : 'road' });
}

// A Sugar Rush kart coming up behind you: warn once per kart, so you can steer out of its way
function rushWarning(R, karts, me, now) {
  R.rushWarned ||= {};
  const fx = Math.cos(me.angle), fy = Math.sin(me.angle);
  for (const k of karts) {
    if (k.isMe || !(k.rush > 0)) continue;
    const dx = k.x - me.x, dy = k.y - me.y;
    if (dx * fx + dy * fy > 0 || Math.hypot(dx, dy) > 600) continue;
    if ((R.rushWarned[k.id] || 0) > now) continue;
    R.rushWarned[k.id] = now + 4000;
    const side = -dx * fy + dy * fx; // + = coming up on your right
    callout(`Sugar Rush behind! ${side > 0 ? '→' : '←'}`, 'lemon');
    sound.fx('rushWarn'); buzz(false);
  }
}

const PLACE_COLORS = ['#ffe36e', '#8fd3ff', '#ffb38a'];
// Item roulette: spins fast, then slows like a slot machine until the host picks the item.
function itemHtml(hud, now, rollStart) {
  if (hud.rolling) {
    const n = Math.floor((1 - Math.exp(-(now - rollStart) / 420)) * 24);
    return ICONS[ITEM_ORDER[n % ITEM_ORDER.length]];
  }
  if (!hud.item) return '';
  return ICONS[hud.item] + (hud.item === 'triple' && hud.triple > 1 ? `<span class="count">×${hud.triple}</span>` : '');
}
function updateHud(R, now) {
  const c = R.client, hud = c.hud;
  const pos = hud.finished ? hud.place : hud.rank;
  if (R.hud.pos !== pos && pos) {
    const el = $('#hud-place');
    el.innerHTML = `${pos}<sup>${ordinal(pos)}</sup>`;
    el.style.setProperty('--c', PLACE_COLORS[pos - 1] || '#ffffff');
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    // gaining or losing a place, once the grid has sorted itself out
    if (R.hud.pos && !hud.finished && c.raceMs > 4000 && now - (R.hud.posAt || 0) > 900) { sound.fx(pos < R.hud.pos ? 'up' : 'down'); R.hud.posAt = now; }
    R.hud.pos = pos;
  }
  const lap = Math.min(R.laps, Math.max(1, c.me.lap));
  if (R.hud.lapN !== lap) {
    $('#lap-n').textContent = lap;
    const n = $('#lap-n'); n.classList.remove('lap-n-pop'); void n.offsetWidth; n.classList.add('lap-n-pop');
    const final = lap === R.laps && R.laps > 1;
    $('#hud-status').classList.toggle('final', final);
    if (R.hud.lapN && lap > R.hud.lapN && !hud.finished) {
      if (final) { setBanner('Final lap!', 'final', 1900, 'Give it everything'); sound.finalLap(R.trackId); R.hud.final = true; }
      else { setBanner(`Lap ${lap}`, 'lap', 1300, `of ${R.laps}`); sound.fx('lap'); }
    }
    R.hud.lapN = lap;
  }
  // a race that stands still (a solo race while paused, any race while it changes hosts) stops its clock too
  const ms = c.phase === 'race' && !S.frozen && !(R.paused && S.mode === 'solo') ? c.raceMs + (now - c.lastSnapAt) : c.raceMs;
  // the clock shows hundredths: 15 changes a second look just as fast, and spare the page a new layout every frame
  const done = R.finishMs != null || c.phase !== 'race';
  if (done !== R.hud.clockDone || now - (R.hud.clockAt || 0) >= 66) {
    const text = fmtTime(R.finishMs ?? (c.phase === 'countdown' ? 0 : ms));
    if (text !== R.hud.clock) $('#hud-time').textContent = R.hud.clock = text;
    R.hud.clockAt = now; R.hud.clockDone = done;
  }
  $('#hud-shield').classList.toggle('on', !!hud.shield);
  if (hud.rolling && !R.hud.rollStart) R.hud.rollStart = now;
  if (!hud.rolling) R.hud.rollStart = 0;
  const slot = itemHtml(hud, now, R.hud.rollStart);
  if (R.hud.slot !== slot) {
    R.hud.slot = slot;
    if (hud.rolling) sound.fx('rollTick');
    for (const el of [$('#item-icon'), $('#t-item-icon')]) { el.innerHTML = slot; el.classList.toggle('rolling', !!hud.rolling); }
    const box = $('#item-box');
    if (!hud.rolling && hud.item && R.hud.had !== hud.item) {
      sound.fx('rollStop');
      // the pick lands: the box thumps and flashes
      box.classList.remove('landed'); void box.offsetWidth; box.classList.add('landed');
    }
    // item used up: the slot empties with a little puff
    if (!hud.item && !hud.rolling && R.hud.had) { box.classList.remove('used'); void box.offsetWidth; box.classList.add('used'); }
    R.hud.had = hud.rolling ? null : hud.item;
  }

  $('#start-hint').classList.toggle('hidden', c.phase !== 'countdown' || !!S.tutorial);
  if (c.phase === 'countdown') {
    const n = Math.ceil(c.countdown);
    if (n !== R.lastCount && n <= 3 && n > 0) { R.lastCount = n; setBanner(String(n), `count n${n}`, 950); sound.play('count', 3 - n); if (n === 1) sound.fx('riser'); }
  } else if (c.phase === 'race' && R.lastCount) {
    R.lastCount = 0; setBanner('Go!', 'count go', 850);
  }
  if (c.phase === 'race' && !R.grooving) { R.grooving = true; sound.go(R.trackId); }
  if (R.bannerUntil && now > R.bannerUntil) setBanner('');
  if (!R.bannerUntil) {
    const wrong = c.phase === 'race' && !hud.finished && c.me.wrongWay;
    if (wrong !== !!R.wrong) { R.wrong = wrong; setBanner(wrong ? 'Wrong way' : '', 'warn'); if (wrong) sound.fx('wrong'); }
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
  const sc = Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY)) / 1.22;
  const path = new Path2D();
  track.pts.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  path.closePath();
  const zones = zoneRanges(track).map((z) => {
    const p = new Path2D(), n = track.pts.length;
    for (let i = Math.floor(z.a * n); i <= Math.ceil(z.b * n); i++) { const [x, y] = track.pts[i % n]; i === Math.floor(z.a * n) ? p.moveTo(x, y) : p.lineTo(x, y); }
    return { kind: z.kind, p };
  });
  const routes = track.routes.map((r) => { const p = new Path2D(); r.pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); return { kind: r.kind, p }; });
  mini = { routes, ctx, w, h, sc, ox: (b.minX + b.maxX) / 2, oy: (b.minY + b.maxY) / 2, path, zones, width: track.def.width };
  // the course itself never changes, so draw it once and stamp it every frame
  mini.base = document.createElement('canvas');
  mini.base.width = c.width; mini.base.height = c.height;
  const g = mini.base.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawMiniCourse(g);
}
function drawMiniCourse(ctx) {
  const { w, h, sc, ox, oy, path, zones, routes } = mini;
  ctx.translate(w / 2, h / 2); ctx.scale(sc, sc); ctx.translate(-ox, -oy);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const road = mini.width * 0.7;
  ctx.strokeStyle = '#4a2d5c'; ctx.lineWidth = road + 7 / sc; ctx.stroke(path);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = road; ctx.stroke(path);
  for (const z of zones) {
    if (z.kind === 'water') { ctx.strokeStyle = '#58bdf7'; ctx.lineWidth = road * 0.9; ctx.stroke(z.p); }
    else { ctx.strokeStyle = '#9a7cff'; ctx.lineWidth = road * 0.4; ctx.setLineDash([road * 0.45, road * 0.45]); ctx.stroke(z.p); ctx.setLineDash([]); }
  }
  // on top of the road: at this size most routes hug it, and would vanish under its outline
  for (const r of routes) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4.6 / sc; ctx.stroke(r.p);
    ctx.strokeStyle = r.kind === 'short' ? '#f0323c' : '#1f6fe5'; ctx.lineWidth = 2.6 / sc; ctx.stroke(r.p);
  }
}
function drawMinimap(karts) {
  if (!mini?.w || !mini.h) return;
  const { ctx, w, h, sc, ox, oy } = mini;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(mini.base, 0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2); ctx.scale(sc, sc); ctx.translate(-ox, -oy);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const k of [...karts].sort((a, b) => a.isMe - b.isMe)) {
    ctx.globalAlpha = k.ghost ? 0.5 : 1;
    const air = k.mode === 'air' || k.z > 4, r = (k.isMe ? 7.5 : 5) / sc, lift = air ? 5 / sc : 0;
    const ch = byId(CHARACTERS, k.character);
    if (air) { ctx.fillStyle = 'rgba(74,45,92,.25)'; ctx.beginPath(); ctx.ellipse(k.x, k.y, r, r * 0.6, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = k.isMe ? '#ff8fc7' : (ch.face || ch.accent || '#b9a2ff');
    ctx.strokeStyle = '#4a2d5c'; ctx.lineWidth = 2.6 / sc;
    ctx.beginPath(); ctx.arc(k.x, k.y - lift, r, 0, 7); ctx.fill(); ctx.stroke();
    if (k.isMe) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(k.x - r * 0.25, k.y - lift - r * 0.3, r * 0.28, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}

const crown = '<svg class="crown" viewBox="0 0 38 28" stroke="#4a2d5c" stroke-width="2.6" stroke-linejoin="round"><path d="M4 24 2 8l9 7 8-12 8 12 9-7-2 16z" fill="#ffe36e"/><circle cx="19" cy="17" r="2.4" fill="#ff8fc7" stroke-width="1.6"/></svg>';
let resTabTimer;
function renderResultsList(tab) {
  const Rs = S.results;
  if (!Rs) return;
  const cup = tab === 'cup' && Rs.gp;
  $$('#res-tabs .rt').forEach((b) => { const on = b.dataset.tab === (cup ? 'cup' : 'race'); b.classList.toggle('sel', on); b.setAttribute('aria-selected', on); });
  const gained = new Map((Rs.gp?.table || []).map((r) => [r.id, r.gained]));
  const ol = $('#results-list');
  ol.classList.toggle('cup', !!cup);
  ol.innerHTML = cup
    ? Rs.gp.table.map((r, i) => {
      const move = r.prev ? r.prev - r.rank : 0;
      return `<li class="${r.id === S.myId ? 'me' : ''}" style="animation-delay:${i * 60}ms">` +
        `<span class="pl">${r.rank}${ordinal(r.rank)}</span><img alt="" src="${portrait(r.character)}"><span class="nm">${esc(r.name)}</span>` +
        (move ? `<span class="mv ${move > 0 ? 'up' : 'down'}" title="${move > 0 ? 'Up' : 'Down'} ${Math.abs(move)}">${move > 0 ? '▲' : '▼'}${Math.abs(move)}</span>` : '') +
        `<span class="gain">+${r.gained}</span><span class="pts">${r.points}<small>pts</small></span></li>`;
    }).join('')
    : Rs.standings.map((s, i) => `<li class="${s.id === S.myId ? 'me' : ''}" style="animation-delay:${i * 70}ms">` +
      `<span class="pl">${s.place}${ordinal(s.place)}</span><img alt="" src="${portrait(s.character)}"><span class="nm">${esc(s.name)}</span>` +
      `<span class="tm">${s.time == null ? 'DNF' : fmtTime(s.time)}</span>${Rs.gp ? `<span class="gain">+${gained.get(s.id) || 0}</span>` : ''}</li>`).join('');
}
$$('#res-tabs .rt').forEach((b) => (b.onclick = () => { clearTimeout(resTabTimer); sfx.move(); renderResultsList(b.dataset.tab); }));

/** The end of a time trial: keep the time if it is a record, and show it lap by lap against the one it had to beat. */
function showTrialResults({ time, laps }, me) {
  const R = S.race, { trackId, cc } = R;
  const { before, record, bestLap, stored } = trials.finish(trackId, cc, { time, laps }, R.trial.recorder.pack(), me);
  if (!stored) toast('This browser is out of storage or blocks it. Your record lasts until you close the game.', 6000);
  S.results = { standings: [me], gp: null };
  $('#results-title').textContent = record ? 'New record!' : bestLap ? 'Best lap!' : 'Time trial';
  $('#results-sub').textContent = `${byId(TRACKS, trackId).name} · ${classById(cc).name}` + (!before ? '' : time === before.time ? ' · level' : ` · ${(Math.abs(time - before.time) / 1000).toFixed(2)} ${record ? 'faster' : 'slower'}`);
  $('#podium').innerHTML = `<div class="trial-time"><img alt="" src="${kartShot(me.character, me.kart, me.skin)}"><b>${fmtTime(time)}</b><small>${before ? `${record ? 'Old best' : 'Best'} ${fmtTime(before.time)}` : 'First time on this course'}</small></div>`;
  $('#res-tabs').style.display = 'none';
  const ol = $('#results-list'), quick = Math.min(...laps);
  ol.classList.remove('cup');
  ol.innerHTML = laps.map((lap, i) => {
    const gap = before ? lap - before.laps[i] : 0;
    return `<li class="${lap === quick ? 'me' : ''}" style="animation-delay:${i * 70}ms"><span class="pl">${i + 1}</span><span class="nm">Lap ${i + 1}${bestLap && lap === quick ? ' · best ever' : ''}</span><span class="tm">${fmtTime(lap)}</span>${before ? `<span class="gain ${gap > 0 ? 'slow' : ''}">${gapText(gap)}</span>` : ''}</li>`;
  }).join('');
  openResults();
  setTimeout(() => {
    if (!record && !bestLap) return;
    confetti.burst(150, 0.3, 0.45); confetti.burst(150, 0.7, 0.45); sound.fx('win'); sound.fx('cheer');
  }, 350);
}
/** Bring up the results panel once it is filled in. */
function openResults() {
  $('#pause').classList.add('hidden');
  hideSheets();
  $('#results').classList.remove('hidden');
  updateResultsButtons();
  sound.driveStop();
  sound.music('results');
  setBanner('');
  focusFirst();
}

function showResults(standings, gp = null) {
  if (!S.race) return;
  if (S.tutorial) return endTutorial(); // drove all the way to the finish
  S.results = { standings, gp };
  const mine = standings.find((s) => s.id === S.myId);
  const champ = gp?.done ? gp.table[0] : null, myRow = gp?.table.find((r) => r.id === S.myId);
  $('#results-title').textContent = champ
    ? (champ.id === S.myId ? 'Cup champion!' : myRow && myRow.rank <= 3 ? 'Cup podium!' : 'Cup complete')
    : !mine ? 'Results' : mine.place === 1 ? 'You won!' : mine.place <= 3 ? 'Nice race!' : 'Good effort!';
  $('#results-sub').textContent = !gp ? ''
    : gp.done ? `${champ.name} wins the Grand Prix with ${champ.points} points`
      : `Grand Prix · race ${gp.round + 1} of ${gp.rounds}${myRow ? ` · you're ${myRow.rank}${ordinal(myRow.rank)} on ${myRow.points} pts` : ''}`;
  // the podium shows this race, or the cup's top three once the cup is over
  const pod = champ ? gp.table.slice(0, 3).map((r) => ({ ...r, place: r.rank })) : standings.filter((s) => s.place <= 3);
  $('#podium').innerHTML = pod.map((s) =>
    `<div class="pod p${s.place}${s.id === S.myId ? ' me' : ''}">${s.place === 1 ? crown : ''}<img alt="" src="${portrait(s.character)}"><span class="pname">${esc(s.name)}</span><div class="block${champ ? ' pts' : ''}">${champ ? `${s.points}<small>pts</small>` : s.place}</div></div>`).join('');
  $('#res-tabs').style.display = gp ? '' : 'none';
  clearTimeout(resTabTimer);
  renderResultsList(gp?.done ? 'cup' : 'race');
  // mid-cup: show this race first, then slide over to the cup table
  if (gp && !gp.done) resTabTimer = setTimeout(() => { if (S.results?.gp === gp) renderResultsList('cup'); }, 2600);
  openResults();
  // the winner gets confetti; everyone else gets a light shower
  setTimeout(() => {
    if (mine?.place === 1) { confetti.burst(150, 0.3, 0.45); confetti.burst(150, 0.7, 0.45); confetti.rain(70, 4); sound.fx('win'); sound.fx('cheer'); }
    else { confetti.rain(36, 3); if (mine && mine.place > 3) sound.fx('lose'); }
  }, 350);
}
function updateResultsButtons() {
  const isHost = S.lobby?.hostId === S.myId;
  const gp = S.results?.gp;
  $('#results-host').style.display = isHost ? '' : 'none';
  $('#results-wait').style.display = isHost ? 'none' : '';
  $('#results-wait').textContent = gp && !gp.done ? 'Waiting for the host to start the next race…' : 'Waiting for the host…';
  setLabel($('#btn-again'), S.trial ? 'Try again' : !gp ? 'Race again' : gp.done ? 'New Grand Prix' : `Next race (${gp.round + 2}/${gp.rounds})`);
  setLabel($('#btn-results-lobby'), S.mode === 'solo' ? (gp && !gp.done ? 'End cup' : gp ? 'Change courses' : 'Change course') : 'Back to lobby');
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
  if (!on && S.mode === 'solo') R.client.lastSnapAt = performance.now(); // the clock picks up where it stopped
  hideSheets();
  $('#pause').classList.toggle('hidden', !on);
  if (S.mode === 'solo' && S.conn?.room) S.conn.room.paused = on;
  $('#pause-note').textContent = S.mode === 'solo' ? '' : S.mode === 'host'
    ? 'Online races keep going while you’re paused. If you quit, the next player hosts.'
    : 'Online races keep going while you’re paused.';
  sound.pause(on || S.frozen);
  if (on) focusFirst();
}
$('#btn-pause').onclick = () => setPaused(true);
$('#btn-resume').onclick = () => setPaused(false);
$('#btn-restart').onclick = () => { sfx.ok(); setPaused(false); S.conn?.send({ t: 'restart' }); };
$('#btn-quit').onclick = () => { sfx.back(); leave(); };
// ---------------------------------------------------------------- settings (main menu, or pause > Settings)
const SETTINGS_KEY = 'darwincars.settings';
const TILT_LEVELS = [['Low', 40], ['Medium', 30], ['High', 22]]; // name, degrees of tilt for full lock
const settings = { music: 10, sfx: 10, vibrate: true, tilt: 1, assist: true, ghost: true }; // volumes in tenths
try {
  Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'));
  if (localStorage.getItem('darwincars.music') === 'off' && !localStorage.getItem(SETTINGS_KEY)) settings.music = 0; // the old on/off switch
} catch {}
const clampInt = (v, lo, hi, d) => (Number.isInteger(v) ? Math.max(lo, Math.min(hi, v)) : d);
settings.music = clampInt(settings.music, 0, 10, 10); settings.sfx = clampInt(settings.sfx, 0, 10, 10);
settings.tilt = clampInt(settings.tilt, 0, TILT_LEVELS.length - 1, 1); settings.vibrate = settings.vibrate !== false; settings.assist = settings.assist !== false; settings.ghost = settings.ghost !== false;
const tiltLock = () => TILT_LEVELS[settings.tilt][1];
if (navigator.vibrate) document.body.classList.add('can-buzz');
function applySettings(store = true) {
  sound.setVolumes(settings.music / 10, settings.sfx / 10);
  vibrateOn = settings.vibrate;
  const pct = (v) => (v ? v * 10 + '%' : 'Off');
  $('#music-vol').textContent = pct(settings.music);
  $('#sfx-vol').textContent = pct(settings.sfx);
  $('#music-minus').disabled = settings.music === 0; $('#music-plus').disabled = settings.music === 10;
  $('#sfx-minus').disabled = settings.sfx === 0; $('#sfx-plus').disabled = settings.sfx === 10;
  $('#tilt-sens').textContent = TILT_LEVELS[settings.tilt][0];
  $('#tilt-minus').disabled = settings.tilt === 0; $('#tilt-plus').disabled = settings.tilt === TILT_LEVELS.length - 1;
  setLabel($('#btn-vibrate'), `Vibration: ${settings.vibrate ? 'On' : 'Off'}`);
  // steering assist only exists in the slower classes
  const cls = S.race && classById(S.race.cc);
  setLabel($('#btn-assist'), cls && !cls.assist ? `No steering assist at ${cls.name}` : `Steering assist: ${settings.assist ? 'On' : 'Off'}`);
  $('#btn-assist').disabled = !!cls && !cls.assist;
  if (cls) S.race.client.assist = settings.assist && !AUTOPILOT ? cls.assist : 0;
  if (store) try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {}
}
function showSettings(on) {
  if (on) applySettings(false); // the assist button depends on the class being raced, if any
  $('#settings').classList.toggle('hidden', !on);
  $('#pause').classList.toggle('hidden', on || !S.race?.paused);
  focusFirst();
  if (!on) setFocus(S.race ? $('#btn-settings') : $('#btn-menu-settings'), true);
}
{
  const step = (key, d, max) => () => {
    const v = Math.max(0, Math.min(max, settings[key] + d));
    if (v === settings[key]) return;
    settings[key] = v; applySettings();
    if (key === 'sfx') sfx.move(); else sfx.ok(); // the sounds stepper previews its own level
    const b = $({ music: '#music-vol', sfx: '#sfx-vol', tilt: '#tilt-sens' }[key]);
    b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
  };
  $('#music-minus').onclick = step('music', -1, 10); $('#music-plus').onclick = step('music', 1, 10);
  $('#sfx-minus').onclick = step('sfx', -1, 10); $('#sfx-plus').onclick = step('sfx', 1, 10);
  $('#tilt-minus').onclick = step('tilt', -1, TILT_LEVELS.length - 1); $('#tilt-plus').onclick = step('tilt', 1, TILT_LEVELS.length - 1);
  $('#btn-vibrate').onclick = () => { settings.vibrate = !settings.vibrate; applySettings(); sfx.ok(); buzz(false); };
  $('#btn-assist').onclick = () => { settings.assist = !settings.assist; applySettings(); sfx.ok(); };
  $('#btn-settings').onclick = $('#btn-menu-settings').onclick = () => { sfx.ok(); showSettings(true); };
  $('#btn-settings-done').onclick = () => { sfx.back(); showSettings(false); };
  applySettings(false);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (S.race && !S.race.paused) setPaused(true); return; }
  sound.wake();
  if (S.handedOver && !S.frozen && S.conn) toast(hostLine(), 4000); // the room moved on while I was away
  S.handedOver = false;
});

// ---------------------------------------------------------------- touch controls
// Three ways to steer on a phone, picked in the tutorial or Settings:
//   wheel:  a steering wheel at the bottom left; put your thumb anywhere on the left half and turn it
//           (about 100 degrees each way is full lock).
//   slide:  drag left/right from wherever you touch (the original control).
//   tilt:   turn the phone like a steering wheel (22-40 degrees each way is full lock, set in Settings). Measured against
//           gravity, so it works however far the phone is tipped back. iPhones ask permission on a tap.
// All soften the middle of the range so small movements make small turns.
const STEER_KEY = 'darwincars.steer';
const STEER_MODES = ['wheel', 'slide', ...(typeof DeviceOrientationEvent !== 'undefined' ? ['tilt'] : [])];
const STEER_NAMES = { wheel: 'Wheel', slide: 'Slide', tilt: 'Tilt' };
let steerMode = 'wheel';
try { const m = localStorage.getItem(STEER_KEY); if (STEER_MODES.includes(m)) steerMode = m; } catch {}
const softSteer = (x) => Math.sign(x) * Math.pow(Math.min(1, Math.abs(x)), 1.4);
const tilt = { on: false, asked: false, steer: 0 };
function applySteerMode() {
  document.body.classList.toggle('steer-wheel', steerMode === 'wheel');
  document.body.classList.toggle('steer-tilt', steerMode === 'tilt');
  $('#steer-hint').textContent = steerMode === 'wheel' ? 'Turn the wheel' : steerMode === 'slide' ? 'Drag to steer'
    : tilt.on ? 'Tilt to steer' : 'Tap here to turn on tilt';
  setLabel($('#btn-steer'), `Steering: ${STEER_NAMES[steerMode]}`);
  touch.steer = 0; tilt.steer = 0;
  S.coach?.setSteerMode(steerMode);
  if (steerMode === 'tilt') enableTilt(false);
}
// call from a tap: iOS only asks for motion access then
function setSteerMode(mode) {
  steerMode = mode;
  try { localStorage.setItem(STEER_KEY, steerMode); } catch {}
  applySteerMode();
  if (steerMode === 'tilt') enableTilt(true);
}
// iOS 13+ only grants sensor access from a tap; elsewhere listening is enough.
function enableTilt(fromTap) {
  if (tilt.on) return;
  const listen = () => { window.addEventListener('deviceorientation', onTilt); };
  const ask = DeviceOrientationEvent.requestPermission;
  if (typeof ask !== 'function') { listen(); return; }
  if (!fromTap || tilt.asked) return;
  tilt.asked = true;
  ask.call(DeviceOrientationEvent).then((r) => {
    if (r !== 'denied') { listen(); return; } // 'granted', or a browser that answers 'prompt' and asks on its own
    tilt.asked = false; // picking tilt again asks again, rather than leaving you with no steering
    toast('Tilt needs motion access. Using the wheel.'); setSteerMode('wheel');
  }).catch(() => { tilt.asked = false; });
}
function onTilt(e) {
  if (e.beta == null || e.gamma == null) return;
  if (!tilt.on) { tilt.on = true; if (steerMode === 'tilt') $('#steer-hint').textContent = 'Tilt to steer'; }
  if (steerMode !== 'tilt') return;
  // "up" in the phone's own frame, from the W3C angles, then turned into screen axes
  const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
  const ux = -Math.sin(g) * Math.cos(b), uy = Math.sin(b);
  const th = ((screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI) / 180;
  const sx = ux * Math.cos(th) - uy * Math.sin(th);
  const deg = Math.asin(Math.max(-1, Math.min(1, -sx))) * 180 / Math.PI; // + when the right side dips
  const DEAD = 2, LOCK = tiltLock();
  const x = Math.abs(deg) < DEAD ? 0 : (deg - Math.sign(deg) * DEAD) / (LOCK - DEAD);
  tilt.steer += (softSteer(Math.max(-1, Math.min(1, x))) - tilt.steer) * 0.5; // light smoothing of sensor jitter
  touch.steer = tilt.steer;
}
{
  const zone = $('#steer-zone'), knob = $('#steer-knob'), wheel = $('#wheel');
  let id = null, ox = 0, rot = 0, lastA = 0;
  const RANGE = 70, LOCK = 100; // px for slide; degrees for the wheel
  const center = () => { const r = wheel.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const ang = (e) => { const [cx, cy] = center(); return Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI; };
  const setWheel = (deg) => { wheel.style.transform = `rotate(${deg}deg)`; };
  zone.addEventListener('pointerdown', (e) => {
    e.preventDefault(); sound.unlock();
    if (id !== null) return;
    id = e.pointerId; ox = e.clientX;
    zone.setPointerCapture(id);
    if (steerMode === 'tilt') { enableTilt(true); if (tilt.on) $('#steer-hint').style.display = 'none'; return; }
    $('#steer-hint').style.display = 'none';
    if (steerMode === 'wheel') { lastA = ang(e); rot = 0; wheel.classList.add('on'); return; }
    const r = zone.getBoundingClientRect();
    knob.style.left = (e.clientX - r.left) + 'px'; knob.style.top = (e.clientY - r.top) + 'px';
    knob.classList.add('on');
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id || steerMode === 'tilt') return;
    if (steerMode === 'wheel') {
      const [cx, cy] = center();
      if (Math.hypot(e.clientX - cx, e.clientY - cy) < 18) return; // too close to the hub to read an angle
      const a = ang(e);
      const d = ((a - lastA + 540) % 360) - 180; // unwrap
      lastA = a;
      rot = Math.max(-LOCK, Math.min(LOCK, rot + d));
      setWheel(rot);
      touch.steer = softSteer(rot / LOCK);
      return;
    }
    let dx = e.clientX - ox;
    // the anchor follows a finger that goes past the range, so reversing is instant
    if (Math.abs(dx) > RANGE) { ox = e.clientX - Math.sign(dx) * RANGE; dx = Math.sign(dx) * RANGE; }
    touch.steer = softSteer(dx / RANGE);
    const r = zone.getBoundingClientRect();
    knob.style.left = (ox - r.left + dx) + 'px';
  });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null; rot = 0;
    if (steerMode !== 'tilt') touch.steer = 0;
    knob.classList.remove('on'); wheel.classList.remove('on'); setWheel(0);
  };
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', end);
  $('#btn-steer').onclick = () => { sfx.ok(); setSteerMode(STEER_MODES[(STEER_MODES.indexOf(steerMode) + 1) % STEER_MODES.length]); };
  applySteerMode();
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
    if (S.coach && (e.key === 'Escape' || e.key === 'Enter')) { e.preventDefault(); if (!e.repeat) { if (e.key === 'Escape') endTutorial(); else S.coach.next(); } return; }
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { e.preventDefault(); setPaused(true); return; }
    const k = KEYMAP[e.code];
    if (k) { keys[k] = true; e.preventDefault(); }
    return;
  }
  if (DIRS[e.key]) { e.preventDefault(); if (!kbNav) { kbNav = true; focused?.classList.add('focus'); if (!focused) focusFirst(); return; } moveFocus(...DIRS[e.key]); return; }
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (focused) activate(); return; }
  if (e.key === 'Escape' || e.key === 'Backspace') {
    e.preventDefault();
    if (S.race?.paused) { if (openSheet()) { sfx.back(); closeSheet(); return; } setPaused(false); return; }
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
  // stick: rescale past the deadzone and soften the middle, so small pushes make small turns
  const st = Math.abs(ax) > 0.15 ? Math.sign(ax) * Math.pow((Math.abs(ax) - 0.15) / 0.85, 1.5) : 0;
  const steer = st || (b(15) ? 1 : 0) - (b(14) ? 1 : 0);
  pad = { steer, gas: b(0), brake: b(1), drift: b(5) || b(7), item: b(4) || b(6) };
  const edge = (name, on) => { const fired = on && !padPrev[name]; padPrev[name] = on; return fired; };
  const up = edge('up', b(12) || ay < -0.6), down = edge('down', b(13) || ay > 0.6);
  const left = edge('left', b(14) || ax < -0.6), right = edge('right', b(15) || ax > 0.6);
  const a = edge('a', b(0)), back = edge('b', b(1)), start = edge('start', b(9));
  if (S.screen === 'title') { if (a || start) $('#btn-press').click(); return; }
  if (!inMenu()) { if (start) { if (S.coach) endTutorial(); else setPaused(true); } return; }
  if (up || down || left || right) {
    if (!kbNav) { kbNav = true; if (focused) focused.classList.add('focus'); else focusFirst(); }
    else moveFocus(right ? 1 : left ? -1 : 0, down ? 1 : up ? -1 : 0);
  }
  if (a) activate();
  if (back || start) {
    if (S.race?.paused) { if (back && openSheet()) { sfx.back(); closeSheet(); } else setPaused(false); }
    else if (S.screen !== 'race' && back) { sfx.back(); goBack(); }
  }
}

// ---------------------------------------------------------------- main loop
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const realDt = Math.max(0, (now - last) / 1000), dt = Math.min(0.05, realDt), raceDt = Math.min(0.25, realDt); // the race itself makes up for a hitch, as the host does
  last = now;
  const time = now / 1000;
  pollPads();
  if (attract && S.screen !== 'race') stepAttract(dt, time);
  if (S.screen === 'racer') turntable.frame(dt, time);
  const R = S.race;
  if (!R || S.screen !== 'race') return;
  let inp = {};
  const still = R.paused || S.frozen;
  if (!still) {
    inp = readInput(dt);
    R.client.update(raceDt, inp);
    R.steer = R.client.steerInput; // the wheels show the assist too
    S.coach?.update(dt, { input: inp, me: R.client.me, hud: R.client.hud, phase: R.client.phase });
    view.keepPace(realDt);
  }
  handleEvents(R);
  const karts = R.client.kartsForRender();
  if (R.trial?.ghost) {
    const g = R.trial.ghost, c = R.client;
    if (!R.paused && c.phase !== 'countdown') g.follow(raceDt, c.hud.finished ? null : c.raceClock());
    const pose = g.pose();
    if (pose) {
      const deck = pose.mode === 'air' ? 0 : R.track.deckAt(pose.x, pose.y);
      if (deck && pose.z > deck - 6) { pose.deck = deck; pose.route = 1; } // it took a shortcut or side route: its shadow falls on the deck
      karts.push(pose);
    }
  }
  const me = karts.find((k) => k.isMe);
  if (me) me.steerInput = R.steer;
  view.render(still ? 0 : raceDt, time, karts, me, R.client.hazardsForRender(), R.client.inactiveBoxes);
  if (me && !still) raceSound(R, dt, karts, me, inp);
  updateHud(R, now);
  if (me && !S.frozen) rushWarning(R, karts, me, now);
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
window.__cam = CAM;
window.__darwincars = S; // for automated tests
window.__ui = { setBanner, callout, showResults, confetti, sound };
const invite = normalizeCode(params.get('join'));
if (invite.length === 4) {
  show('join');
  $('#code-input').value = invite;
  renderCode();
  $('#join-ok').click();
} else if (!openSaveLink()) show('title');
requestAnimationFrame(frame);
setTimeout(() => sound.warm(), 400); // compute the sounds once the first picture is up
// keep a copy of the game on the device, so it opens (and solo races run) with no connection; see src/sw.js
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const install = () => navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('Offline play unavailable:', e));
  if (document.readyState === 'complete') install(); else window.addEventListener('load', install, { once: true });
}
