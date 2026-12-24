// Shading shared by every course: a soft hand-painted toon ramp with coloured shade, rim light, a faint brush
// grain, wind, cached sun shadows, plus the ground and water shaders. One set of uniforms (ENV) is
// retuned per course by setEnv(), so materials can be cached and reused between races.
import * as THREE from 'three';

// ------------------------------------------------------------------ noise texture (tileable)
// R: soft cloudy noise, G: bright web of cell borders (caustics, foam), B: fine grain, A: big round cells
function hash(x, y, s) { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
let _noise;
export function noiseTexture() {
  if (_noise) return _noise;
  const S = 256, d = new Uint8Array(S * S * 4), sm = (t) => t * t * (3 - 2 * t);
  const val = (x, y, per, s) => {
    const fx = x * per, fy = y * per, x0 = Math.floor(fx), y0 = Math.floor(fy), u = sm(fx - x0), v = sm(fy - y0), w = (a) => ((a % per) + per) % per;
    const a = hash(w(x0), w(y0), s), b = hash(w(x0 + 1), w(y0), s), c = hash(w(x0), w(y0 + 1), s), e = hash(w(x0 + 1), w(y0 + 1), s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v;
  };
  const cells = (x, y, per, s) => {
    const fx = x * per, fy = y * per, x0 = Math.floor(fx), y0 = Math.floor(fy); let f1 = 9, f2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = x0 + i, cy = y0 + j, wx = ((cx % per) + per) % per, wy = ((cy % per) + per) % per;
      const dx = cx + 0.15 + 0.7 * hash(wx, wy, s) - fx, dy = cy + 0.15 + 0.7 * hash(wx, wy, s + 9) - fy, q = Math.sqrt(dx * dx + dy * dy);
      if (q < f1) { f2 = f1; f1 = q; } else if (q < f2) f2 = q;
    }
    return [f1, f2 - f1];
  };
  for (let y = 0, o = 0; y < S; y++) for (let x = 0; x < S; x++, o += 4) {
    const u = x / S, v = y / S;
    const n = val(u, v, 4, 1) * 0.5 + val(u, v, 8, 2) * 0.27 + val(u, v, 16, 3) * 0.15 + val(u, v, 32, 4) * 0.08;
    const [, e] = cells(u, v, 7, 5), [f] = cells(u, v, 5, 21);
    d[o] = Math.max(0, Math.min(255, (n - 0.5) * 380 + 128));
    d[o + 1] = 255 * Math.pow(Math.max(0, 1 - e * 1.7), 2);
    d[o + 2] = 255 * (val(u, v, 64, 7) * 0.6 + hash(x, y, 8) * 0.4);
    d[o + 3] = 255 * Math.min(1, f);
  }
  _noise = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  _noise.wrapS = _noise.wrapT = THREE.RepeatWrapping;
  _noise.magFilter = THREE.LinearFilter; _noise.minFilter = THREE.LinearMipmapLinearFilter;
  _noise.generateMipmaps = true; _noise.needsUpdate = true;
  return _noise;
}

// ------------------------------------------------------------------ course-wide uniforms
export const ENV = {
  uTime: { value: 0 },
  uNoise: { value: null },
  uShade: { value: new THREE.Color('#8f86c4') }, // colour of the shaded side and of cast shadows (multiplies sunlight)
  uRim: { value: new THREE.Color('#ffffff') },
  uRimK: { value: 0.22 },
  uWind: { value: 1 },
};
export function setEnv(look) {
  ENV.uNoise.value = noiseTexture();
  ENV.uShade.value.set(look.shade || '#8f86c4');
  ENV.uRim.value.set(look.rim || '#fff6e6');
  ENV.uRimK.value = look.rimK ?? 0.22;
  ENV.uWind.value = look.wind ?? 1;
}

// ------------------------------------------------------------------ toon patch
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(
  /directLight\.color \*= (\( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^;]*);/,
  'gShadow = toonShadowFade( $1, vDirectionalShadowCoord[ i ].xyz );');
if (import.meta.env?.DEV && !LIGHTS.includes('gShadow =')) console.error('shade.js: three.js light chunk changed; cast shadows will look wrong');

const RAMP = `
  uniform vec3 uShade; float gShadow = 1.0;
  float toonShadowFade( float s, vec3 c ) { // cast shadows melt away towards the edge of the shadow map
    vec2 e = abs( c.xy - 0.5 ) * 2.0; return mix( s, 1.0, smoothstep( 0.8, 0.98, max( e.x, e.y ) ) );
  }
  vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
    float d = dot( normal, lightDirection );
    // two soft steps: shade -> half tone -> light, painted rather than banded
    float k = 0.62 * smoothstep( -0.12, 0.16, d ) + 0.38 * smoothstep( 0.30, 0.78, d );
    return mix( uShade, vec3( 1.0 ), min( k, gShadow ) );
  }`;

/**
 * Patches a MeshToonMaterial with the shared look. opts:
 *   grain  strength of the world-space brush variation (0..0.3)
 *   rim    rim-light multiplier (0 = off)
 *   leaf   billboard foliage: attributes `corner` (vec2 view-space offset) and `sway`
 *   ground world-mapped ground: needs opts.look.ground {a, b, c, detail, tile, k}; vertex colours tint it
 */
export function toonify(mat, opts = {}) {
  const { grain = 0.1, rim = 1, leaf = false, ground = null } = opts;
  const extra = ground ? {
    uGa: { value: new THREE.Color(ground.a) }, uGb: { value: new THREE.Color(ground.b) }, uGc: { value: new THREE.Color(ground.c || ground.b) },
    uDetail: { value: ground.detail }, uTile: { value: 1 / (ground.tile || 240) }, uDk: { value: ground.k ?? 1 },
  } : null;
  const own = { uGrain: { value: grain }, uRimM: { value: rim } }; // uniforms, so materials that differ only in strength share a program
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, ENV, own, extra || {});
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWPos;\nuniform float uTime; uniform float uWind;${leaf ? '\nattribute vec2 corner; attribute float sway;' : ''}`)
      .replace('#include <project_vertex>', `
        vec4 wp0 = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          wp0 = instanceMatrix * wp0;
        #endif
        wp0 = modelMatrix * wp0; vWPos = wp0.xyz;
        ${leaf ? `
        float wv = uTime * 1.7 + wp0.x * 0.013 + wp0.z * 0.011;
        vec3 wOff = vec3( sin( wv ) + 0.4 * sin( wv * 2.7 + 1.3 ), 0.25 * sin( wv * 1.9 ), cos( wv * 0.83 ) ) * sway * uWind;
        wp0.xyz += wOff;
        vec4 mvPosition = viewMatrix * wp0;
        mvPosition.xy += corner;
        gl_Position = projectionMatrix * mvPosition;` : '#include <project_vertex>'}`);
    let f = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWPos; uniform sampler2D uNoise; uniform vec3 uRim; uniform float uRimK, uGrain, uRimM;${ground ? '\nuniform vec3 uGa, uGb, uGc; uniform sampler2D uDetail; uniform float uTile, uDk;' : ''}`)
      .replace('#include <gradientmap_pars_fragment>', RAMP)
      .replace('#include <lights_fragment_begin>', LIGHTS);
    if (ground) f = f.replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec2 gp = vWPos.xz + vWPos.y * 0.35;
        float m1 = texture2D( uNoise, gp / 2100.0 ).r, m2 = texture2D( uNoise, vec2( gp.x * 0.8 + gp.y * 0.6, gp.y * 0.8 - gp.x * 0.6 ) / 760.0 + 0.37 ).r; // turned, so the noise lattice never shows
        float m = m1 * 0.62 + m2 * 0.38;
        vec3 g = mix( uGa, uGb, smoothstep( 0.44, 0.60, m ) );
        g = mix( g, uGc, smoothstep( 0.60, 0.72, m2 * 0.6 + ( 1.0 - m1 ) * 0.4 ) * 0.85 );
        // painted detail at two scales and angles, so the tile never reads as a grid
        vec3 d1 = texture2D( uDetail, gp * uTile ).rgb;
        vec3 d2 = texture2D( uDetail, vec2( gp.x * 0.8 - gp.y * 0.6, gp.x * 0.6 + gp.y * 0.8 ) * uTile * 0.37 ).rgb;
        g *= 1.0 + ( ( d1 - 0.5 ) * 1.0 + ( d2 - 0.5 ) * 0.8 ) * uDk;
        diffuseColor.rgb *= g;
      }`);
    else if (!leaf) f = f.replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec2 np = vWPos.xz + vWPos.y * vec2( 0.71, -0.53 );
        diffuseColor.rgb *= 1.0 + ( ( texture2D( uNoise, np / 190.0 ).r - 0.5 ) + ( texture2D( uNoise, np / 46.0 ).r - 0.5 ) * 0.5 ) * uGrain;
      }`);
    if (leaf) f = f.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;');
    f = f.replace('#include <opaque_fragment>', `
      { float fr = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) );
        outgoingLight += uRim * diffuseColor.rgb * ( smoothstep( 0.45, 1.0, fr ) * ( 0.55 + 0.45 * normal.y ) * uRimK * uRimM * ( 0.4 + 0.6 * gShadow ) ); }
      #include <opaque_fragment>`);
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => `dc:${leaf ? 'leaf' : ground ? 'ground' : 'paint'}`; // few kinds, so there is little to compile
  return mat;
}

/** Toon material with the shared look. */
export const paint = (params = {}, opts = {}) => toonify(new THREE.MeshToonMaterial(params), opts);

// ------------------------------------------------------------------ water
/**
 * Stylised water. look.water: {deep, light, foam}. opts:
 *   space 'world' (seas, pools: mapped by position) or 'uv' (rivers: uv must be in world units, v runs downstream)
 *   half  river half-width in uv units: draws lapping foam along both banks
 *   flow  units per second along v; scale: size of the ripple pattern; sparkle 0..1
 */
export function waterMaterial(water, { space = 'world', half = 0, flow = 0, scale = 1, sparkle = 1, opacity = 1, fog = true } = {}) {
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    deep: { value: new THREE.Color(water.deep) }, light: { value: new THREE.Color(water.light) }, foam: { value: new THREE.Color(water.foam || '#ffffff') },
    uHalf: { value: half }, uFlow: { value: flow }, uScale: { value: 1 / scale }, uSparkle: { value: sparkle }, uOpacity: { value: opacity },
  }]);
  uniforms.uTime = ENV.uTime; uniforms.uNoise = ENV.uNoise;
  return new THREE.ShaderMaterial({
    uniforms, fog, transparent: opacity < 1,
    vertexShader: `
      varying vec2 vP; varying vec3 vV;
      #include <fog_pars_vertex>
      void main() {
        vec4 w = modelMatrix * vec4( position, 1.0 );
        vP = ${space === 'uv' ? 'uv' : 'w.xz'};
        vec4 mvPosition = viewMatrix * w; vV = w.xyz - cameraPosition;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform vec3 deep, light, foam; uniform float uTime, uHalf, uFlow, uScale, uSparkle, uOpacity; uniform sampler2D uNoise;
      varying vec2 vP; varying vec3 vV;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec2 p = vP * uScale; p.y -= uTime * uFlow * uScale;
        float t = uTime;
        vec2 q = vec2( p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6 ); // a turned copy, so the noise lattice never shows
        vec2 warp = vec2( texture2D( uNoise, p / 610.0 + vec2( t * 0.012, -t * 0.009 ) ).r, texture2D( uNoise, q / 680.0 + vec2( -t * 0.008, t * 0.010 ) ).r ) - 0.5;
        float big = texture2D( uNoise, p / 1300.0 + warp * 0.12 + t * 0.004 ).r * 0.5 + texture2D( uNoise, q / 940.0 - t * 0.003 ).r * 0.5;
        float web = texture2D( uNoise, p / 430.0 + warp * 0.16 + vec2( t * 0.010, t * 0.006 ) ).g;
        float web2 = texture2D( uNoise, q / 700.0 - warp * 0.20 - vec2( t * 0.007, t * 0.011 ) ).g;
        float grazing = 1.0 - abs( normalize( vV ).y );
        vec3 c = mix( deep, light, smoothstep( 0.35, 0.75, big ) * 0.45 + grazing * grazing * 0.28 );
        float cau = smoothstep( 0.34, 0.70, web * 0.65 + web2 * 0.5 );
        c = mix( c, light, cau * 0.5 );
        c = mix( c, foam, smoothstep( 0.90, 1.30, web * 0.65 + web2 * 0.55 ) * 0.42 ); // only a soft brightening where ripples meet
        // glints: short thin dashes with soft ends, each lighting up and fading in its own time
        vec2 gc = p / vec2( 46.0, 17.0 ); gc.x += 0.5 * mod( floor( gc.y ), 2.0 ); vec2 gi = floor( gc ), gf = fract( gc ) - 0.5;
        float gr = fract( sin( dot( mod( gi, 512.0 ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ), gq = fract( gr * 57.0 );
        vec2 gd = ( gf - vec2( gr - 0.5, gq - 0.5 ) * vec2( 0.4, 0.5 ) ) * vec2( 46.0, 17.0 ) / vec2( 5.0 + 6.0 * gq, 0.9 );
        float sp = step( 0.84, gr ) * ( 1.0 - smoothstep( 0.1, 1.0, dot( gd, gd ) ) ) * smoothstep( 0.35, 1.0, sin( t * ( 0.9 + gq ) + gr * 300.0 ) );
        c = mix( c, foam, sp * uSparkle * 0.85 * ( 1.0 - smoothstep( 500.0, 1400.0, length( vV ) ) ) );
        if ( uHalf > 0.0 ) {
          float e = uHalf - abs( vP.x );
          float n = texture2D( uNoise, vec2( vP.y, sign( vP.x ) * 90.0 ) / 210.0 ).r;
          float lap = 9.0 + 9.0 * n + 3.0 * sin( t * 1.4 + vP.y * 0.02 );
          c = mix( c, light, ( 1.0 - smoothstep( 10.0, 62.0, e ) ) * 0.55 );
          c = mix( c, foam, 1.0 - smoothstep( lap - 2.5, lap, e ) );
          float ring = abs( e - lap - 11.0 - 4.0 * sin( t * 1.1 + vP.y * 0.016 ) );
          c = mix( c, foam, ( 1.0 - smoothstep( 1.2, 2.6, ring ) ) * smoothstep( 0.42, 0.55, n ) * 0.8 );
        }
        gl_FragColor = vec4( c, uOpacity );
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

/** Foam lapping at a shore: a ribbon with uv.x 0 (dry side) .. 1 (sea side) and uv.y in world units. */
export function shoreMaterial(color = '#ffffff') {
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { foam: { value: new THREE.Color(color) } }]);
  uniforms.uTime = ENV.uTime; uniforms.uNoise = ENV.uNoise;
  return new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vP;
      #include <fog_pars_vertex>
      void main() { vP = uv; vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 foam; uniform float uTime; uniform sampler2D uNoise; varying vec2 vP;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        float n = texture2D( uNoise, vec2( vP.y / 420.0, 0.31 ) ).r, n2 = texture2D( uNoise, vP * vec2( 0.5, 1.0 / 130.0 ) ).g;
        float a = 0.0;
        for ( int i = 0; i < 2; i ++ ) { // two wavelets rolling in and fading out
          float u = fract( uTime * 0.11 + float( i ) * 0.5 + n * 0.6 ), edge = mix( 0.95, 0.12, u ), d = vP.x - edge;
          a = max( a, smoothstep( -0.02, 0.02, d ) * ( 1.0 - smoothstep( 0.03, 0.30, d ) * ( 1.15 - n2 ) ) * smoothstep( 0.0, 0.25, u ) * ( 1.0 - smoothstep( 0.8, 1.0, u ) ) * ( 1.0 - smoothstep( 0.05, 0.34, d ) ) );
        }
        gl_FragColor = vec4( foam, a * 0.92 * ( 1.0 - smoothstep( 0.78, 0.98, vP.x ) ) );
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
