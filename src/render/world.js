// 3D track scene: sky, scenery, road, curbs, start gate, boost pads, item boxes.
// Physics (x, y) maps to three.js (x, 0, y).
import * as THREE from 'three';
import { toon, canvasTexture } from './toon.js';
import { mulberry32 } from '../shared/track.js';

const SKY = {
  meadow: { top: '#3d8bff', bottom: '#bfe6ff', fog: '#cfeaff', sun: 1.0, hills: '#4fae3c' },
  canyon: { top: '#ff9a5a', bottom: '#ffe1b0', fog: '#ffd9a8', sun: 1.0, hills: '#c9773f' },
  frosty: { top: '#7fb4ff', bottom: '#eef6ff', fog: '#e8f2ff', sun: 0.95, hills: '#ffffff' },
  neon: { top: '#05051a', bottom: '#3a1a6b', fog: '#1a1036', sun: 0.35, hills: '#1d1a40' },
};

export function buildWorld(track, renderer) {
  const def = track.def, th = def.theme;
  const sky = SKY[def.id] || SKY.meadow;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(sky.fog, 700, 2600);
  scene.background = new THREE.Color(sky.bottom);
  const b = track.bounds;
  const cx = (b.minX + b.maxX) / 2, cz = (b.minY + b.maxY) / 2;
  const span = Math.max(b.maxX - b.minX, b.maxY - b.minY);

  // lights
  scene.add(new THREE.HemisphereLight(0xffffff, th.dark ? 0x221144 : 0x88aa66, th.dark ? 1.0 : 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2 * sky.sun);
  sun.position.set(0.5, 1, 0.3);
  scene.add(sun);

  // sky dome
  const skyGeo = new THREE.SphereGeometry(6000, 24, 12);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(sky.top) }, bottom: { value: new THREE.Color(sky.bottom) } },
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying float h; void main(){ gl_FragColor = vec4(mix(bottom, top, clamp(h*2.2,0.0,1.0)),1.0); }',
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.renderOrder = -1;
  scene.add(skyMesh);

  // ground
  const groundTex = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = th.bg; ctx.fillRect(0, 0, w, h);
    const r = mulberry32(5);
    ctx.fillStyle = th.bgDot;
    for (let i = 0; i < 60; i++) { ctx.beginPath(); ctx.arc(r() * w, r() * h, 3 + r() * 10, 0, 7); ctx.fill(); }
  }, true);
  groundTex.repeat.set(40, 40);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(span + 6000, span + 6000), toon('#ffffff', { map: groundTex }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(cx, 0, cz);
  scene.add(ground);

  // road + curbs
  scene.add(ribbon(track, -track.half, track.half, 0.5, roadTexture(th), 64));
  const curbTex = canvasTexture(32, 64, (ctx, w, h) => {
    ctx.fillStyle = th.curbA; ctx.fillRect(0, 0, w, h / 2);
    ctx.fillStyle = th.curbB; ctx.fillRect(0, h / 2, w, h / 2);
  }, true);
  const curbMat = th.dark ? new THREE.MeshBasicMaterial({ map: curbTex }) : toon('#ffffff', { map: curbTex });
  scene.add(ribbon(track, -track.half - 14, -track.half, 1.4, curbMat, 56, true));
  scene.add(ribbon(track, track.half, track.half + 14, 1.4, curbMat, 56, true));

  scene.add(startGate(track, th));
  const pads = boostPads(track);
  scene.add(pads.group);
  const boxes = itemBoxes(track);
  scene.add(boxes.group);
  scene.add(scenery(track, th));
  scene.add(horizon(track, sky, def.id, cx, cz, span));
  scene.add(clouds(cx, cz, span, def.id));

  return {
    scene,
    update(time, inactiveBoxes) {
      pads.tex.offset.x = -time * 1.5;
      boxes.update(time, inactiveBoxes);
    },
  };
}

function roadTexture(th) {
  return canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = th.road; ctx.fillRect(0, 0, w, h);
    const r = mulberry32(9);
    for (let i = 0; i < 300; i++) {
      ctx.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},0.05)`;
      ctx.fillRect(r() * w, r() * h, 2, 2);
    }
    ctx.fillStyle = th.roadLine;
    ctx.globalAlpha = 0.7;
    ctx.fillRect(w / 2 - 2, 0, 4, h / 2); // centre dash
    ctx.globalAlpha = 0.9;
    ctx.fillRect(4, 0, 3, h); ctx.fillRect(w - 7, 0, 3, h); // edge lines
  }, true);
}

/** A strip following the centreline between two lateral offsets. */
function ribbon(track, from, to, y, matOrTex, vLen, isMat = false) {
  const N = track.N;
  const pos = new Float32Array((N + 1) * 2 * 3);
  const uv = new Float32Array((N + 1) * 2 * 2);
  const idx = [];
  for (let j = 0; j <= N; j++) {
    const i = j % N;
    const [px, py] = track.pts[i];
    const a = track.tangents[i];
    const nx = -Math.sin(a), ny = Math.cos(a);
    pos.set([px + nx * from, y, py + ny * from, px + nx * to, y, py + ny * to], j * 6);
    const v = (j * 14) / vLen;
    uv.set([0, v, 1, v], j * 4);
    if (j < N) { const k = j * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat = isMat || matOrTex.isMaterial ? matOrTex : toon('#ffffff', { map: matOrTex });
  const m = new THREE.Mesh(g, mat);
  m.material.side = THREE.DoubleSide;
  return m;
}

function startGate(track, th) {
  const g = new THREE.Group();
  const [px, py] = track.pts[0];
  const a = track.tangents[0];
  g.position.set(px, 0, py);
  g.rotation.y = -a;
  // checkered line
  const checker = canvasTexture(64, 256, (ctx, w, h) => {
    const s = w / 2;
    for (let i = 0; i < h / s; i++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (i + j) % 2 ? '#111' : '#fff'; ctx.fillRect(j * s, i * s, s, s); }
  });
  const line = new THREE.Mesh(new THREE.PlaneGeometry(18, track.def.width), new THREE.MeshBasicMaterial({ map: checker }));
  line.rotation.x = -Math.PI / 2;
  line.position.y = 0.9;
  g.add(line);
  // gate pillars and banner
  const pillar = toon(th.curbA);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(5, 6, 90, 12), pillar);
    p.position.set(0, 45, s * (track.half + 24));
    g.add(p);
  }
  const banner = canvasTexture(512, 96, (ctx, w, h) => {
    ctx.fillStyle = '#1b1446'; ctx.fillRect(0, 0, w, h);
    ctx.font = 'italic 900 64px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23f'; ctx.fillText('DARWIN', w * 0.36, h / 2 + 4);
    ctx.fillStyle = '#5ee0ff'; ctx.fillText('CARS', w * 0.76, h / 2 + 4);
  });
  // box faces 0/1 (+X/-X) look along the track, so they carry the banner
  const navy = toon('#1b1446');
  const face = new THREE.MeshBasicMaterial({ map: banner });
  const bannerMesh = new THREE.Mesh(new THREE.BoxGeometry(6, 26, track.def.width + 60), [face, face, navy, navy, navy, navy]);
  bannerMesh.position.y = 86;
  g.add(bannerMesh);
  return g;
}

function boostPads(track) {
  const tex = canvasTexture(128, 64, (ctx, w, h) => {
    ctx.fillStyle = '#ffcc00'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ff6a00';
    for (let i = 0; i < 2; i++) {
      const x = i * 64;
      ctx.beginPath(); ctx.moveTo(x + 10, 8); ctx.lineTo(x + 44, h / 2); ctx.lineTo(x + 10, h - 8); ctx.lineTo(x + 24, h / 2); ctx.closePath(); ctx.fill();
    }
  }, true);
  tex.repeat.set(1.5, 1);
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  const group = new THREE.Group();
  for (const p of track.boostPads) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(70, track.def.width * 0.42), mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -p.angle;
    m.position.set(p.x, 1.0, p.y);
    group.add(m);
  }
  return { group, tex };
}

function itemBoxes(track) {
  const q = canvasTexture(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.font = '900 90px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 8; ctx.strokeStyle = '#3a1a6b'; ctx.strokeText('?', w / 2, h / 2 + 6);
    ctx.fillStyle = '#fff'; ctx.fillText('?', w / 2, h / 2 + 6);
  });
  const group = new THREE.Group();
  const geom = new THREE.BoxGeometry(20, 20, 20);
  const boxes = track.itemBoxes.map((b, i) => {
    const mat = new THREE.MeshBasicMaterial({ map: q, transparent: true, opacity: 0.85, color: 0xffffff });
    const m = new THREE.Mesh(geom, mat);
    m.position.set(b.x, 18, b.y);
    group.add(m);
    return m;
  });
  const c = new THREE.Color();
  return {
    group,
    update(time, inactive) {
      boxes.forEach((m, i) => {
        m.visible = !inactive.has(i);
        m.rotation.set(time * 1.1 + i, time * 1.4 + i, 0);
        m.position.y = 18 + Math.sin(time * 3 + i) * 2.5;
        m.material.color.copy(c.setHSL(((time * 0.25 + i * 0.07) % 1), 0.85, 0.65));
      });
    },
  };
}

// ---------------------------------------------------------------- scenery (instanced)
function partsFor(type, th) {
  const C = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);
  const S = (r) => new THREE.SphereGeometry(r, 12, 9);
  const K = (r, h) => new THREE.ConeGeometry(r, h, 10);
  switch (type) {
    case 'tree': return [[C(5, 24), '#8a5a33', 0, 12], [S(24), '#3e9b3e', 0, 42], [S(14), '#58b84f', -8, 56]];
    case 'bush': return [[S(14), '#3f9a3a', 0, 8], [S(10), '#4fae45', 9, 10]];
    case 'flower': return [[C(1, 10, 5), '#3f8a3a', 0, 5], [S(4), '#ff5c8a', 0, 11], [S(4), '#ffd23f', 7, 9]];
    case 'pine': return [[C(4, 16), '#6b4a2e', 0, 8], [K(24, 34), '#1f6b4a', 0, 30], [K(18, 28), '#2b8660', 0, 48], [K(11, 20), '#ffffff', 0, 62]];
    case 'cactus': return [[C(7, 46), '#3e9b54', 0, 23], [C(4.5, 18), '#4fae63', 11, 30], [S(4), '#ff6fa8', 0, 47]];
    case 'skull': case 'rock': return [[new THREE.DodecahedronGeometry(16), th.dark ? '#55506a' : '#9a948c', 0, 8]];
    case 'snowman': return [[S(15), '#ffffff', 0, 14], [S(10), '#ffffff', 0, 35], [K(2, 9).rotateZ(-Math.PI / 2), '#ff7f2a', 10, 36]];
    case 'building': return [[new THREE.BoxGeometry(80, 120, 80), '#2d2a55', 0, 60]];
    case 'lamp': return [[C(2, 50), '#444466', 0, 25], [S(6), '#ff3df2', 0, 52]];
    default: return [[S(10), '#888888', 0, 10]];
  }
}

function scenery(track, th) {
  const group = new THREE.Group();
  const byType = {};
  for (const d of track.decor) (byType[d.type] ||= []).push(d);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const windows = th.dark ? canvasTexture(64, 128, (ctx, w, h) => {
    ctx.fillStyle = '#25224a'; ctx.fillRect(0, 0, w, h);
    for (let y = 6; y < h; y += 14) for (let x = 6; x < w; x += 14) {
      if (((x * 7 + y * 3) % 5) === 0) continue;
      ctx.fillStyle = (x + y) % 3 ? '#ffe66d' : '#7af5ff'; ctx.fillRect(x, y, 6, 7);
    }
  }) : null;
  for (const [type, list] of Object.entries(byType)) {
    for (const [geom, color, ox, oy] of partsFor(type, th)) {
      const glow = type === 'lamp' && oy > 40;
      const mat = type === 'building' && windows ? new THREE.MeshBasicMaterial({ map: windows }) : glow ? new THREE.MeshBasicMaterial({ color }) : toon(color);
      const inst = new THREE.InstancedMesh(geom, mat, list.length);
      list.forEach((d, i) => {
        const sc = type === 'building' ? d.s * 1.4 : d.s;
        q.setFromAxisAngle(up, d.r);
        p.set(ox * sc, oy * sc * (type === 'building' ? 0.7 + d.seed : 1), 0).applyQuaternion(q);
        s.set(sc, sc * (type === 'building' ? 0.7 + d.seed : 1), sc);
        m4.compose(new THREE.Vector3(d.x + p.x, p.y, d.y + p.z), q, s);
        inst.setMatrixAt(i, m4);
      });
      group.add(inst);
    }
    // blob shadows for scenery
    if (type !== 'building' && type !== 'flower') {
      const sh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.18, depthWrite: false }), list.length);
      list.forEach((d, i) => { m4.compose(new THREE.Vector3(d.x + 6, 0.3, d.y + 6), new THREE.Quaternion(), new THREE.Vector3(22 * d.s, 1, 22 * d.s)); sh.setMatrixAt(i, m4); });
      group.add(sh);
    }
  }
  return group;
}

function horizon(track, sky, id, cx, cz, span) {
  const g = new THREE.Group();
  const r = mulberry32(42);
  const R = span * 0.85 + 900;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + r() * 0.2;
    const x = cx + Math.cos(a) * R * (1 + r() * 0.25), z = cz + Math.sin(a) * R * (1 + r() * 0.25);
    let m;
    if (id === 'canyon') {
      m = new THREE.Mesh(new THREE.CylinderGeometry(160 + r() * 120, 220 + r() * 120, 180 + r() * 220, 7), toon(sky.hills));
      m.position.set(x, m.geometry.parameters.height / 2, z);
    } else if (id === 'neon') {
      const h = 300 + r() * 700;
      m = new THREE.Mesh(new THREE.BoxGeometry(160 + r() * 160, h, 160 + r() * 160), new THREE.MeshBasicMaterial({ color: i % 2 ? '#2a1f5c' : '#1a1440' }));
      m.position.set(x, h / 2, z);
    } else if (id === 'frosty') {
      const h = 500 + r() * 500;
      m = new THREE.Group();
      const base = new THREE.Mesh(new THREE.ConeGeometry(h * 0.7, h, 8), toon('#8fb2d6'));
      const cap = new THREE.Mesh(new THREE.ConeGeometry(h * 0.28, h * 0.4, 8), toon('#ffffff'));
      cap.position.y = h * 0.3;
      m.add(base, cap);
      m.position.set(x, h / 2, z);
    } else {
      const rad = 300 + r() * 300;
      m = new THREE.Mesh(new THREE.SphereGeometry(rad, 16, 10), toon(sky.hills));
      m.scale.y = 0.45;
      m.position.set(x, 0, z);
    }
    g.add(m);
  }
  return g;
}

function clouds(cx, cz, span, id) {
  const g = new THREE.Group();
  if (id === 'neon') return g;
  const r = mulberry32(7);
  const mat = toon('#ffffff');
  const geom = new THREE.SphereGeometry(1, 12, 8);
  for (let i = 0; i < 14; i++) {
    const c = new THREE.Group();
    for (let j = 0; j < 4; j++) {
      const s = new THREE.Mesh(geom, mat);
      const k = 50 + r() * 50;
      s.scale.set(k * 1.4, k, k);
      s.position.set(j * 60 - 90, r() * 20, r() * 30);
      c.add(s);
    }
    const a = r() * Math.PI * 2, R = span * (0.4 + r() * 0.6) + 600;
    c.position.set(cx + Math.cos(a) * R, 550 + r() * 250, cz + Math.sin(a) * R);
    c.rotation.y = r() * 3;
    g.add(c);
  }
  return g;
}
