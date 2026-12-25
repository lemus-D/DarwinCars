// Karts and drivers: buildKart() assembles a body, four wheels, a driver, and the water / glider / shield extras.
// Kart faces +X, Y is up. One world unit = one physics unit (a kart is roughly 44 long).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CHARACTERS, KARTS, SKINS, byId } from '../shared/data.js';
import { bakedGroup, paintMaterial, fadingCopy, skinnedTwin, INK_FAR, INK_MAT } from './toon.js';
import { ENV } from './scenery/shade.js';
import { SUN_DIR } from './scenery/atmosphere.js';
import { makeDriver, poseArm, HEAD_C, SKIN0 } from './chars.js';
import {
  KART_SPEC, WAXIS, WRIM, kartBody, wheelBake, steeringBake, waterBake, propBake, finBake, wingBake, dizzyBake, flameGeo, strutGeo, bubbleGeo,
} from './karts.js';

export { makeDriver, poseArm, KART_SPEC };
export { KARTS };

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const approach = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
const easeOutBack = (t) => { const c = 1.9; const x = t - 1; return 1 + (c + 1) * x * x * x + c * x * x; };

// shared pieces
/** Direction to the sun for kart shadows (the menu has its own light). */
export const KART_SUN = { value: SUN_DIR.clone() };
/** 1 on courses that are dark: karts then get a coloured glow under the floor, so the tyres stand out from the road. */
export const KART_NIGHT = { value: 0 };
// Ground shadow: a dark contact patch between the wheels, plus the soft shape of kart and driver thrown away from the sun.
// The mesh's Y scale carries the strength (a flat sheet has no use for it).
const shadowGeo = new THREE.PlaneGeometry(130, 130).rotateX(-Math.PI / 2);
const shadowMats = new Map();
function shadowMat(spec, skin) {
  const key = spec.L + skin.id;
  if (shadowMats.has(key)) return shadowMats.get(key);
  // just wider than the tyres on every side
  const half = new THREE.Vector2(Math.max(...spec.wheels.map((w) => Math.abs(w.x) + w.r)) + 4, Math.max(...spec.wheels.map((w) => w.z + w.w / 2)) + 4);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // can darken and glow at once
    uniforms: { uHalf: { value: half }, uSun: KART_SUN, uShade: ENV.uShade, uNight: KART_NIGHT, uGlow: { value: new THREE.Color(skin.id === 'flames' ? skin.trim : skin.base) } },
    vertexShader: `
      uniform vec3 uSun; varying vec2 vP; varying vec2 vSun; varying float vK; varying float vHigh;
      void main() {
        vP = position.xz; vK = length( modelMatrix[ 1 ].xyz ); vHigh = 1.0 - min( 1.0, length( modelMatrix[ 0 ].xyz ) );
        vec3 toSun = uSun / uSun.y;
        vSun = vec2( dot( normalize( modelMatrix[ 0 ].xyz ), toSun ), dot( normalize( modelMatrix[ 2 ].xyz ), toSun ) );
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      }`,
    fragmentShader: `
      uniform vec2 uHalf; uniform vec3 uShade, uGlow; uniform float uNight; varying vec2 vP; varying vec2 vSun; varying float vK; varying float vHigh;
      float box( vec2 p, vec2 h, float r ) { vec2 q = abs( p ) - h + r; return length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - r; }
      void main() {
        float blur = vHigh * 40.0; // a kart in the air throws a softer, rounder shadow
        float edge = box( vP, uHalf, 9.0 ), touch = 1.0 - smoothstep( -9.0, 3.0, edge );
        float kart = 1.0 - smoothstep( -4.0 - blur, 4.0 + blur * 0.5, box( vP + vSun * 9.0, uHalf - 3.0 + blur * 0.2, 8.0 + blur * 0.4 ) );
        float head = 1.0 - smoothstep( 8.0, 15.0, length( vP + vSun * 25.0 + vec2( 6.0, 0.0 ) ) );
        float low = 1.0 - min( 1.0, vHigh * 3.0 ); touch *= low; head *= low;
        float thrown = max( kart, head * 0.9 );
        float dark = vK * min( 0.72, touch * mix( 0.52, 0.68, uNight ) + thrown * 0.28 );
        float glow = vK * uNight * low * 0.42 * pow( 1.0 - smoothstep( -8.0, 24.0, edge ), 1.6 ) * ( 1.0 - 0.75 * touch );
        gl_FragColor = vec4( uShade * mix( 0.2, 0.06, uNight ), dark );
        #include <colorspace_fragment>
        gl_FragColor.rgb = gl_FragColor.rgb * dark + uGlow * glow;
      }`,
  });
  shadowMats.set(key, m);
  return m;
}
// Boost flame: a hot core inside an orange tongue that licks and flickers.
const flameMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { uTime: ENV.uTime },
  vertexShader: `
    attribute vec4 burn; uniform float uTime; varying float vT; varying float vLayer;
    void main() {
      vT = burn.x; vLayer = burn.y;
      float t = burn.x, tm = uTime + burn.z * 0.13 + modelMatrix[ 3 ].x * 0.01;
      float size = mix( 1.0, 0.56, burn.y ) * ( 1.0 + 0.16 * sin( burn.w * 18.85 + t * 9.0 - tm * 34.0 ) * t );
      vec3 p = vec3( position.x * mix( 1.0, 0.62, burn.y ), position.yz * size * 2.7 );
      p.y += t * t * ( 2.4 + 1.2 * sin( tm * 27.0 + t * 5.0 ) );
      p.z += t * t * 1.2 * sin( tm * 31.0 + t * 6.0 + burn.z ) + burn.z;
      gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 );
    }`,
  fragmentShader: `
    varying float vT; varying float vLayer;
    void main() {
      vec3 tongue = mix( vec3( 1.0, 0.42, 0.06 ), vec3( 1.0, 0.13, 0.22 ), smoothstep( 0.25, 0.95, vT ) );
      vec3 core = mix( vec3( 1.0, 0.98, 0.82 ), vec3( 1.0, 0.72, 0.12 ), smoothstep( 0.25, 0.9, vT ) );
      gl_FragColor = vec4( mix( tongue, core, vLayer ), mix( 0.92 * ( 1.0 - smoothstep( 0.72, 1.0, vT ) ), 1.0, vLayer ) );
      #include <colorspace_fragment>
    }`,
});
const strutMat = new THREE.MeshBasicMaterial({ color: 0x4a2d5c });
// Shield: a soap bubble, clear in the middle with a shimmering edge and two window glints.
const bubbleMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { uTime: ENV.uTime },
  vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main() { vP = position; vN = normalMatrix * normal; vec4 mv = modelViewMatrix * vec4( position, 1.0 ); vV = - mv.xyz; gl_Position = projectionMatrix * mv; }',
  fragmentShader: `
    uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec3 vP;
    void main() {
      vec3 n = normalize( vN ); float fr = 1.0 - abs( dot( n, normalize( vV ) ) );
      float film = 0.5 + 0.5 * sin( vP.y * 4.0 + sin( vP.x * 3.0 + uTime ) + fr * 5.0 + uTime * 0.8 );
      vec3 c = mix( vec3( 0.42, 0.80, 1.0 ), vec3( 1.0, 0.55, 0.85 ), film );
      float glint = smoothstep( 0.93, 0.95, dot( n, normalize( vec3( -0.45, 0.62, 0.64 ) ) ) ) + 0.6 * smoothstep( 0.982, 0.988, dot( n, normalize( vec3( 0.55, -0.45, 0.7 ) ) ) );
      gl_FragColor = vec4( mix( c, vec3( 1.0 ), max( glint, smoothstep( 0.85, 1.0, fr ) * 0.6 ) ), clamp( 0.10 + 0.75 * fr * fr * fr + glint * 0.75, 0.0, 0.95 ) );
      #include <colorspace_fragment>
    }`,
});

const WU = new V3(0, 0, 1);
const WV = new V3().crossVectors(WAXIS, WU).normalize();
const _t = new V3();
/** Where a mitten grips the steering wheel rim (driver frame) for wheel angle s (positive = clockwise for the driver). */
export function handTarget(side, s, wheelOff, out = _t) {
  const th = side > 0 ? 0.3 - s : Math.PI - 0.3 - s;
  const c = Math.cos(th) * WRIM, n = Math.sin(th) * WRIM;
  return out.set(
    wheelOff[0] + WU.x * c + WV.x * n,
    wheelOff[1] + WU.y * c + WV.y * n,
    wheelOff[2] + WU.z * c + WV.z * n,
  );
}

/** Most parts of a kart are hidden most of the time (glider, swim ring, far versions): those need no matrices, and catch up by themselves when shown. */
function whenSeen(force) { if (this.visible) THREE.Object3D.prototype.updateMatrixWorld.call(this, force); }

const rigCache = new Map();
/**
 * Draw all the stiff parts under `top` as two skinned meshes, one lit and one outline. Every part keeps following its own group, which now serves
 * as its bone; a part is hidden by scaling that to 0. Returns the skeleton: it owns a texture on the graphics card (see freeKart).
 */
function rig(top, skip, key, mat) {
  const parts = [], ids = new Map(), bones = [];
  top.traverse((o) => {
    if (!o.isMesh || skip.has(o)) return;
    const bone = o.material === strutMat ? o : o.parent; // the glider's lines are bare meshes that move themselves
    if (!ids.has(bone)) { ids.set(bone, bones.length); bones.push(bone); }
    parts.push([o, ids.get(bone)]);
  });
  if (!rigCache.has(key)) rigCache.set(key, [false, true].map((ink) => {
    const g = mergeGeometries(parts.filter(([o]) => !!o.userData.isInk === ink).map(([o, bone]) => {
      const g = o.geometry.clone(), n = g.attributes.position.count, bytes = (v) => { const a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) a.set(v, i * 4); return a; };
      if (ink) g.deleteAttribute('uv');
      else {
        if (o.material === strutMat) { // one flat colour, unlit
          const c = strutMat.color, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(col, i * 3);
          g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('surf', new THREE.BufferAttribute(bytes([0, 0, 255, 0]), 4, true));
        }
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(bytes([bone, 0, 0, 0]), 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(bytes([255, 0, 0, 0]), 4, true));
      return g;
    }), false);
    g.boundingSphere = new THREE.Sphere(new V3(0, 24, 0), 75); // roomy enough for every pose
    return g;
  }));
  for (const [o] of parts) if (o.material === strutMat) o.layers.disableAll(); else o.removeFromParent();
  const skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
  rigCache.get(key).forEach((g, ink) => {
    const m = new THREE.SkinnedMesh(g, skinnedTwin(ink ? INK_MAT : mat));
    m.bind(skeleton, new THREE.Matrix4()); m.boundingSphere = g.boundingSphere.clone();
    if (ink) m.userData.isInk = true; else m.receiveShadow = true;
    top.add(m);
  });
  return skeleton;
}
/** Both arms in one lit mesh and one outline mesh; each arm goes on bending its own half. Returns what to call after posing them. */
function joinArms(drv) {
  const lit = mergeGeometries(drv.arms.map((a) => a.geo), false), line = new THREE.BufferGeometry(), size = lit.attributes.position.array.length / 2;
  const meshes = drv.arms.map((a) => a.group.children.filter((o) => o.isMesh)), [skin, ink] = meshes[0];
  for (const k of ['position', 'normal']) drv.arms.forEach((a, i) => a.geo.setAttribute(k, new THREE.BufferAttribute(lit.attributes[k].array.subarray(i * size, (i + 1) * size), 3)));
  for (const k of ['position', 'normal', 'ink']) line.setAttribute(k, lit.attributes[k]);
  line.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(meshes.flatMap((m) => [...m[1].geometry.attributes.color.array])), 3)); line.setIndex(lit.index);
  for (const o of meshes.flat()) o.removeFromParent();
  const a = new THREE.Mesh(lit, skin.material), b = new THREE.Mesh(line, ink.material);
  a.receiveShadow = true; b.userData.isInk = true; a.frustumCulled = b.frustumCulled = false;
  drv.group.add(a, b);
  return () => { lit.attributes.position.needsUpdate = lit.attributes.normal.needsUpdate = true; };
}

/** buildKart(characterId, kartId, skinId) -> Group with userData.head and userData.body. rigged: few draw calls, for races (hand it back with freeKart). */
export function buildKart(characterId, kartId, skinId, rigged = false) {
  if (!KART_SPEC[kartId] && skinId === undefined) { skinId = kartId; kartId = 'buggy'; } // old (character, skin) form
  const ch = byId(CHARACTERS, characterId);
  const kart = byId(KARTS, kartId);
  const spec = KART_SPEC[kart.id];
  const skin = byId(SKINS, skinId);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const near = new THREE.Group(); // everything that is swapped for one simple mesh far away
  body.add(near);
  near.add(bakedGroup(kartBody(kart.id, skin), skin));

  // driver
  const drv = makeDriver(ch.id);
  drv.group.position.set(spec.hip[0], spec.hip[1], 0);
  near.add(drv.group);

  // steering wheel (the mittens follow its rim)
  const wheelOff = [spec.wheelOff[0], spec.wheelOff[1], 0];
  const swOuter = new THREE.Group();
  swOuter.position.set(spec.hip[0] + wheelOff[0], spec.hip[1] + wheelOff[1], 0);
  swOuter.quaternion.setFromUnitVectors(new V3(0, 0, 1), WAXIS);
  const steeringWheel = new THREE.Group();
  steeringWheel.add(bakedGroup(steeringBake(skin), skin));
  swOuter.add(steeringWheel);
  near.add(swOuter);

  // wheels
  const wheels = [];
  for (const w of spec.wheels) {
    for (const side of [1, -1]) {
      const pivot = new THREE.Group();
      pivot.position.set(w.x, w.r, side * w.z);
      const spin = new THREE.Group();
      const tyre = bakedGroup(wheelBake(w.r, w.w, skin), skin);
      if (side < 0) tyre.rotation.y = Math.PI; // hubcap outwards
      spin.add(tyre);
      pivot.add(spin);
      near.add(pivot);
      wheels.push({ pivot, spin, front: w.front, radius: w.r, x: w.x, z: w.z, side });
    }
  }

  // boost flames
  const flames = new THREE.Group();
  for (const e of spec.exhaust) {
    const f = new THREE.Mesh(flameGeo(e), flameMat);
    f.position.set(e[0], e[1], 0);
    flames.add(f);
  }
  flames.visible = false;
  body.add(flames);

  // water: swim ring, pontoon, propeller and fins
  const water = new THREE.Group();
  water.add(bakedGroup(waterBake(kart.id), SKIN0));
  const [rx, rz] = spec.ring;
  const prop = new THREE.Group();
  prop.position.set(-(rx + 3.2), 7.6, 0);
  prop.add(bakedGroup(propBake(), SKIN0));
  water.add(prop);
  const fins = [];
  for (const side of [1, -1]) {
    const fin = new THREE.Group();
    fin.position.set(-2, 4.6, side * (rz + 1.5));
    if (side < 0) fin.rotation.y = Math.PI;
    fin.add(bakedGroup(finBake(), SKIN0));
    water.add(fin);
    fins.push({ fin, side });
  }
  water.visible = false;
  body.add(water);

  // glider wing: five candy panels on thin lines
  const glider = new THREE.Group();
  const panels = wingBake().map((baked, i) => {
    const g = bakedGroup(baked, SKIN0);
    const pivot = new THREE.Group();
    pivot.add(g);
    glider.add(pivot);
    return { pivot, i };
  });
  const struts = [];
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(strutGeo, strutMat); glider.add(m); struts.push(m); }
  glider.visible = false;
  body.add(glider);

  // shield bubble
  const R = spec.shield, shield = new THREE.Group(), bubble = new THREE.Mesh(bubbleGeo, bubbleMat);
  bubble.scale.setScalar(R);
  bubble.renderOrder = 4;
  shield.add(bubble);
  shield.position.set(0, R * 0.78, 0);
  shield.visible = false;
  body.add(shield);

  // dizzy stars for spin-outs
  const dizzy = bakedGroup(dizzyBake(), SKIN0);
  dizzy.position.set(spec.hip[0] + HEAD_C[0], spec.hip[1] + HEAD_C[1] + 14, 0);
  dizzy.visible = false;
  body.add(dizzy);

  // soft shadow on the ground
  const shadow = new THREE.Mesh(shadowGeo, shadowMat(spec, skin));
  shadow.renderOrder = 1;
  root.add(shadow);

  let skeletons = [], armsMoved = null;
  if (rigged) {
    const arms = new Set(drv.arms.flatMap((a) => a.group.children.filter((o) => o.isMesh)));
    skeletons = [rig(near, arms, ['near', ch.id, kart.id, skin.id].join(), paintMaterial(skin)), rig(water, arms, 'water' + kart.id, paintMaterial(SKIN0)), rig(glider, arms, 'glider', paintMaterial(SKIN0))];
    drv.lids.visible = true; // blinks by scale
    armsMoved = joinArms(drv);
  }
  const outlines = [];
  root.traverse((o) => { if (o.userData.isInk) outlines.push(o); });
  const phase = (characterId.length * 1.7 + kart.id.length * 0.9) % 6.28;
  root.userData = {
    body, near, head: drv.head, driver: drv, wheels, steeringWheel, flames, water, prop, fins, glider, panels, struts, shield, dizzy,
    shadow, spec, ch, kart, skin, phase, wheelOff, wt: 0, at: 0, st: 0, headY: 0, lastS: 99,
    outlines, blink: phase % 3, rigged, skeletons, armsMoved,
  };
  poseKart(root, { speed: 0 }, 0, 0);
  root.traverse((o) => { if (!o.isSkinnedMesh) o.updateMatrixWorld = whenSeen; }); // skinned meshes have their own way of doing it
  return root;
}

/** Give back what only this kart holds on the graphics card. */
export function freeKart(model) { for (const s of model.userData.skeletons) s.dispose(); }

const _a = new V3(), _b = new V3(), _q = new THREE.Quaternion(), _up = new V3(0, 1, 0);
function aimStrut(m, from, to) {
  _a.copy(from); _b.copy(to).sub(_a);
  const len = _b.length();
  m.position.copy(_a);
  m.quaternion.setFromUnitVectors(_up, _b.divideScalar(len || 1));
  m.scale.set(1, len, 1);
}
const _f = new V3(), _g = new V3();

const farCache = new Map();
/** Snaps corners to a grid of `cell` units and drops the triangles that shrink to nothing; every corner keeps its own shading. */
function thin(g, cell) {
  const P = g.attributes.position.array, n = P.length / 3, ids = new Map(), at = new Int32Array(n), I = g.index?.array, T = I ? I.length : n, use = new Int32Array(n).fill(-1), from = [], idx = [];
  const q = (v) => Math.round(v / cell) + 512, slot = (i) => { if (use[i] < 0) { use[i] = from.length; from.push(i); } return use[i]; };
  for (let i = 0; i < n; i++) { const k = (q(P[i * 3]) * 1024 + q(P[i * 3 + 1])) * 1024 + q(P[i * 3 + 2]), first = ids.get(k); if (first === undefined) ids.set(k, i); at[i] = first ?? i; }
  for (let t = 0; t < T; t += 3) {
    const a = I ? I[t] : t, b = I ? I[t + 1] : t + 1, c = I ? I[t + 2] : t + 2;
    if (at[a] !== at[b] && at[b] !== at[c] && at[c] !== at[a]) idx.push(slot(a), slot(b), slot(c));
  }
  const out = new THREE.BufferGeometry();
  for (const [name, A] of Object.entries(g.attributes)) {
    const s = A.itemSize, src = A.array, d = new src.constructor(from.length * s), pos = name === 'position';
    for (let o = 0; o < from.length; o++) { const j = (pos ? at[from[o]] : from[o]) * s; for (let k = 0; k < s; k++) d[o * s + k] = src[j + k]; }
    out.setAttribute(name, new THREE.BufferAttribute(d, s, A.normalized));
  }
  return out.setIndex(idx);
}
/** The whole kart with its driver (and in water its swim ring) as one simpler mesh, frozen looking straight ahead, for when it is only a few dozen pixels tall. */
function farMesh(u, boat) {
  const key = [u.ch.id, u.kart.id, u.skin.id, boat].join();
  if (!farCache.has(key)) {
    const parts = [];
    const collect = (o, parent) => { // local transforms only, so it does not matter where the kart is right now
      if (!o.visible || o.userData.isInk) return;
      o.updateMatrix();
      const m = new THREE.Matrix4().multiplyMatrices(parent, o.matrix);
      if (o.isMesh) {
        const g = o.geometry.clone().applyMatrix4(m);
        g.deleteAttribute('ink');
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        parts.push(g);
      }
      for (const c of o.children) collect(c, m);
    };
    const fresh = buildKart(u.ch.id, u.kart.id, u.skin.id), v = fresh.userData; // eyes open, wheels straight
    if (boat) { poseKart(fresh, { speed: 0, mode: 'water' }, 0, 0); collect(v.water, new THREE.Matrix4()); }
    collect(v.near, new THREE.Matrix4());
    const g = thin(mergeGeometries(parts, false), 0.9);
    g.computeBoundingSphere();
    farCache.set(key, g);
  }
  const mesh = new THREE.Mesh(farCache.get(key), paintMaterial(u.skin));
  mesh.receiveShadow = true;
  return mesh;
}

/** Forget the merged shapes of last race's karts; there are hundreds of combinations. */
export function clearFar() { farCache.clear(); rigCache.clear(); }

/** Past the distance where outlines have thinned to nothing, a kart becomes one mesh: one for land and air, one for water (between the two it keeps its parts, as the wheels fold away). */
export function setDetail(model, dist) {
  const u = model.userData, far = !(dist >= INK_FAR) ? 0 : u.wt <= 0.02 ? 2 : u.wt >= 0.98 ? 3 : 1; // an unknown distance (first frame) counts as near
  if (u.far === far) return;
  u.far = far;
  u.farMesh ||= [];
  if (far > 1 && !u.farMesh[far]) { u.farMesh[far] = farMesh(u, far === 3); u.body.add(u.farMesh[far]); }
  for (const o of u.outlines) o.visible = !far;
  u.near.visible = far < 2;
  u.water.visible = u.wt > 0.02 && far !== 3;
  for (const k of [2, 3]) if (u.farMesh[k]) u.farMesh[k].visible = far === k;
}

/** Make the far version ahead of time, so nothing has to be built mid-race. */
export function prepareFar(model, boat) {
  const u = model.userData, wt = u.wt;
  setDetail(model, INK_FAR);
  if (boat) { u.wt = 1; setDetail(model, INK_FAR); u.wt = wt; }
  setDetail(model, 0);
}

/** How much of a kart is there: 0 gone .. 1 solid. Only a kart that is fading uses the dissolving materials. */
export function setFade(model, amount) {
  const u = model.userData, on = amount < 1;
  model.visible = amount > 0;
  if (on) (u.fade ||= { value: 1 }).value = amount;
  if (on === !!u.solid) return;
  if (!on) { for (const [mesh, mat] of u.solid) mesh.material = mat; u.solid = null; return; }
  u.solid = []; u.copies ||= new Map();
  model.traverse((o) => {
    if (!o.isMesh) return;
    const mat = o.material;
    if (!u.copies.has(mat)) u.copies.set(mat, fadingCopy(mat, u.fade));
    u.solid.push([o, mat]); o.material = u.copies.get(mat);
  });
}

/** Animate a kart model from simulation state (wheels, steering, lean, drift, water boat, glider, shield). */
export function poseKart(model, k, dt, time) {
  const u = model.userData;
  const spec = u.spec;
  const steer = k.steerVis || 0;
  const speed = k.speed || 0, sp = Math.abs(speed);
  const mode = k.mode || 'road';
  u.wt = approach(u.wt, mode === 'water' ? 1 : 0, 6, dt);
  u.at = approach(u.at, mode === 'air' ? 1 : 0, 3.2, dt);
  u.st = approach(u.st, k.shield ? 1 : 0, 9, dt);
  if (dt === 0) { u.wt = mode === 'water' ? 1 : 0; u.at = mode === 'air' ? 1 : 0; u.st = k.shield ? 1 : 0; }
  const wt = u.wt < 0.01 ? 0 : u.wt, at = u.at < 0.01 ? 0 : u.at, ph = u.phase;

  // wheels: roll, steer, fold away in water
  for (const w of u.wheels) {
    w.spin.rotation.z -= speed * dt / w.radius * (1 - 0.5 * at);
    if (w.front) w.pivot.rotation.y = -steer * 0.45;
    w.pivot.position.set(w.x, lerp(w.radius, 3.4, wt), w.side * w.z * lerp(1, 0.5, wt));
    w.pivot.rotation.x = w.side * wt * 1.3;
    w.pivot.visible = u.rigged || wt < 0.96;
    w.pivot.scale.setScalar(wt < 0.96 ? lerp(1, 0.55, wt) : 0);
  }

  // body bounce, lean, drift tilt, spin-out
  const bounce = sp > 20 ? Math.min(1, sp / 220) * 0.9 : 0;
  let y = Math.abs(Math.sin(time * 22 + ph)) * bounce;
  y += wt * (1.6 + Math.sin(time * 2.6 + ph) * 1.0);
  y += at * Math.sin(time * 1.6 + ph) * 2.4; // slow float on the wind
  u.body.position.y = y;
  const drift = k.drifting ? (k.driftDir || 0) : 0;
  // gliding: bank into turns like a hang glider and pitch with the climb / descent
  if (dt > 0) {
    const vz = (k.z - (u.prevZ ?? k.z)) / dt;
    u.vz = approach(u.vz || 0, mode === 'air' ? vz : 0, 4, dt);
  }
  u.prevZ = k.z || 0;
  u.bank = dt > 0 ? approach(u.bank || 0, at * steer * 0.42, 3, dt) : 0; // +x is forward, +z is right: positive roll dips the right side
  const pitch = at * clamp((u.vz || 0) / 700, -0.16, 0.22);
  u.body.rotation.x = -steer * 0.08 * (1 - at) - drift * 0.12 + wt * Math.sin(time * 1.9 + ph) * 0.05 + u.bank;
  u.body.rotation.z = wt * Math.cos(time * 2.3 + ph) * 0.035 + at * (0.05 + Math.sin(time * 1.4 + ph) * 0.025) + pitch + (k.boost > 0 ? 0.05 : 0);
  let yaw = drift * 0.35;
  if (k.spin > 0) yaw += k.spin * 14;
  u.body.rotation.y = -yaw;

  // driver: head turns into the turn, wheel turns, mittens follow the rim
  const look = clamp(-(steer * 0.55 + drift * 0.3), -0.85, 0.85);
  u.headY = dt > 0 ? approach(u.headY, look, 12, dt) : look;
  const d = u.driver;
  u.head.rotation.y = u.headY;
  u.head.rotation.z = Math.sin(time * 3 + ph) * 0.035 + (k.boost > 0 ? -0.1 : 0) - steer * 0.05;
  u.head.rotation.x = -steer * 0.06 + (sp > 20 ? Math.abs(Math.sin(time * 22 + ph)) * 0.01 : 0);
  // a quick blink every few seconds (eyes squeeze shut in a spin)
  u.blink -= dt;
  if (u.blink < -0.12) u.blink = 2.2 + ((ph * 7.3 + time * 1.7) % 2.6);
  const shut = u.blink < 0 || k.spin > 0;
  if (u.rigged) d.lids.scale.setScalar(shut ? 1 : 0); else d.lids.visible = shut;
  const s = steer * 0.9;
  u.steeringWheel.rotation.z = -s;
  if (model.visible && !(u.far > 1) && Math.abs(s - u.lastS) > (u.far ? 0.03 : 0.003)) {
    u.lastS = s;
    for (const arm of d.arms) poseArm(arm, handTarget(arm.side, s, u.wheelOff));
    u.armsMoved?.();
  }
  const gust = clamp(sp / 260, 0, 1);
  if (d.tail) {
    d.tail.rotation.y = Math.sin(time * 6 + ph) * (0.1 + 0.18 * gust) + steer * 0.2;
    d.tail.rotation.z = Math.sin(time * 4.3 + ph) * 0.05 + gust * 0.12;
  }
  d.scarfTail.rotation.z = -0.18 - gust * 0.5 + Math.sin(time * 9 + ph) * (0.05 + 0.1 * gust);
  d.scarfTail.rotation.y = Math.sin(time * 7 + ph) * (0.1 + 0.2 * gust) + steer * 0.2;
  for (const e of d.ears) {
    e.pivot.rotation.x = e.side * (0.2 + Math.sin(time * 5 + ph + e.side) * 0.04);
    e.pivot.rotation.z = -gust * 0.65 - 0.1 + Math.sin(time * 8 + ph) * 0.05 * (0.3 + gust);
  }

  // boost flames
  const fl = u.flames;
  fl.visible = k.boost > 0;
  if (fl.visible) for (const f of fl.children) f.scale.x = 25 * (0.88 + Math.sin(time * 60 + ph) * 0.12 + Math.sin(time * 37) * 0.08);

  // water boat
  u.water.visible = wt > 0.02 && u.far !== 3;
  if (u.water.visible) {
    u.water.scale.setScalar(Math.max(0.01, easeOutBack(wt)));
    u.prop.rotation.x += dt * (12 + sp * 0.1);
    for (const f of u.fins) f.fin.rotation.x = f.side * Math.sin(time * 4 + ph) * 0.25;
  }

  // glider wing unfolds above the kart
  u.glider.visible = at > 0.02;
  if (u.glider.visible) {
    const e = Math.max(0.001, easeOutBack(at)), H = 56;
    const R = 52;
    for (const p of u.panels) {
      const phi = (p.i - 2) * 0.27 * Math.min(1, e);
      p.pivot.position.set(-6, lerp(14, H, e) + R * (Math.cos(phi) - 1), R * Math.sin(phi));
      p.pivot.rotation.set(phi, 0, 0);
      p.pivot.scale.set(Math.min(1, e), Math.min(1, e), Math.min(1, e));
    }
    const hx = spec.hip[0], hy = spec.hip[1], [mx, my] = spec.mount;
    const top = lerp(14, H - 1.5, e);
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? -1 : 1;
      if (i < 2) _f.set(mx, my, side * 8); else _f.set(hx - 4, hy + 5, side * 11.5);
      _g.set(-7.5, top, side * (i < 2 ? 5.5 : 9.5));
      aimStrut(u.struts[i], _f, _g);
    }
  }

  // shield bubble
  u.shield.visible = u.st > 0.02;
  if (u.shield.visible) u.shield.scale.setScalar(Math.max(0.01, easeOutBack(Math.min(1, u.st))) * (1 + Math.sin(time * 5 + ph) * 0.025));

  // dizzy stars
  u.dizzy.visible = k.spin > 0;
  if (u.dizzy.visible) { u.dizzy.rotation.y = time * 5; u.dizzy.position.y = spec.hip[1] + HEAD_C[1] + 14 + Math.sin(time * 6) * 1.2; }

  // shadow stays on the ground (k.ground: its height) below a jumping kart; there is no ground under a glide
  const z = (k.z || 0) - (k.ground || 0);
  u.shadow.position.y = 0.9 - z;
  u.shadow.visible = wt < 0.5 && at < 0.98;
  const sh = (1 / (1 + z / 220)) * Math.max(0.01, 1 - at);
  u.shadow.scale.set(sh, Math.max(0.01, (1 - wt * 2) * (0.35 + 0.65 * sh)), sh);
}
