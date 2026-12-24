// Things you throw, drop and dodge: oil puddle, zap orb, buzzy bee, rain cloud, boom bomb, plus wake rings.
import * as THREE from 'three';
import { Bake, bakedGroup, tubeGeo } from './toon.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { drop } from './chars.js';
import { mulberry, tex } from './scenery/kit.js';

const TAU = Math.PI * 2, EYE = '#33203f', V = (x, y, z) => new THREE.Vector3(x, y, z);
const mats = new Map();
const basic = (color, extra = {}) => {
  const k = color + JSON.stringify(extra);
  if (!mats.has(k)) mats.set(k, new THREE.MeshBasicMaterial({ color, ...extra }));
  return mats.get(k);
};
const ball = new THREE.SphereGeometry(1, 28, 20), bead = new THREE.SphereGeometry(1, 14, 10);
const line = (pts, r) => tubeGeo({ pts, rings: 12, segs: 7, radius: () => r });

// ------------------------------------------------------------------ oil
// One glossy puddle, drawn from its outline inwards: raised rim, slow rainbow film, a window of sky, bubbles that pop.
let oilGeo, oilMat;
export function oilSlick() {
  oilGeo ||= new THREE.PlaneGeometry(92, 92).rotateX(-Math.PI / 2);
  oilMat ||= new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `uniform float uTime; varying vec2 vP;
      #include <common>
      float join( float a, float b ) { float h = max( 9.0 - abs( a - b ), 0.0 ) / 9.0; return min( a, b ) - h * h * 2.25; }
      float drip( vec2 p, vec2 c, float r ) { return length( p - c ) - r; }
      float shape( vec2 p ) {
        p += vec2( sin( p.y * 0.11 + uTime * 1.6 ), cos( p.x * 0.12 + uTime * 1.3 ) ) * 0.7;
        float d = drip( p, vec2( 0.0 ), 23.0 );
        d = join( d, drip( p, vec2( 19.0, 10.0 ), 11.0 ) ); d = join( d, drip( p, vec2( -20.0, 9.0 ), 10.0 ) );
        d = join( d, drip( p, vec2( 9.0, -21.0 ), 9.5 ) ); d = join( d, drip( p, vec2( -15.0, -18.0 ), 8.0 ) );
        d = join( d, drip( p, vec2( 28.0, -7.0 ), 5.0 ) );
        return min( min( d, drip( p, vec2( -33.0, -9.0 ), 3.6 ) ), min( drip( p, vec2( 25.0, 29.0 ), 3.0 ), drip( p, vec2( -7.0, 33.0 ), 2.4 ) ) );
      }
      void main() {
        float d = shape( vP ), w = fwidth( d ) + 0.15;
        vec2 n = vec2( shape( vP + vec2( 0.6, 0.0 ) ) - d, shape( vP + vec2( 0.0, 0.6 ) ) - d ) / 0.6;
        float rim = smoothstep( -7.0, -0.5, d ), lit = dot( n, normalize( vec2( -0.5, -0.85 ) ) );
        vec3 c = mix( vec3( 0.050, 0.022, 0.105 ), vec3( 0.115, 0.052, 0.205 ), smoothstep( -20.0, -3.0, d ) );
        // rainbow film: soft bands that follow the outline and drift
        float band = d * 0.17 + sin( vP.x * 0.10 + uTime * 0.5 ) * 0.9 + sin( vP.y * 0.13 - uTime * 0.4 ) * 0.7;
        vec3 film = mix( vec3( 0.92, 0.16, 0.50 ), vec3( 0.06, 0.62, 0.72 ), 0.5 + 0.5 * sin( band * 1.3 ) );
        c = mix( c, film, 0.42 * smoothstep( -19.0, -11.0, d ) * ( 1.0 - smoothstep( -8.5, -4.5, d ) ) );
        // rounded rim, bright where it faces the sun
        c += rim * ( max( lit, 0.0 ) * vec3( 0.50, 0.40, 0.72 ) + max( -lit, 0.0 ) * vec3( 0.10, 0.05, 0.20 ) );
        float curl = abs( length( vP - vec2( 1.0, 3.0 ) ) - 18.5 ), turn = atan( vP.y - 3.0, vP.x - 1.0 );
        c = mix( c, vec3( 1.0 ), 0.92 * ( 1.0 - smoothstep( 1.5 - w, 1.5 + w, curl + 4.0 * smoothstep( 0.2, 0.75, abs( turn + 2.25 ) ) ) ) );
        c = mix( c, vec3( 1.0 ), 0.92 * ( 1.0 - smoothstep( 1.3 - w, 1.3 + w, length( vP - vec2( 1.0, 3.0 ) - 18.5 * vec2( cos( -1.45 ), sin( -1.45 ) ) ) ) ) );
        for ( int i = 0; i < 3; i ++ ) {
          float k = float( i ), life = fract( uTime * 0.42 + k * 0.37 ), r = 3.8 * smoothstep( 0.0, 0.6, life );
          vec2 q = vP - vec2( 11.0 - k * 12.0, 9.0 - k * k * 6.0 ); float b = length( q ), open = 1.0 - smoothstep( 0.86, 0.94, life );
          c = mix( c, vec3( 0.40, 0.25, 0.62 ), open * ( 1.0 - smoothstep( r - w, r, b ) ) * ( 0.35 + 0.65 * smoothstep( r * 0.5, r, b ) ) );
          c = mix( c, vec3( 1.0 ), open * ( 1.0 - smoothstep( r * 0.28 - w * 0.5, r * 0.28, length( q + r * 0.36 ) ) ) * step( 0.5, r ) );
        }
        gl_FragColor = vec4( c, 1.0 - smoothstep( -w, 0.0, d ) );
        #include <colorspace_fragment>
      }`,
  });
  const g = new THREE.Group();
  g.add(new THREE.Mesh(oilGeo, oilMat));
  g.userData.update = (t) => { oilMat.uniforms.uTime.value = t; };
  return g;
}

// ------------------------------------------------------------------ zap orb
// A ball of lightning: hot core in a blue skin, cartoon bolts around it and thin arcs that jump about.
let zap;
function zapParts() {
  const core = new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 vN, vV; void main() { vec4 p = modelViewMatrix * vec4( position, 1.0 ); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec3 vN, vV;
      #include <common>
      void main() { float f = max( dot( normalize( vN ), normalize( vV ) ), 0.0 );
        vec3 c = mix( vec3( 0.10, 0.38, 1.0 ), vec3( 0.42, 0.86, 1.0 ), smoothstep( 0.18, 0.5, f ) );
        c = mix( c, vec3( 1.0, 0.80, 0.16 ), smoothstep( 0.52, 0.62, f ) );
        gl_FragColor = vec4( mix( c, vec3( 1.0, 0.98, 0.80 ), smoothstep( 0.74, 0.92, f ) ), 1.0 );
        #include <colorspace_fragment>
      }`,
  });
  // chunky comic-book bolts standing out all round
  const s = new THREE.Shape([[-1.5, 0], [2.6, 0], [1.4, 3.4], [3.6, 3.4], [-1.4, 10.5], [-0.2, 5.4], [-2.6, 5.4]].map(([x, y]) => new THREE.Vector2(x, y)));
  let flat = new THREE.ExtrudeGeometry(s, { depth: 2.2, bevelEnabled: false }).translate(0, 0, -1.1);
  flat.deleteAttribute('uv'); flat.deleteAttribute('normal'); flat = mergeVertices(flat); flat.computeVertexNormals(); // joined corners keep the ink line closed
  const bolts = new Bake();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU, dir = V(Math.cos(a), i % 2 ? 0.45 : -0.2, Math.sin(a)).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
    const at = dir.multiplyScalar(9.5).toArray(), glow = (x, y, z) => (Math.hypot(x, y, z) > 15 ? '#fff7c2' : '#ffd23e');
    bolts.add(flat, { p: at, q, s: 1.12, c: '#ffd23e', ink: 0.85 }).add(flat, { p: at, q, s: 1.15, c: glow, ch: 'unlit' }); // the inner one only carries the ink line, so bolts stay bright at night
  }
  const r = mulberry(5), arcs = new Bake();
  for (let i = 0; i < 4; i++) {
    const pts = [];
    for (let k = 0; k < 6; k++) { const a = i * 1.7 + k * 0.3, up = (i - 1.5) * 0.55 + (r() - 0.5) * 0.7; pts.push(V(Math.cos(a), up, Math.sin(a)).normalize().multiplyScalar(14.5 + r() * 2.5)); }
    for (let k = 0; k < 5; k++) arcs.rod(pts[k].toArray(), pts[k + 1].toArray(), 0.55, { c: '#eafcff', ch: 'unlit' });
  }
  // drawn over everything so the road does not slice it, hence the hole for the core
  const halo = tex(64, 64, (c) => { const f = c.createRadialGradient(32, 32, 13, 32, 32, 32); f.addColorStop(0, 'rgba(140,220,255,0)'); f.addColorStop(0.12, 'rgba(140,220,255,.75)'); f.addColorStop(0.5, 'rgba(120,205,255,.3)'); f.addColorStop(1, 'rgba(120,205,255,0)'); c.fillStyle = f; c.fillRect(0, 0, 64, 64); });
  return { core, bolts: bolts.finish(), arcs: arcs.finish(), halo: new THREE.SpriteMaterial({ map: halo, transparent: true, depthWrite: false, depthTest: false }) };
}
export function zapOrb() {
  zap ||= zapParts();
  const g = new THREE.Group(), halo = new THREE.Sprite(zap.halo), core = new THREE.Mesh(ball, zap.core), bolts = bakedGroup(zap.bolts, null), arcs = bakedGroup(zap.arcs, null);
  core.scale.setScalar(10.5);
  g.add(halo, core, bolts, arcs);
  g.userData.update = (t) => {
    const jump = Math.floor(t * 14); // arcs hop to a new place 14 times a second
    arcs.rotation.set(jump * 2.1, jump * 1.3, jump * 0.7);
    bolts.rotation.y = -t * 5; bolts.scale.setScalar(1 + Math.sin(t * 22) * 0.07);
    core.scale.setScalar(10.5 + Math.sin(t * 30) * 0.5);
    halo.scale.setScalar(46 + Math.sin(t * 17) * 3);
  };
  return g;
}

// ------------------------------------------------------------------ bee
// A chubby bumblebee: clean stripes, cream ruff, big shiny eyes.
let beeBaked;
export function buzzyBee() {
  if (!beeBaked) {
    const b = new Bake(), Y = '#ffd23e', D = '#4a2d5c', R = [6.3, 7.4, 6.3], turn = [0, 0, -Math.PI / 2];
    // body in slices from nose to tail, so every stripe has a sharp edge
    const cuts = [[0, 1.32, Y], [1.32, 1.62, '#fff4cf'], [1.62, 1.95, D], [1.95, 2.28, Y], [2.28, 2.62, D], [2.62, Math.PI, Y]];
    for (const [t0, t1, c] of cuts) b.add(new THREE.SphereGeometry(1, 28, t1 - t0 > 1 ? 9 : 3, 0, TAU, t0, t1 - t0), { s: R, r: turn, c, ink: 0.6 });
    for (let k = 0; k < 11; k++) { const a = (k / 11) * TAU; b.add(bead, { p: [0.9, Math.cos(a) * 5.9, Math.sin(a) * 5.9], s: [1.5, 1.7, 1.7], c: '#fff4cf' }); } // ruff
    for (const s of [1, -1]) {
      b.add(bead, { p: [6.1, 1.3, s * 2.75], s: [1.0, 2.1, 1.55], r: [0, -s * 0.42, 0.1], c: EYE, ch: 'unlit' });
      b.add(bead, { p: [6.95, 2.15, s * 2.5], s: [0.35, 0.75, 0.65], c: '#ffffff', ch: 'unlit' });
      b.add(bead, { p: [6.95, 0.45, s * 2.95], s: [0.25, 0.36, 0.34], c: '#ffffff', ch: 'unlit' });
      b.add(bead, { p: [5.55, -1.55, s * 3.9], s: [0.4, 0.95, 1.35], r: [0, -s * 0.72, -0.25], c: '#ff9a8a', ch: 'unlit' });
      b.add(line([V(3.6, 5.2, s * 1.5), V(4.8, 7.6, s * 2.0), V(6.8, 9.1, s * 2.7)], 0.45), { c: D });
      b.add(bead, { p: [7.0, 9.4, s * 2.8], s: 1.25, c: D, ink: 0.3 });
      for (const x of [2.4, -0.6]) b.add(bead, { p: [x, -5.9, s * 2.3], s: [0.9, 1.5, 0.9], c: D });
    }
    b.add(line([-1, -0.5, 0, 0.5, 1].map((u) => V(7.15 - u * u * 0.25, -1.75 + u * u * 0.75, u * 1.35)), 0.3), { c: EYE, ch: 'unlit' });
    b.add(drop(0.7), { p: [-8.6, 0, 0], r: [0, 0, Math.PI / 2], s: [1.25, 2.3, 1.25], c: D, ink: 0.4 });
    beeBaked = b.finish();
  }
  const g = new THREE.Group(), body = new THREE.Group(), wings = [], film = basic('#eefaff', { transparent: true, opacity: 0.8, depthWrite: false });
  body.add(bakedGroup(beeBaked, null));
  for (const s of [1, -1]) {
    const pivot = new THREE.Group();
    pivot.position.set(-0.8, 5.6, s * 1.6);
    for (const [x, z, sx, sz, ry] of [[0.6, 5.2, 3.1, 5.4, -0.25], [-2.6, 3.6, 2.3, 3.7, 0.45]]) { // a big and a small wing each side
      const w = new THREE.Mesh(bead, film);
      w.position.set(x, 0.4, s * z); w.scale.set(sx, 0.3, sz); w.rotation.y = s * ry;
      pivot.add(w);
    }
    body.add(pivot); wings.push({ pivot, s });
  }
  g.add(body);
  g.scale.setScalar(1.7);
  g.userData.update = (t) => { for (const w of wings) w.pivot.rotation.x = -w.s * (0.45 + Math.sin(t * 50) * 0.5); body.position.y = Math.sin(t * 6) * 1.2; };
  return g;
}

// ------------------------------------------------------------------ rain cloud
// Puffs melted into one skin, so the outline and the face stay clean. The face looks along +x.
const PUFFS = [[1.5, -0.5, 0, 9.6], [0, -2.6, 9.4, 6.6], [0, -2.2, -9.8, 6.9], [-1, 5.6, -4.4, 7.2], [-1, 4.6, 5.2, 6.4]];
/** How far the cloud reaches from its middle in a given direction. */
function cloudReach(d) {
  let sum = 0;
  for (const [x, y, z, r] of PUFFS) {
    const along = d.x * x + d.y * y + d.z * z, off = x * x + y * y + z * z - along * along;
    if (off < r * r) sum += Math.exp((along + Math.sqrt(r * r - off)) * 1.5);
  }
  return Math.max(4, Math.log(sum || 1) / 1.5);
}
let cloudBaked, rainGeo;
export function rainCloud() {
  if (!cloudBaked) {
    const b = new Bake(), skin = new THREE.SphereGeometry(1, 56, 36), P = skin.attributes.position, d = V(0, 0, 0);
    for (let i = 0; i < P.count; i++) { d.fromBufferAttribute(P, i).normalize(); d.multiplyScalar(cloudReach(d)); P.setXYZ(i, d.x, Math.max(d.y, -7.6 + d.y * 0.1), d.z); }
    skin.computeVertexNormals();
    const top = new THREE.Color('#f3f1ff'), low = new THREE.Color('#9d9bd6'), c = new THREE.Color();
    b.add(skin, { c: (x, y) => c.copy(low).lerp(top, THREE.MathUtils.smoothstep(y, -8, 3)).getHex(), ink: 0.7 });
    /** A point on the front of the cloud, `out` units off its skin. */
    const on = (y, z, out = 0) => { d.set(10, y, z).normalize(); return d.clone().multiplyScalar(cloudReach(d) + out); };
    for (const s of [1, -1]) {
      const face = (y, z, size, col, out) => b.add(bead, { p: on(y, z * s, out).toArray(), s: size, r: [0, -s * z * 0.09, 0], c: col, ch: 'unlit' });
      face(0.4, 3.5, [0.7, 1.75, 1.3], EYE, 0);
      face(1.1, 3.1, [0.35, 0.62, 0.55], '#ffffff', 0.55);
      face(-2.2, 5.0, [0.35, 0.85, 1.35], '#ff9fbd', 0.05);
      b.add(line([on(3.4, s * 2.2, 0.2), on(3.0, s * 3.4, 0.2), on(2.2, s * 4.6, 0.2)], 0.36), { c: EYE, ch: 'unlit' }); // worried brows
    }
    b.add(line([-1, -0.5, 0, 0.5, 1].map((u) => on(-2.4 - u * u * 0.9, u * 1.7, 0.15)), 0.34), { c: EYE, ch: 'unlit' });
    cloudBaked = b.finish();
    rainGeo = drop(0.75).clone().scale(1.15, 2.5, 1.15);
  }
  const n = 14, g = new THREE.Group(), puff = bakedGroup(cloudBaked, null), rain = new THREE.InstancedMesh(rainGeo, basic('#6fc3ff'), n), m = new THREE.Matrix4();
  rain.frustumCulled = false;
  g.add(puff, rain);
  g.scale.setScalar(1.35);
  g.userData.update = (t) => {
    const heave = Math.sin(t * 2.4);
    puff.position.y = heave * 1.4; puff.scale.set(1, 1 + heave * 0.03, 1 - heave * 0.03);
    for (let i = 0; i < n; i++) {
      const f = (t * 1.25 + i * 0.37) % 1, s = Math.min(1, f * 6) * Math.min(1, (1 - f) * 8); // swell under the cloud, vanish at the ground
      rain.setMatrixAt(i, m.makeScale(s, s, s).setPosition(((i * 0.618) % 1 - 0.5) * 13, -8 - f * 29, ((i + 0.5) / n - 0.5) * 27));
    }
    rain.instanceMatrix.needsUpdate = true;
  };
  return g;
}

// ------------------------------------------------------------------ rings on water and blasts
/** A flat ring that fades out on both sides. */
function softRing(inner, peak) {
  const g = new THREE.RingGeometry(inner, 1, 40, 2).rotateX(-Math.PI / 2), P = g.attributes.position, col = [];
  for (let i = 0; i < P.count; i++) {
    const k = Math.floor(i / 41);
    if (k === 1) { const f = peak / Math.hypot(P.getX(i), P.getZ(i)); P.setXYZ(i, P.getX(i) * f, 0, P.getZ(i) * f); }
    col.push(1, 1, 1, k === 1 ? 1 : 0);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  return g;
}
const ringMat = (color) => new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });

// ring that expands and fades on the water
const ringGeo = softRing(0.55, 0.9);
export function makeRipples(scene, n = 24) {
  const rings = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(ringGeo, ringMat(0xffffff));
    m.visible = false; m.renderOrder = 2;
    scene.add(m);
    rings.push({ m, life: 0, max: 1 });
  }
  let next = 0;
  return {
    emit(x, y, z, size = 18, life = 0.9) {
      const r = rings[next]; next = (next + 1) % n;
      r.life = r.max = life; r.size = size; r.m.position.set(x, y, z); r.m.visible = true;
    },
    update(dt) {
      for (const r of rings) {
        if (r.life <= 0) { r.m.visible = false; continue; }
        r.life -= dt;
        const t = 1 - Math.max(0, r.life) / r.max;
        r.m.scale.setScalar(4 + r.size * t);
        r.m.material.opacity = 0.85 * (1 - t) * (1 - t);
      }
    },
  };
}

// ------------------------------------------------------------------ boom bomb
// A round candy bomb with a cheeky face and a sparkling fuse; it swells and blinks while the fuse burns.
let bombBaked;
export function boomBomb() {
  if (!bombBaked) {
    const b = new Bake(), P = '#5b3f86', G = '#ffc53a';
    b.add(ball, { s: 13, c: P, ink: 0.8 });
    b.add(new THREE.CylinderGeometry(4.6, 5.6, 4, 20), { p: [0, 13.6, 0], c: G, ink: 0.6 });
    b.add(new THREE.TorusGeometry(4.6, 0.9, 8, 20), { p: [0, 15.4, 0], r: [Math.PI / 2, 0, 0], c: '#ffe08a' });
    b.add(line([V(0, 14, 0), V(0.4, 18, 0), V(2.2, 20.5, 0), V(4.4, 21.4, 0)], 0.95), { c: '#f6e3c4', ink: 0.4 });
    b.add(bead, { p: [-6.2, 8.2, 7.2], s: [2.6, 1.5, 0.6], r: [-0.6, -0.65, 0.55], c: '#ffffff', ch: 'unlit' });
    for (const s of [1, -1]) {
      b.add(bead, { p: [s * 4.1, 1.8, 12.2], s: [2.0, 2.9, 0.9], r: [-0.1, s * 0.33, 0], c: '#ffffff', ch: 'unlit' });
      b.add(bead, { p: [s * 3.8, 1.5, 13.0], s: [1.05, 1.7, 0.5], r: [-0.1, s * 0.33, 0], c: EYE, ch: 'unlit' });
      b.add(line([V(s * 6.4, 6.6, 11.0), V(s * 4.2, 5.5, 12.0), V(s * 2.2, 4.5, 12.6)], 0.55), { c: G, ch: 'unlit' });
      b.add(bead, { p: [s * 7.2, -2.6, 10.6], s: [1.6, 1.0, 0.4], r: [0.2, s * 0.6, 0], c: '#ff8fa8', ch: 'unlit' });
    }
    b.add(line([V(-2.6, -2.5, 12.6), V(0.4, -3.7, 12.7), V(3.4, -2.0, 12.6)], 0.5), { c: '#ffffff', ch: 'unlit' });
    bombBaked = b.finish();
  }
  const g = new THREE.Group(), body = new THREE.Group(), flash = new THREE.Mesh(ball, basic('#ff4a4a', { transparent: true, opacity: 0.6, depthWrite: false })), spark = new THREE.Mesh(new THREE.OctahedronGeometry(1), basic('#ffe36e'));
  const parts = bakedGroup(bombBaked, null);
  flash.scale.setScalar(13.9);
  spark.position.set(5.2, 21.8, 0);
  body.add(parts, flash, spark);
  g.add(body);
  let turn = 0;
  // once it has landed it turns to look at whoever is watching
  parts.children[0].onBeforeRender = (_, __, cam) => { const e = cam.matrixWorld.elements, w = g.matrixWorld.elements; turn = Math.atan2(e[12] - w[12], e[14] - w[14]); };
  g.userData.update = (t) => {
    spark.scale.setScalar(2.4 + Math.sin(t * 40) * 0.9);
    spark.rotation.set(t * 5, t * 9, 0);
    const lit = g.userData.landed;
    flash.visible = !!lit && Math.sin(t * 28) > 0;
    body.scale.setScalar(lit ? 1 + Math.abs(Math.sin(t * 14)) * 0.12 : 1);
    body.rotation.set(lit ? 0 : t * 7, lit ? turn : 0, 0);
  };
  return g;
}

// expanding shock ring for explosions
const shockGeo = softRing(0.62, 0.9);
export function makeShocks(scene, n = 6) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(shockGeo, ringMat(0xffe36e));
    m.visible = false; scene.add(m); list.push({ m, life: 0 });
  }
  let next = 0;
  return {
    emit(x, y, z, size = 110, color = 0xffe36e) { const s = list[next]; next = (next + 1) % n; s.life = 0.5; s.size = size; s.m.material.color.set(color); s.m.position.set(x, y, z); s.m.visible = true; },
    update(dt) {
      for (const s of list) {
        if (s.life <= 0) { s.m.visible = false; continue; }
        s.life -= dt;
        const t = 1 - Math.max(0, s.life) / 0.5;
        s.m.scale.setScalar(10 + s.size * Math.sqrt(t));
        s.m.material.opacity = 1 - t;
      }
    },
  };
}
