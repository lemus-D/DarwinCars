// All procedural art: characters, kart paint jobs, scenery, items.
import { CHARACTERS, SKINS, byId } from './data.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------- kart paint ----------
function paintSkin(ctx, skin, L, W) {
  // body occupies x in [-L/2, L/2], y in [-W/2, W/2]
  const x0 = -L / 2, y0 = -W / 2;
  ctx.fillStyle = skin.base;
  ctx.fillRect(x0, y0, L, W);
  ctx.fillStyle = skin.trim;
  switch (skin.pattern) {
    case 'stripes':
      ctx.fillRect(x0, -W * 0.18, L, W * 0.12);
      ctx.fillRect(x0, W * 0.06, L, W * 0.12);
      break;
    case 'polka':
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.arc(x0 + ((i * 37) % L), y0 + ((i * 23) % W), W * 0.13, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'gradient': {
      const g = ctx.createLinearGradient(x0, 0, x0 + L, 0);
      g.addColorStop(0, skin.trim); g.addColorStop(1, skin.base);
      ctx.fillStyle = g; ctx.fillRect(x0, y0, L, W);
      break;
    }
    case 'flames':
      ctx.fillStyle = '#ff8c00';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(L / 2, s * W * 0.05);
        for (let i = 0; i <= 4; i++) {
          ctx.lineTo(L / 2 - L * 0.18 - i * L * 0.1, s * W * (0.12 + (i % 2) * 0.22));
        }
        ctx.lineTo(x0 + L * 0.2, s * W * 0.5);
        ctx.lineTo(L / 2, s * W * 0.5);
        ctx.fill();
      }
      ctx.fillStyle = '#ffd000';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(L / 2, s * W * 0.25);
        ctx.lineTo(L * 0.05, s * W * 0.3);
        ctx.lineTo(L * 0.15, s * W * 0.42);
        ctx.lineTo(-L * 0.05, s * W * 0.5);
        ctx.lineTo(L / 2, s * W * 0.5);
        ctx.fill();
      }
      break;
    case 'checker': {
      const c = W / 4;
      ctx.fillStyle = skin.trim;
      for (let i = 0; i * c < L; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) ctx.fillRect(x0 + i * c, y0 + j * c, c, c);
      break;
    }
    case 'galaxy':
      for (let i = 0; i < 14; i++) {
        ctx.fillStyle = i % 3 ? '#ffffff' : skin.trim;
        ctx.fillRect(x0 + ((i * 29) % L), y0 + ((i * 17) % W), 1.6, 1.6);
      }
      ctx.fillStyle = 'rgba(143,107,255,0.35)';
      ctx.beginPath(); ctx.ellipse(0, 0, L * 0.35, W * 0.25, 0.4, 0, Math.PI * 2); ctx.fill();
      break;
    case 'shine': {
      const g = ctx.createLinearGradient(x0, y0, x0 + L, y0 + W);
      g.addColorStop(0, '#b8860b'); g.addColorStop(0.45, skin.base); g.addColorStop(0.55, skin.trim); g.addColorStop(1, '#b8860b');
      ctx.fillStyle = g; ctx.fillRect(x0, y0, L, W);
      break;
    }
    case 'camo':
      ctx.fillStyle = skin.trim;
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(x0 + ((i * 31) % L), y0 + ((i * 19) % W), 7, 4, i, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#8a7a4a';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(x0 + ((i * 41 + 9) % L), y0 + ((i * 13 + 5) % W), 5, 3, -i, 0, Math.PI * 2); ctx.fill(); }
      break;
    default: // solid with a racing number circle
      ctx.beginPath(); ctx.arc(-L * 0.05, 0, W * 0.22, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------- character head, seen from above (kart faces +x) ----------
function drawHeadTop(ctx, ch, r) {
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  // ears / top features
  switch (ch.ears) {
    case 'pointy':
      ctx.fillStyle = ch.face;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-r * 0.2, s * r * 0.5); ctx.lineTo(-r * 0.9, s * r * 1.25); ctx.lineTo(r * 0.3, s * r * 0.95); ctx.fill(); }
      break;
    case 'round':
      ctx.fillStyle = ch.earColor || ch.dark;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(-r * 0.3, s * r * 0.85, r * 0.42, 0, Math.PI * 2); ctx.fill(); }
      break;
    case 'antenna':
      ctx.strokeStyle = ch.dark; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-r * 0.2, 0); ctx.lineTo(-r * 1.4, 0); ctx.stroke();
      ctx.fillStyle = ch.accent; ctx.beginPath(); ctx.arc(-r * 1.45, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
      break;
    case 'spikes':
      ctx.fillStyle = ch.spikeColor;
      for (let i = 0; i < 3; i++) { const x = -r * (0.3 + i * 0.45); ctx.beginPath(); ctx.moveTo(x + r * 0.25, 0); ctx.lineTo(x - r * 0.1, -r * 0.28); ctx.lineTo(x - r * 0.1, r * 0.28); ctx.fill(); }
      break;
    case 'tufts':
      ctx.fillStyle = ch.dark;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, s * r * 0.6); ctx.lineTo(-r * 0.5, s * r * 1.2); ctx.lineTo(r * 0.4, s * r * 0.9); ctx.fill(); }
      break;
  }
  // head
  ctx.fillStyle = ch.face;
  ctx.beginPath();
  if (ch.square) rr(ctx, -r, -r, r * 2, r * 2, r * 0.35); else ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  if (ch.ears === 'frog') {
    for (const s of [-1, 1]) {
      ctx.fillStyle = ch.face; ctx.beginPath(); ctx.arc(r * 0.35, s * r * 0.55, r * 0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(r * 0.45, s * r * 0.55, r * 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(r * 0.55, s * r * 0.55, r * 0.15, 0, Math.PI * 2); ctx.fill();
    }
    return;
  }
  if (ch.whiteFace) { ctx.fillStyle = ch.accent; ctx.beginPath(); ctx.arc(r * 0.35, 0, r * 0.62, -1.3, 1.3); ctx.fill(); }
  // eyes peek over the front
  for (const s of [-1, 1]) {
    if (ch.patches) { ctx.fillStyle = ch.dark; ctx.beginPath(); ctx.ellipse(r * 0.6, s * r * 0.38, r * 0.25, r * 0.2, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = ch.bigEyes ? '#fff8d0' : '#fff';
    ctx.beginPath(); ctx.arc(r * 0.68, s * r * 0.36, r * (ch.bigEyes ? 0.24 : 0.17), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(r * 0.76, s * r * 0.36, r * 0.1, 0, Math.PI * 2); ctx.fill();
  }
  if (ch.beak) { ctx.fillStyle = '#ffa31a'; ctx.beginPath(); ctx.moveTo(r * 1.25, 0); ctx.lineTo(r * 0.85, -r * 0.18); ctx.lineTo(r * 0.85, r * 0.18); ctx.fill(); }
  if (ch.muzzle || ch.snout) { ctx.fillStyle = ch.accent; ctx.beginPath(); ctx.ellipse(r * 0.95, 0, r * 0.3, r * 0.35, 0, 0, Math.PI * 2); ctx.fill(); }
  if (ch.square) { ctx.fillStyle = ch.accent; ctx.fillRect(r * 0.55, -r * 0.6, r * 0.25, r * 1.2); }
}

// ---------- full kart in world space ----------
// k: { x, y, angle, character, skin, spin, drifting, driftDir, boost, name, isMe, bob }
export function drawKart(ctx, k, time) {
  const ch = byId(CHARACTERS, k.character);
  const skin = byId(SKINS, k.skin);
  const L = 46, W = 30;
  ctx.save();
  ctx.translate(k.x, k.y);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(3, 4, L * 0.6, W * 0.62, k.angle, 0, Math.PI * 2); ctx.fill();

  let a = k.angle;
  if (k.spin > 0) a += k.spin * 14;
  if (k.drifting) a += k.driftDir * 0.28;
  ctx.rotate(a);
  const bob = Math.sin(time * 18 + (k.x + k.y) * 0.01) * (Math.abs(k.speed || 0) > 20 ? 0.6 : 0.15);
  ctx.translate(0, bob);

  // boost flames
  if (k.boost > 0) {
    for (const s of [-1, 1]) {
      const fl = 14 + Math.random() * 12;
      const g = ctx.createLinearGradient(-L / 2, 0, -L / 2 - fl, 0);
      g.addColorStop(0, '#fff7a8'); g.addColorStop(0.4, '#ffae00'); g.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-L / 2 + 2, s * 6 - 4); ctx.lineTo(-L / 2 - fl, s * 6); ctx.lineTo(-L / 2 + 2, s * 6 + 4); ctx.fill();
    }
  }
  // drift sparks
  if (k.drifting && k.driftCharge > 0.25) {
    const col = k.driftCharge > 1.3 ? '#ff7b1c' : k.driftCharge > 0.7 ? '#3fb8ff' : '#ffffff';
    ctx.fillStyle = col;
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? -1 : 1;
      ctx.fillRect(-L / 2 - Math.random() * 14, s * (W / 2 + 2) + (Math.random() - 0.5) * 6, 3, 3);
    }
  }
  // wheels
  ctx.fillStyle = '#1c1c1c';
  for (const [wx, wy] of [[L * 0.3, W / 2], [L * 0.3, -W / 2], [-L * 0.3, W / 2 + 1], [-L * 0.3, -W / 2 - 1]]) {
    ctx.save(); ctx.translate(wx, wy); rr(ctx, -6.5, -4.5, 13, 9, 3); ctx.fill(); ctx.restore();
  }
  // body
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(L / 2, -W * 0.28);
  ctx.quadraticCurveTo(L / 2 + 4, 0, L / 2, W * 0.28);
  ctx.lineTo(L * 0.1, W / 2);
  ctx.lineTo(-L / 2, W / 2 - 2);
  ctx.lineTo(-L / 2, -W / 2 + 2);
  ctx.lineTo(L * 0.1, -W / 2);
  ctx.closePath();
  ctx.save(); ctx.clip(); paintSkin(ctx, skin, L, W); ctx.restore();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.stroke();
  ctx.restore();
  // bumper + seat + steering wheel
  ctx.fillStyle = '#333'; rr(ctx, L / 2 - 2, -W * 0.3, 5, W * 0.6, 2); ctx.fill();
  ctx.fillStyle = '#2a2a2a'; rr(ctx, -L * 0.36, -9, 14, 18, 4); ctx.fill();
  ctx.strokeStyle = '#222'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(L * 0.12, 0, 5, -1.2, 1.2); ctx.stroke();
  // driver
  ctx.save(); ctx.translate(-L * 0.12, 0); drawHeadTop(ctx, ch, 10); ctx.restore();
  ctx.restore();

  // name tag
  if (k.name && !k.isMe) {
    ctx.save();
    ctx.translate(k.x, k.y);
    ctx.rotate(k.camAngle || 0);
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.strokeText(k.name, 0, -34);
    ctx.fillStyle = '#fff'; ctx.fillText(k.name, 0, -34);
    ctx.restore();
  }
}

// ---------- front-facing portrait for menus ----------
export function drawPortrait(ctx, ch, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineWidth = Math.max(1.5, r * 0.05);
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  const fill = (c) => { ctx.fillStyle = c; ctx.fill(); ctx.stroke(); };
  // ears behind head
  switch (ch.ears) {
    case 'pointy':
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(s * r * 0.25, -r * 0.8); ctx.lineTo(s * r * 0.95, -r * 1.35); ctx.lineTo(s * r * 0.95, -r * 0.3); ctx.closePath(); fill(ch.face);
        ctx.beginPath(); ctx.moveTo(s * r * 0.45, -r * 0.75); ctx.lineTo(s * r * 0.85, -r * 1.1); ctx.lineTo(s * r * 0.85, -r * 0.5); ctx.closePath(); ctx.fillStyle = ch.earInner; ctx.fill();
      }
      break;
    case 'round':
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * r * 0.72, -r * 0.72, r * 0.36, 0, Math.PI * 2); fill(ch.earColor); }
      break;
    case 'antenna':
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, -r * 1.5); ctx.strokeStyle = ch.dark; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -r * 1.55, r * 0.17, 0, Math.PI * 2); ctx.fillStyle = ch.accent; ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      break;
    case 'spikes':
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * r * 0.4 - r * 0.18, -r * 0.85); ctx.lineTo(i * r * 0.4, -r * 1.3 + Math.abs(i) * r * 0.12); ctx.lineTo(i * r * 0.4 + r * 0.18, -r * 0.85); ctx.closePath(); fill(ch.spikeColor); }
      break;
    case 'tufts':
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * r * 0.4, -r * 0.85); ctx.lineTo(s * r * 0.95, -r * 1.25); ctx.lineTo(s * r * 0.85, -r * 0.45); ctx.closePath(); fill(ch.dark); }
      break;
    case 'frog':
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.arc(s * r * 0.5, -r * 0.75, r * 0.38, 0, Math.PI * 2); fill(ch.face);
      }
      break;
  }
  // head
  ctx.beginPath();
  if (ch.square) rr(ctx, -r, -r * 0.95, r * 2, r * 1.9, r * 0.3); else ctx.ellipse(0, 0, r, r * 0.93, 0, 0, Math.PI * 2);
  fill(ch.face);
  if (ch.whiteFace) { ctx.fillStyle = ch.accent; ctx.beginPath(); ctx.ellipse(0, r * 0.15, r * 0.7, r * 0.68, 0, 0, Math.PI * 2); ctx.fill(); }
  if (ch.muzzle) { ctx.fillStyle = ch.accent; ctx.beginPath(); ctx.ellipse(0, r * 0.45, r * 0.55, r * 0.4, 0, 0, Math.PI * 2); ctx.fill(); }
  if (ch.snout) { ctx.fillStyle = ch.accent; ctx.beginPath(); ctx.ellipse(0, r * 0.5, r * 0.6, r * 0.33, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = ch.dark; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * r * 0.18, r * 0.45, r * 0.05, 0, 7); ctx.fill(); } }
  if (ch.bigEyes) { ctx.fillStyle = ch.accent; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * r * 0.4, -r * 0.08, r * 0.38, 0, Math.PI * 2); ctx.fill(); } }
  // eyes
  const eyeY = ch.ears === 'frog' ? -r * 0.75 : -r * 0.1;
  const eyeX = ch.ears === 'frog' ? r * 0.5 : r * 0.38;
  for (const s of [-1, 1]) {
    if (ch.patches) { ctx.fillStyle = ch.dark; ctx.beginPath(); ctx.ellipse(s * r * 0.38, eyeY + r * 0.03, r * 0.24, r * 0.3, s * -0.5, 0, Math.PI * 2); ctx.fill(); }
    if (ch.square) { ctx.fillStyle = ch.accent; rr(ctx, s * eyeX - r * 0.2, eyeY - r * 0.12, r * 0.4, r * 0.26, r * 0.08); ctx.fill(); continue; }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * eyeX, eyeY, r * (ch.bigEyes ? 0.24 : 0.18), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(s * eyeX + s * r * 0.02, eyeY + r * 0.03, r * (ch.bigEyes ? 0.13 : 0.1), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * eyeX + r * 0.04, eyeY - r * 0.03, r * 0.035, 0, Math.PI * 2); ctx.fill();
  }
  // nose / beak / mouth
  ctx.strokeStyle = ch.dark; ctx.lineWidth = Math.max(1.5, r * 0.06); ctx.lineCap = 'round';
  if (ch.beak) {
    ctx.fillStyle = '#ffa31a'; ctx.beginPath(); ctx.moveTo(-r * 0.16, r * 0.2); ctx.lineTo(r * 0.16, r * 0.2); ctx.lineTo(0, r * 0.45); ctx.closePath(); ctx.fill();
  } else if (ch.square) {
    ctx.beginPath(); ctx.moveTo(-r * 0.35, r * 0.45); ctx.lineTo(r * 0.35, r * 0.45); ctx.stroke();
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * r * 0.14, r * 0.38); ctx.lineTo(i * r * 0.14, r * 0.52); ctx.stroke(); }
  } else {
    if (!ch.snout && ch.ears !== 'frog') { ctx.fillStyle = ch.dark; ctx.beginPath(); ctx.ellipse(0, r * 0.25, r * 0.1, r * 0.07, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.beginPath();
    const w = ch.bigSmile ? 0.55 : 0.22;
    ctx.arc(0, r * (ch.bigSmile ? 0.05 : 0.3), r * w, 0.25 * Math.PI, 0.75 * Math.PI);
    ctx.stroke();
  }
  if (ch.whiskers) {
    ctx.lineWidth = Math.max(1, r * 0.03);
    for (const s of [-1, 1]) for (const dy of [-0.05, 0.08]) { ctx.beginPath(); ctx.moveTo(s * r * 0.35, r * (0.3 + dy)); ctx.lineTo(s * r * 0.95, r * (0.22 + dy * 2)); ctx.stroke(); }
  }
  // cheeks
  ctx.fillStyle = 'rgba(255,90,120,0.3)';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * r * 0.62, r * 0.3, r * 0.13, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

// ---------- scenery ----------
export function drawDecor(ctx, d, theme, camAngle) {
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.scale(d.s, d.s);
  switch (d.type) {
    case 'tree':
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.arc(8, 8, 34, 0, 7); ctx.fill();
      ctx.fillStyle = '#2f8a2f'; ctx.beginPath(); ctx.arc(0, 0, 34, 0, 7); ctx.fill();
      ctx.fillStyle = '#45a845'; ctx.beginPath(); ctx.arc(-8, -8, 22, 0, 7); ctx.fill();
      ctx.fillStyle = '#5fc25f'; ctx.beginPath(); ctx.arc(-12, -12, 10, 0, 7); ctx.fill();
      break;
    case 'bush':
      ctx.fillStyle = '#3f9a3a';
      for (const [x, y] of [[-10, 0], [8, -4], [2, 8]]) { ctx.beginPath(); ctx.arc(x, y, 14, 0, 7); ctx.fill(); }
      break;
    case 'flower': {
      const cols = ['#ff5c8a', '#ffd23f', '#ffffff', '#b07bff'];
      for (let i = 0; i < 5; i++) {
        const fx = Math.cos(i * 1.7 + d.seed * 9) * 22, fy = Math.sin(i * 2.3 + d.seed * 5) * 22;
        ctx.fillStyle = cols[(i + Math.floor(d.seed * 4)) % 4];
        for (let p = 0; p < 5; p++) { ctx.beginPath(); ctx.arc(fx + Math.cos(p * 1.256) * 4, fy + Math.sin(p * 1.256) * 4, 3.2, 0, 7); ctx.fill(); }
        ctx.fillStyle = '#ffb000'; ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, 7); ctx.fill();
      }
      break;
    }
    case 'cactus':
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.ellipse(6, 6, 22, 14, 0.6, 0, 7); ctx.fill();
      ctx.fillStyle = '#3e9b54'; ctx.beginPath(); ctx.arc(0, 0, 16, 0, 7); ctx.fill();
      ctx.fillStyle = '#58b96d'; for (const [x, y] of [[-18, 4], [16, -6]]) { ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#ff6fa8'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill();
      break;
    case 'rock':
      ctx.fillStyle = theme.dark ? '#444' : '#8e8a84';
      ctx.beginPath(); ctx.moveTo(-22, 6); ctx.lineTo(-12, -16); ctx.lineTo(10, -18); ctx.lineTo(24, 2); ctx.lineTo(12, 18); ctx.lineTo(-14, 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(-12, -16); ctx.lineTo(10, -18); ctx.lineTo(2, -4); ctx.closePath(); ctx.fill();
      break;
    case 'skull':
      ctx.fillStyle = '#f3ead8'; ctx.beginPath(); ctx.ellipse(0, 0, 18, 8, d.r, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(Math.cos(d.r) * 18, Math.sin(d.r) * 18, 8, 0, 7); ctx.fill();
      break;
    case 'pine':
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.arc(7, 7, 30, 0, 7); ctx.fill();
      for (const [r, c] of [[30, '#1f6b4a'], [21, '#2b8660'], [12, '#3aa176']]) {
        ctx.fillStyle = c; ctx.beginPath();
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); ctx.lineTo(Math.cos(a + 0.39) * r * 0.6, Math.sin(a + 0.39) * r * 0.6); }
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-4, -4, 6, 0, 7); ctx.fill();
      break;
    case 'snowman':
      ctx.fillStyle = 'rgba(0,0,0,0.1)'; ctx.beginPath(); ctx.arc(5, 5, 22, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#c9dbee'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff7f2a'; ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(10, 0); ctx.lineTo(0, 2); ctx.fill();
      ctx.fillStyle = '#d33'; ctx.fillRect(-12, -3, 24, 4);
      break;
    case 'building': {
      const w = 70 + d.seed * 50, h = 70 + ((d.seed * 97) % 1) * 50;
      ctx.rotate(d.r);
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(-w / 2 + 10, -h / 2 + 10, w, h);
      ctx.fillStyle = ['#2d2a55', '#3a1f4d', '#1f3550'][Math.floor(d.seed * 3)]; ctx.fillRect(-w / 2, -h / 2, w, h);
      for (let x = -w / 2 + 8; x < w / 2 - 8; x += 14) for (let y = -h / 2 + 8; y < h / 2 - 8; y += 14) {
        if (((x * 7 + y * 13 + d.seed * 100) | 0) % 3 === 0) continue;
        ctx.fillStyle = ((x + y) | 0) % 2 ? '#ffe66d' : '#7af5ff';
        ctx.fillRect(x, y, 6, 6);
      }
      break;
    }
    case 'lamp':
      ctx.fillStyle = 'rgba(255,61,242,0.18)'; ctx.beginPath(); ctx.arc(0, 0, 40, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff3df2'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, 7); ctx.fill();
      break;
  }
  ctx.restore();
}

export function drawItemBox(ctx, b, time) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(time * 1.5 + b.idx);
  const s = 15 + Math.sin(time * 4 + b.idx) * 1.5;
  const hue = (time * 120 + b.idx * 20) % 360;
  ctx.fillStyle = `hsla(${hue},90%,60%,0.85)`;
  rr(ctx, -s, -s, s * 2, s * 2, 5); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.rotate(-(time * 1.5 + b.idx));
  ctx.fillStyle = '#fff'; ctx.font = 'bold 18px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 1);
  ctx.restore();
}

export function drawBoostPad(ctx, p, time, width) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  const w = width * 0.4, l = 70;
  ctx.fillStyle = '#ffcc00';
  rr(ctx, -l / 2, -w / 2, l, w, 8); ctx.fill();
  for (let i = 0; i < 3; i++) {
    const phase = (time * 3 + i / 3) % 1;
    ctx.fillStyle = `rgba(255,90,0,${0.4 + phase * 0.6})`;
    const x = -l / 2 + 8 + i * 20;
    ctx.beginPath(); ctx.moveTo(x, -w / 2 + 6); ctx.lineTo(x + 16, 0); ctx.lineTo(x, w / 2 - 6); ctx.lineTo(x + 6, 0); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

export function drawHazard(ctx, h, time) {
  ctx.save();
  ctx.translate(h.x, h.y);
  if (h.kind === 'oil') {
    ctx.fillStyle = '#121212';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; const r = 26 + Math.sin(i * 2.7) * 6; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(140,80,255,0.35)'; ctx.beginPath(); ctx.ellipse(-6, -6, 10, 5, 0.6, 0, 7); ctx.fill();
  } else if (h.kind === 'zap') {
    const r = 13 + Math.sin(time * 30) * 2;
    ctx.fillStyle = 'rgba(80,200,255,0.35)'; ctx.beginPath(); ctx.arc(0, 0, r + 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#7fe0ff'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.beginPath();
    for (let i = 0; i < 5; i++) { const a = time * 20 + i * 1.3; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * (r + 6), Math.sin(a) * (r + 6)); }
    ctx.stroke();
  }
  ctx.restore();
}

export function kartPreview(canvas, characterId, skinId) {
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  canvas.width = w * dpr; canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const ch = byId(CHARACTERS, characterId);
  drawPortrait(ctx, ch, w * 0.3, h * 0.5, Math.min(w, h) * 0.3);
  ctx.save();
  ctx.translate(w * 0.72, h * 0.52);
  ctx.scale(2.1, 2.1);
  drawKart(ctx, { x: 0, y: 0, angle: -Math.PI / 2, character: characterId, skin: skinId, isMe: true }, performance.now() / 1000);
  ctx.restore();
}
