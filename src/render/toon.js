// Toon-shading helpers: cel-shaded materials, black outlines, paint-job textures.
import * as THREE from 'three';

let gradient;
export function gradientMap() {
  if (gradient) return gradient;
  const data = new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]);
  gradient = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;
  return gradient;
}

const matCache = new Map();
/** Cel-shaded material (cached per colour when it has no texture). */
export function toon(color, opts = {}) {
  const key = String(color) + JSON.stringify(opts);
  if (!opts.map && matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshToonMaterial({ color, gradientMap: gradientMap(), ...opts });
  if (!opts.map) matCache.set(key, m);
  return m;
}

export const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x1a1020, side: THREE.BackSide });

/** Mesh plus an inverted-hull outline (the cartoon "ink line"). */
export function inked(geom, mat, thickness = 0.9) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(geom, mat);
  g.add(m);
  if (thickness > 0) {
    geom.computeBoundingSphere();
    const r = geom.boundingSphere.radius || 1;
    const o = new THREE.Mesh(geom, OUTLINE);
    o.scale.setScalar(1 + thickness / r);
    g.add(o);
  }
  g.userData.mesh = m;
  return g;
}

export function canvasTexture(w, h, draw, repeat = false) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---- kart paint jobs, drawn on a canvas and wrapped on the chassis ----
function paintSkin(ctx, skin, L, W) {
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
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.arc(x0 + ((i * 37) % L), y0 + ((i * 23) % W), W * 0.11, 0, Math.PI * 2);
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
        for (let i = 0; i <= 4; i++) ctx.lineTo(L / 2 - L * 0.18 - i * L * 0.1, s * W * (0.12 + (i % 2) * 0.22));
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
      for (let i = 0; i * c < L; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) ctx.fillRect(x0 + i * c, y0 + j * c, c, c);
      break;
    }
    case 'galaxy':
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = i % 3 ? '#ffffff' : skin.trim;
        ctx.fillRect(x0 + ((i * 29) % L), y0 + ((i * 17) % W), 1.2, 1.2);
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
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(x0 + ((i * 31) % L), y0 + ((i * 19) % W), 7, 4, i, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#8a7a4a';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(x0 + ((i * 41 + 9) % L), y0 + ((i * 13 + 5) % W), 5, 3, -i, 0, Math.PI * 2); ctx.fill(); }
      break;
    default: // solid with a racing-number roundel
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, W * 0.3, 0, Math.PI * 2); ctx.fill();
  }
}

const skinCache = new Map();
export function skinTexture(skin) {
  if (skinCache.has(skin.id)) return skinCache.get(skin.id);
  const t = canvasTexture(256, 160, (ctx, w, h) => {
    ctx.translate(w / 2, h / 2);
    ctx.scale(w / 46, h / 30);
    paintSkin(ctx, skin, 46, 30);
  });
  skinCache.set(skin.id, t);
  return t;
}
