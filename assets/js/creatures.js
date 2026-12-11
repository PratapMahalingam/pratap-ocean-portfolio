// Creature builders for the descent: geometry, painted skin textures and physically based materials.
// Everything is generated in the browser (no downloads) except the silver school, which uses the CC0
// Barramundi Fish model (see assets/models/LICENSES.md).
//
// Conventions: fish face +x, y is up, z is lateral; a fish is about 1.66 units long.
// Every material goes through underwater(): per-channel light absorption with distance (red is lost first),
// caustic light on upper surfaces in the shallows, and a visibility fade.
import * as THREE from '../vendor/three/three.module.min.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/* ------------------------------------------------------------------ shared shader hooks */

export const SHARED = {
  uWater: { value: new THREE.Color() }, uFog: { value: 0.05 }, uTime: { value: 0 }, uCaustic: { value: 0 },
};
const COMMON_V = /* glsl */`
uniform float uTime;
varying vec3 vWPos;`;
const COMMON_F = /* glsl */`
uniform vec3 uWater; uniform float uFog, uTime, uCaustic, uVis;
varying vec3 vWPos;
float cz_n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  float a = fract(sin(dot(i, vec2(127.1,311.7)))*43758.5), b = fract(sin(dot(i+vec2(1,0), vec2(127.1,311.7)))*43758.5);
  float c = fract(sin(dot(i+vec2(0,1), vec2(127.1,311.7)))*43758.5), d = fract(sin(dot(i+vec2(1,1), vec2(127.1,311.7)))*43758.5);
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
float causticAt(vec3 w){
  vec2 p = w.xz*1.3 + w.y*0.35;
  float a = 1.0 - abs(cz_n(p*1.7 + vec2(uTime*0.25, uTime*0.11))*2.0 - 1.0);
  float b = 1.0 - abs(cz_n(p*2.6 - vec2(uTime*0.18, -uTime*0.2) + 7.0)*2.0 - 1.0);
  return pow(a, 6.0)*0.8 + pow(b, 8.0)*0.6; }`;
const WPOS_V = /* glsl */`
#ifdef USE_INSTANCING
  vWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
  vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif`;
// sunlight focused by the surface waves, on surfaces that face up
const CAUSTIC_F = /* glsl */`
  reflectedLight.directDiffuse *= 1.0 + uCaustic * causticAt(vWPos) * 1.6 * clamp(dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz) + 0.3, 0.0, 1.0);`;
// light from the creature travels through water: red goes first, then green; the water's own colour fills in
const ABSORB_F = /* glsl */`
{
  float dist = length(vWPos - cameraPosition);
  vec3 tr = exp(-dist * uFog * vec3(2.3, 1.0, 0.78));
  gl_FragColor.rgb = gl_FragColor.rgb * tr + uWater * (1.0 - tr);
  gl_FragColor.a *= uVis;
}`;

// Inject the underwater model into a built-in three.js material (keeps its PBR lighting and maps).
export function underwater(mat, o = {}) {
  const vis = o.vis || { value: 1 };
  mat.userData.vis = vis;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, SHARED, { uVis: vis }, o.uniforms || {});
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + COMMON_V + (o.vertexPre || ''))
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (o.normal || ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.vertex || ''))
      .replace('#include <project_vertex>', '#include <project_vertex>\n' + WPOS_V);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + COMMON_F + (o.fragPre || ''))
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + (o.fragColor || ''))
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + CAUSTIC_F)
      .replace('#include <dithering_fragment>', (o.fragEnd || '') + ABSORB_F + '\n#include <dithering_fragment>');
  };
  mat.customProgramCacheKey = () => (o.key || 'uw') + mat.type;
  return mat;
}

/* ------------------------------------------------------------------ fish: geometry */

// A fish described by its outline: upper and lower body edge, width, and its fins.
export const TANG = {
  x0: -0.58, x1: 0.66,
  top: t => 0.045 + 0.268 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.92)), 0.72) * (1 - 0.22 * ss(0.78, 1, t)),
  bot: t => 0.045 + 0.215 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.86)), 0.8),
  wid: t => 0.018 + 0.1 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.7),
  dorsal: [0.36, -0.52, x => 0.075 + 0.05 * Math.sin(Math.PI * clamp((0.36 - x) / 0.88))],
  anal: [0.06, -0.52, x => 0.06 + 0.035 * Math.sin(Math.PI * clamp((0.06 - x) / 0.58))],
  tail: { len: 0.40, half: 0.27, notch: 0.05 },
  pectoral: { x: 0.28, len: 0.22 },
  eye: [0.45, 0.075, 0.042],
};
export const LANTERN = {
  x0: -0.62, x1: 0.66,
  top: t => 0.03 + 0.135 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.7),
  bot: t => 0.03 + 0.125 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.75),
  wid: t => 0.015 + 0.075 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.7),
  dorsal: [0.05, -0.22, x => 0.07 * Math.sin(Math.PI * clamp((0.05 - x) / 0.27))],
  anal: [-0.12, -0.45, x => 0.05 * Math.sin(Math.PI * clamp((-0.12 - x) / 0.33))],
  tail: { len: 0.34, half: 0.2, notch: 0.12 },
  pectoral: { x: 0.36, len: 0.16 },
  eye: [0.5, 0.03, 0.06],
};
const U = x => (x + 1.02) / 1.72, V = y => (y + 0.48) / 0.96;   // side-on projection used for every texture

function bodyFrame(F, t) {
  const top = F.top(t), bot = F.bot(t);
  return { cy: (top - bot) / 2, rv: (top + bot) / 2, w: F.wid(t) };
}

export function fishGeometry(F, rings = 34, seg = 22) {
  const P = [], N = [], UV = [], FIN = [], I = [];
  const vert = (x, y, z, fin, u, v) => { P.push(x, y, z); UV.push(u ?? U(x), v ?? V(y)); FIN.push(fin); return P.length / 3 - 1; };
  // body: rings of a compressed oval, closed at the snout
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, x = F.x0 + (F.x1 - F.x0) * t, { cy, rv, w } = bodyFrame(F, t);
    const k = i === rings ? 0.02 : 1;
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      vert(x, cy + s * rv * k, c * w * k * (0.88 + 0.12 * c * c), 0);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
    const a = i * seg + j, b = i * seg + (j + 1) % seg, c = a + seg, e = b + seg;
    I.push(a, c, b, b, c, e);
  }
  const edgeY = (x, up) => { const t = clamp((x - F.x0) / (F.x1 - F.x0)); const f = bodyFrame(F, t); return f.cy + (up ? 1 : -1) * f.rv * 0.96; };
  // a fin grown from the body outline in rows, so it can bend smoothly
  const finSheet = ([xa, xb, h], up, id) => {
    const n = 18, rows = 3, base = P.length / 3;
    for (let k = 0; k <= n; k++) {
      const x = xa + (xb - xa) * (k / n), y0 = edgeY(x, up), hh = h(x);
      for (let r = 0; r <= rows; r++) vert(x - 0.03 * (r / rows) * (k / n), y0 + (up ? 1 : -1) * hh * (r / rows), 0, id);
    }
    for (let k = 0; k < n; k++) for (let r = 0; r < rows; r++) {
      const a = base + k * (rows + 1) + r, b = a + 1, c = a + rows + 1, e = c + 1;
      I.push(a, c, b, b, c, e);
    }
  };
  finSheet(F.dorsal, true, 1); finSheet(F.anal, false, 1);
  // caudal fin: a fan from the narrow tail stock out to a gently notched edge
  {
    const T = F.tail, n = 12, rows = 5, base = P.length / 3, xs = F.x0 + 0.02;
    for (let k = 0; k <= n; k++) {
      const q = k / n * 2 - 1;                                             // -1 bottom … 1 top
      const xe = xs - T.len + T.notch * (1 - q * q) + 0.04 * Math.abs(q);
      for (let r = 0; r <= rows; r++) {
        const f = r / rows;
        vert(xs + (xe - xs) * f, q * (0.04 + (T.half - 0.04) * Math.pow(f, 0.8)), 0, 2);
      }
    }
    for (let k = 0; k < n; k++) for (let r = 0; r < rows; r++) {
      const a = base + k * (rows + 1) + r, b = a + 1, c = a + rows + 1, e = c + 1;
      I.push(a, c, b, b, c, e);
    }
  }
  // pectoral fins: small fans behind the gill, angled back and out; their own corner of the texture
  for (const side of [1, -1]) {
    const Pc = F.pectoral, n = 5, rows = 3, base = P.length / 3;
    const tb = clamp((Pc.x - F.x0) / (F.x1 - F.x0)), fb = bodyFrame(F, tb);
    for (let k = 0; k <= n; k++) {
      const q = k / n;
      for (let r = 0; r <= rows; r++) {
        const f = r / rows;
        const x = Pc.x - Pc.len * f * (0.75 + 0.35 * q), y = fb.cy - fb.rv * 0.3 + (q - 0.5) * 0.07 * (1 + f) - 0.03 * f;
        const z = side * (fb.w * 0.9 + 0.07 * f);
        vert(x, y, z, 3, 0.92 + 0.07 * f, 0.02 + 0.1 * q);
      }
    }
    for (let k = 0; k < n; k++) for (let r = 0; r < rows; r++) {
      const a = base + k * (rows + 1) + r, b = a + 1, c = a + rows + 1, e = c + 1;
      I.push(a, c, b, b, c, e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  g.setAttribute('aFin', new THREE.Float32BufferAttribute(FIN, 1));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

/* ------------------------------------------------------------------ fish: painted skin */

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function hash2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// overlapping scale rows: a height field used for the normal map and to modulate colour
function scaleHeight(x, y, size) {
  const sx = x / size, sy = y / (size * 0.8);
  const row = Math.floor(sy), off = (row & 1) * 0.5, col = Math.floor(sx + off);
  const fx = sx + off - col - 0.5, fy = sy - row - 0.5;
  const d = Math.hypot(fx * 1.1, fy + 0.15);
  return clamp(1 - d * 1.4) * 0.9 + 0.1 * vnoise(x * 60, y * 60);
}

// Paints albedo (+alpha for fin membranes), roughness, a normal map from scale relief, and (optionally) emissive.
export function paintFish(F, kind, W = 512, H = 256) {
  const col = canvas(W, H), cx = col.getContext('2d'), img = cx.createImageData(W, H), A = img.data;
  const rough = canvas(W, H), rx = rough.getContext('2d'), rimg = rx.createImageData(W, H), R = rimg.data;
  const emis = kind === 'lantern' ? canvas(W, H) : null, eimg = emis ? emis.getContext('2d').createImageData(W, H) : null;
  const height = new Float32Array(W * H);
  const [ex, ey, er] = F.eye;
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const u = (px + 0.5) / W, v = 1 - (py + 0.5) / H, x = u * 1.72 - 1.02, y = v * 0.96 - 0.48;
    const i4 = (py * W + px) * 4;
    let r = 0, g = 0, b = 0, a = 255, ro = 0.45, h = 0;
    const t = (x - F.x0) / (F.x1 - F.x0);
    const inBodyX = t >= 0 && t <= 1;
    const f = inBodyX ? bodyFrame(F, t) : null;
    const yn = f ? (y - f.cy) / f.rv : 9;
    const n = vnoise(x * 18, y * 18) * 0.5 + vnoise(x * 50, y * 50) * 0.5;
    if (u > 0.9 && v < 0.15) {                                         // pectoral fin region
      const q = (u - 0.9) / 0.1;
      if (kind === 'tang') { r = 30 + 200 * ss(0.45, 0.95, q); g = 70 + 120 * ss(0.45, 0.95, q); b = 170 - 140 * ss(0.4, 0.9, q); }
      else { r = 120; g = 140; b = 160; }
      a = 205 - 60 * q; ro = 0.6; h = 0.5 + 0.5 * Math.sin(v * 220);
    } else if (inBodyX && Math.abs(yn) <= 1.02) {                      // body
      const sc = scaleHeight(x, y, kind === 'tang' ? 0.011 : 0.01);
      h = sc;
      if (kind === 'tang') {
        // royal blue, deeper on the back, paler toward the belly
        const up = ss(-0.9, 0.9, yn);
        r = 22 + 30 * (1 - up); g = 78 + 50 * (1 - up) - 20 * up; b = 196 + 30 * (1 - up) - 30 * up;
        // the black "palette" marking: an arch from the eye along the back, a loop that encloses a blue patch
        const arch = 0.38 + 0.26 * Math.sin(Math.PI * clamp((t - 0.06) / 0.86));
        const archBand = 1 - ss(0.10, 0.17, Math.abs(yn - arch)) ;
        const lx = (t - 0.42) / 0.24, ly = (yn + 0.02) / 0.42, ld = Math.hypot(lx, ly);
        const loop = (1 - ss(0.16, 0.26, Math.abs(ld - 1))) * ss(0.0, 0.05, 0.72 - t);
        const tailBlack = (1 - ss(0.0, 0.2, t)) * ss(-0.3, 0.2, yn);   // the marking runs out to the tail stock
        const eyeBar = (1 - ss(0.0, 0.06, Math.abs(yn - 0.22))) * ss(0.70, 0.76, t) * (1 - ss(0.86, 0.9, t));
        let k = Math.max(archBand * ss(0.04, 0.1, t) * (1 - ss(0.86, 0.92, t)), loop, tailBlack * 0.9, eyeBar);
        k = clamp(k + (n - 0.5) * 0.25);
        r = r * (1 - k) + 6 * k; g = g * (1 - k) + 10 * k; b = b * (1 - k) + 22 * k;
        // the snout and lips a little paler
        const sn = ss(0.9, 1.0, t); r += 30 * sn; g += 30 * sn; b += 10 * sn;
        ro = 0.38 + 0.12 * k;
      } else {
        // lanternfish: dark back, bright silvery flanks
        const up = ss(-0.4, 0.9, yn);
        r = 150 - 125 * up; g = 165 - 135 * up; b = 185 - 140 * up;
        ro = 0.28 + 0.2 * up;
      }
      const shade = 0.88 + 0.16 * sc + (n - 0.5) * 0.08;
      r *= shade; g *= shade; b *= shade;
      // the eye: a dark pupil, a ring, and a glassy roughness
      const ed = Math.hypot(x - ex, y - ey);
      if (ed < er) {
        const ring = ss(er * 0.55, er * 0.7, ed);
        if (kind === 'tang') { r = 8 + 40 * ring; g = 10 + 60 * ring; b = 18 + 110 * ring; }
        else { r = 8 + 100 * ring; g = 10 + 110 * ring; b = 14 + 120 * ring; }
        if (ed > er * 0.92) { r *= 0.4; g *= 0.4; b *= 0.4; }
        ro = 0.06; h = 1 - ed / er;
      }
    } else if (x < F.x0 + 0.03 && Math.abs(y) < F.tail.half + 0.04) {     // tail
      const f2 = clamp((F.x0 - x) / F.tail.len), edge = Math.abs(y) / (0.04 + (F.tail.half - 0.04) * Math.pow(Math.max(f2, 0.05), 0.8));
      if (kind === 'tang') {
        const yellow = ss(0.05, 0.3, f2);
        r = 30 + 215 * yellow; g = 60 + 140 * yellow; b = 160 - 135 * yellow;
        const margin = ss(0.62, 0.82, edge) * ss(0.15, 0.4, f2);                  // black upper and lower margins
        r *= 1 - margin * 0.92; g *= 1 - margin * 0.92; b *= 1 - margin * 0.9;
      } else { r = 70; g = 85; b = 100; }
      const rays = 0.5 + 0.5 * Math.sin(Math.atan2(y, -x - 0.5) * 90);
      r *= 0.9 + 0.1 * rays; g *= 0.9 + 0.1 * rays; b *= 0.9 + 0.1 * rays;
      a = 235 - 40 * ss(0.7, 1, f2); ro = 0.55; h = rays * 0.4;
    } else {                                                              // dorsal and anal fins
      const up = y > 0;
      const tt = clamp(t), fb = bodyFrame(F, tt), base = fb.cy + (up ? 1 : -1) * fb.rv;
      const d = Math.abs(y - base);
      if (kind === 'tang') {
        r = 10; g = 22; b = 60;
        const blueLine = 1 - ss(0.0, 0.012, Math.abs(d - 0.05));                  // a fine blue line inside the dark edge
        r += 30 * blueLine; g += 80 * blueLine; b += 150 * blueLine;
      } else { r = 50; g = 60; b = 75; }
      const rays = 0.5 + 0.5 * Math.sin(x * 160);
      r *= 0.85 + 0.25 * rays; g *= 0.85 + 0.25 * rays; b *= 0.85 + 0.25 * rays;
      a = 220; ro = 0.6; h = rays * 0.35;
    }
    A[i4] = clamp(r, 0, 255); A[i4 + 1] = clamp(g, 0, 255); A[i4 + 2] = clamp(b, 0, 255); A[i4 + 3] = a;
    R[i4] = 0; R[i4 + 1] = Math.round(ro * 255); R[i4 + 2] = 0; R[i4 + 3] = 255;
    height[py * W + px] = h;
    if (eimg) {
      // photophores: rows of small light organs along the lower flank and belly, and one by the eye
      let e = 0;
      if (inBodyX && Math.abs(yn) < 1) {
        for (const row of [-0.55, -0.82]) {
          const sp = 0.055, xx = ((x + 10) % sp) / sp - 0.5;
          const dd = Math.hypot(xx * sp, (yn - row) * f.rv);
          e = Math.max(e, 1 - ss(0.006, 0.013, dd));
        }
        e *= ss(0.05, 0.12, t) * (1 - ss(0.88, 0.94, t));
        e = Math.max(e, 1 - ss(0.012, 0.022, Math.hypot(x - (ex - 0.02), y - (ey - er - 0.02))));
      }
      const E = eimg.data; E[i4] = 70 * e; E[i4 + 1] = 210 * e; E[i4 + 2] = 255 * e; E[i4 + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0); rx.putImageData(rimg, 0, 0);
  if (eimg) emis.getContext('2d').putImageData(eimg, 0, 0);
  // normal map from the height field
  const nm = canvas(W, H), nctx = nm.getContext('2d'), nimg = nctx.createImageData(W, H), Nd = nimg.data;
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const hL = height[py * W + Math.max(0, px - 1)], hR = height[py * W + Math.min(W - 1, px + 1)];
    const hU = height[Math.max(0, py - 1) * W + px], hD = height[Math.min(H - 1, py + 1) * W + px];
    let nx = (hL - hR) * 1.4, ny = (hD - hU) * 1.4, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i4 = (py * W + px) * 4; Nd[i4] = (nx * 0.5 + 0.5) * 255; Nd[i4 + 1] = (ny * 0.5 + 0.5) * 255; Nd[i4 + 2] = (nz * 0.5 + 0.5) * 255; Nd[i4 + 3] = 255;
  }
  nctx.putImageData(nimg, 0, 0);
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  return { map: tex(col, true), roughnessMap: tex(rough), normalMap: tex(nm), emissiveMap: emis ? tex(emis, true) : null };
}

/* ------------------------------------------------------------------ fish: swimming */

// Body wave travelling to the tail, a curve into turns, pectoral fins sculling. Normals follow the wave.
const FISH_PRE = /* glsl */`
attribute float aFin;
attribute vec4 aState;      // phase, behind-content dim, sonar light, turn curvature
uniform float uAmp, uWave, uHead;
varying float vDim, vLit;
float tw(float x){ float t = clamp((uHead - x) / 1.66, 0.0, 1.0); return 0.012 + 0.15 * t * t; }
float tw_d(float x){ float t = clamp((uHead - x) / 1.66, 0.0, 1.0); return -0.3 * t / 1.66; }
`;
const FISH_NORMAL = /* glsl */`
  {
    float ph = aState.x, x = position.x;
    float s = sin(ph - x * uWave), c = cos(ph - x * uWave);
    float dz = (c * -uWave * tw(x) + s * tw_d(x)) * uAmp + 2.0 * aState.w * x;
    objectNormal.x -= dz * objectNormal.z;
    objectNormal = normalize(objectNormal);
  }`;
const FISH_VERTEX = /* glsl */`
  {
    float ph = aState.x, x = position.x;
    transformed.z += sin(ph - x * uWave) * tw(x) * uAmp + aState.w * x * x;
    if (aFin > 2.5) {                       // pectoral fins: a sculling stroke about their base
      float d = clamp((0.3 - x) / 0.24, 0.0, 1.0);
      transformed.z += sign(position.z) * (0.5 + 0.5 * sin(ph * 1.35 + 1.2)) * 0.06 * d;
      transformed.y += sin(ph * 1.35) * 0.02 * d;
    }
    vDim = aState.y; vLit = aState.z;
  }`;
const FISH_END = /* glsl */`
  gl_FragColor.rgb += vec3(0.45, 1.0, 0.92) * vLit * 0.6;
  gl_FragColor.a *= 1.0 - vDim * 0.94;   // behind the reading a fish all but disappears`;
const FISH_FRAGPRE = `varying float vDim, vLit;`;

export function fishMaterial(skin, o = {}) {
  const m = new THREE.MeshStandardMaterial({
    map: skin.map, roughnessMap: skin.roughnessMap, normalMap: skin.normalMap, normalScale: new THREE.Vector2(0.2, 0.2),
    roughness: 1, metalness: o.metalness ?? 0.12, side: THREE.DoubleSide, transparent: true, alphaTest: 0.05,
    emissiveMap: skin.emissiveMap || null, emissive: skin.emissiveMap ? new THREE.Color(1, 1, 1) : new THREE.Color(0, 0, 0),
    envMapIntensity: o.env ?? 0.7,
  });
  const u = { uAmp: { value: 1 }, uWave: { value: o.wave ?? 4.2 }, uHead: { value: o.head ?? 0.66 } };
  underwater(m, { key: 'fish' + (o.key || ''), vis: o.vis, uniforms: u, vertexPre: FISH_PRE, normal: FISH_NORMAL, vertex: FISH_VERTEX, fragPre: FISH_FRAGPRE, fragEnd: FISH_END });
  m.userData.u = u;
  return m;
}

/* ------------------------------------------------------------------ manta ray */

// Two surfaces (back and belly) over a swept, diamond planform with a thicker body; head fins rolled forward.
export function mantaGeometry(NS = 64, NC = 22) {
  const P = [], UV = [], SIDE = [], I = [];
  const lead = s => 0.50 - 0.62 * Math.pow(s, 1.35) + 0.05 * Math.exp(-Math.pow(s / 0.09, 2));
  const chord = s => 1.08 * (1 - Math.pow(s, 1.45)) + 0.035;
  const thick = (s, v) => 0.17 * Math.pow(Math.max(0, 1 - s * 2.1), 1.6) * Math.pow(Math.sin(Math.PI * clamp(v * 0.95 + 0.03)), 0.7) + 0.012 * (1 - s);
  for (const side of [1, -1]) {
    const base = P.length / 3;
    for (let i = 0; i <= NS; i++) {
      const q = i / NS * 2 - 1, s = Math.pow(Math.abs(q), 1.0), z = q * 2.05;
      // trailing edge sweeps back toward the pointed tips
      const tipSweep = -0.22 * Math.pow(s, 3);
      for (let j = 0; j <= NC; j++) {
        const v = j / NC, x = lead(s) - chord(s) * v + tipSweep * v;
        P.push(x, side * thick(s, v), z); UV.push(x, z); SIDE.push(side);
      }
    }
    for (let i = 0; i < NS; i++) for (let j = 0; j < NC; j++) {
      const a = base + i * (NC + 1) + j, b = a + 1, c = a + NC + 1, e = c + 1;
      if (side > 0) I.push(a, b, c, b, e, c); else I.push(a, c, b, b, c, e);
    }
  }
  // cephalic fins: two short rolled scrolls either side of the mouth
  for (const s of [1, -1]) {
    const base = P.length / 3, n = 10, m = 6;
    for (let k = 0; k <= n; k++) {
      const f = k / n;
      for (let r = 0; r <= m; r++) {
        const a = (r / m) * Math.PI * 1.4;
        const rad = 0.045 * (1 - f * 0.4);
        P.push(0.52 + f * 0.22, Math.cos(a) * rad - 0.01, s * (0.17 + Math.sin(a) * rad * 0.8)); UV.push(0.6, s * 0.17); SIDE.push(2);
      }
    }
    for (let k = 0; k < n; k++) for (let r = 0; r < m; r++) {
      const a = base + k * (m + 1) + r, b = a + 1, c = a + m + 1, e = c + 1;
      I.push(a, c, b, b, c, e);
    }
  }
  // whip-like tail
  { const base = P.length / 3, n = 14;
    for (let k = 0; k <= n; k++) { const f = k / n, x = -0.5 - f * 1.3, r = 0.03 * (1 - f) + 0.003;
      P.push(x, r, 0, x, -r * 0.5, r, x, -r * 0.5, -r); UV.push(x, 0, x, 0, x, 0); SIDE.push(3, 3, 3); }
    for (let k = 0; k < n; k++) for (let j = 0; j < 3; j++) { const a = base + k * 3 + j, b = base + k * 3 + (j + 1) % 3; I.push(a, a + 3, b, b, a + 3, b + 3); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  g.setAttribute('aSide', new THREE.Float32BufferAttribute(SIDE, 1));
  g.setIndex(I); g.computeVertexNormals();
  return g;
}
export function mantaMaterial(vis) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.0, side: THREE.DoubleSide, transparent: true, envMapIntensity: 0.6 });
  const u = { uFlap: { value: 1 } };
  const pre = /* glsl */`
attribute float aSide;
uniform float uFlap;
varying vec2 vPlan; varying float vSideV;
// the wing stroke: a wave travelling out along the span, with the wing pitching as it goes
float flapY(vec2 q){
  float s = clamp(abs(q.y) / 2.05, 0.0, 1.0), w = uTime * 0.85 - s * 2.0;
  return (0.62 * pow(s, 1.65) * sin(w) + 0.16 * s * (q.x + 0.1 - 0.35 * s) * cos(w)) * uFlap;
}`;
  underwater(m, {
    key: 'manta', vis, uniforms: u, vertexPre: pre,
    normal: /* glsl */`
  if (aSide < 1.5 && aSide > -1.5) {
    vec2 q = position.xz; float e = 0.02;
    float dx = (flapY(q + vec2(e, 0.0)) - flapY(q - vec2(e, 0.0))) / (2.0 * e);
    float dz = (flapY(q + vec2(0.0, e)) - flapY(q - vec2(0.0, e))) / (2.0 * e);
    objectNormal = normalize(objectNormal + vec3(-dx, 0.0, -dz) * sign(objectNormal.y) * abs(objectNormal.y));
  }`,
    vertex: /* glsl */`
  { float s = clamp(abs(position.z) / 2.05, 0.0, 1.0);
    transformed.y += flapY(position.xz);
    if (aSide > 2.5) transformed.z += sin(uTime * 1.1 + position.x * 2.5) * 0.05 * (-0.5 - position.x);
    vPlan = position.xz; vSideV = aSide; }`,
    fragPre: `varying vec2 vPlan; varying float vSideV;`,
    fragColor: /* glsl */`
  {
    float s = clamp(abs(vPlan.y) / 2.05, 0.0, 1.0);
    float n = cz_n(vPlan * 9.0) * 0.5 + cz_n(vPlan * 23.0) * 0.5;
    vec3 c;
    if (vSideV > 0.5 && vSideV < 1.5) {
      // back: near-black with pale chevrons on the shoulders, lighter toward the wing tips
      vec3 back = mix(vec3(0.035, 0.045, 0.055), vec3(0.09, 0.11, 0.12), s * 0.8 + n * 0.25);
      float chev = smoothstep(0.08, 0.0, abs(vPlan.x - 0.12 + abs(vPlan.y) * 0.55 - 0.12) - 0.07) * smoothstep(0.08, 0.2, abs(vPlan.y)) * smoothstep(0.7, 0.45, abs(vPlan.y));
      c = mix(back, vec3(0.70, 0.72, 0.70), chev * 0.85);
    } else if (vSideV < 0.0) {
      // belly: white, dark trailing edges and tips, a few dark spots, gill slits and the mouth
      c = vec3(0.86, 0.88, 0.86) * (0.94 + 0.06 * n);
      c = mix(c, vec3(0.13, 0.15, 0.17), smoothstep(0.65, 0.92, s));
      float te = smoothstep(-0.18, -0.42, vPlan.x - 0.18 * s);
      c = mix(c, vec3(0.20, 0.22, 0.24), te * 0.75 * smoothstep(0.1, 0.4, s));
      float spots = smoothstep(0.78, 0.84, cz_n(vPlan * vec2(7.0, 6.0) + 3.0)) * smoothstep(0.35, 0.1, abs(vPlan.y)) * step(vPlan.x, 0.25);
      c = mix(c, vec3(0.12, 0.13, 0.15), spots * 0.8);
      float gills = step(0.18, abs(vPlan.y)) * step(abs(vPlan.y), 0.34) * smoothstep(0.012, 0.0, abs(fract((vPlan.x - 0.05) * 14.0) - 0.5) * 0.071) * step(-0.12, vPlan.x) * step(vPlan.x, 0.25);
      c = mix(c, vec3(0.30, 0.30, 0.32), gills * 0.6);
      c = mix(c, vec3(0.05, 0.05, 0.06), smoothstep(0.03, 0.0, abs(vPlan.x - 0.47)) * step(abs(vPlan.y), 0.16));
    } else {
      c = vec3(0.10, 0.11, 0.12);
    }
    diffuseColor.rgb = c;
  }`,
  });
  m.userData.u = u;
  return m;
}

/* ------------------------------------------------------------------ sea turtle */

// carapace scute pattern painted once: vertebral and costal plates with radiating streaks, dark seams
function paintCarapace(W = 512) {
  const c = canvas(W, W), x = c.getContext('2d'), img = x.createImageData(W, W), D = img.data;
  const seeds = [];
  for (let k = 0; k < 5; k++) seeds.push([0.62 - k * 0.28, 0]);                            // vertebral row
  for (const s of [1, -1]) for (let k = 0; k < 4; k++) seeds.push([0.5 - k * 0.3, s * 0.36]); // costal rows
  for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; seeds.push([Math.cos(a) * 0.9 - 0.05, Math.sin(a) * 0.64]); } // marginals
  for (let py = 0; py < W; py++) for (let px = 0; px < W; px++) {
    const X = (px / W) * 2 - 1, Y = (py / W) * 2 - 1;
    let d1 = 9, d2 = 9, b = 0;
    for (let k = 0; k < seeds.length; k++) {
      const dx = X - seeds[k][0], dy = (Y - seeds[k][1]) * 1.15, d = Math.hypot(dx, dy);
      if (d < d1) { d2 = d1; d1 = d; b = k; } else if (d < d2) d2 = d;
    }
    const seam = 1 - ss(0.0, 0.012, d2 - d1);
    const [sx, sy] = seeds[b];
    const ang = Math.atan2(Y - sy, X - sx);
    const streak = 0.5 + 0.5 * Math.sin(ang * 9 + vnoise(X * 6, Y * 6) * 5);
    const n = vnoise(X * 14, Y * 14);
    const tone = 0.75 + 0.5 * vnoise(sx * 9 + 3, sy * 9 + 7), edge = ss(0.0, 0.2, d2 - d1);   // each plate its own shade, darker at its centre
    const mott = vnoise(X * 5, Y * 5), fine = vnoise(X * 40, Y * 40);
    let r = (70 + 14 * streak + 30 * mott + 10 * fine) * tone * (0.85 + 0.15 * edge), g = (58 + 10 * streak + 22 * mott + 8 * fine) * tone * (0.85 + 0.15 * edge), bl = (34 + 6 * streak + 8 * mott) * tone;
    r *= 1 - seam * 0.45; g *= 1 - seam * 0.45; bl *= 1 - seam * 0.4;
    const i4 = (py * W + px) * 4; D[i4] = r; D[i4 + 1] = g; D[i4 + 2] = bl; D[i4 + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function turtleGeometry(detail = 1) {
  const P = [], UV = [], PART = [], PIV = [], I = [];
  const add = (geo, part, pivot) => {
    const base = P.length / 3, pa = geo.attributes.position, uv = geo.attributes.uv;
    for (let k = 0; k < pa.count; k++) {
      P.push(pa.getX(k), pa.getY(k), pa.getZ(k)); UV.push(uv ? uv.getX(k) : 0, uv ? uv.getY(k) : 0);
      PART.push(part); PIV.push(...pivot);
    }
    const idx = geo.index.array; for (let k = 0; k < idx.length; k++) I.push(base + idx[k]);
  };
  // shell: a teardrop planform, domed above, nearly flat below, with a slightly flared margin
  const shell = (top) => {
    const nu = Math.round(48 * detail), nv = Math.round(20 * detail), g = new THREE.BufferGeometry(), p = [], uv = [], ix = [];
    for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) {
      const r = i / nv, a = j / nu * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const ax = ca > 0 ? 0.92 : 1.05, X = ca * r * ax - 0.05, Z = sa * r * 0.70 * (1 - 0.12 * ca);
      const dome = top ? 0.30 * Math.pow(Math.max(0, 1 - r * r), 0.62) + 0.02 * (1 - r) * Math.sin(a * 6) * 0 : -0.07 * Math.pow(Math.max(0, 1 - r * r), 0.5);
      const flare = top ? 0.015 * ss(0.85, 1, r) : 0;
      p.push(X, dome + flare, Z); uv.push((X + 1) / 2, (Z + 1) / 2);
    }
    for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) {
      const a = i * (nu + 1) + j, b = a + 1, c = a + nu + 1, e = c + 1;
      if (top) ix.push(a, b, c, b, e, c); else ix.push(a, c, b, b, c, e);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    return g;
  };
  add(shell(true), 0, [0, 0, 0]); add(shell(false), 1, [0, 0, 0]);
  // head and neck: a smooth tapered form with a short beak
  {
    const g = new THREE.SphereGeometry(1, Math.round(24 * detail), Math.round(16 * detail)), pa = g.attributes.position;
    for (let k = 0; k < pa.count; k++) {
      let x = pa.getX(k), y = pa.getY(k), z = pa.getZ(k);
      const f = (x + 1) / 2;                                     // 0 neck … 1 beak
      const taper = 1 - 0.45 * Math.pow(f, 2.2);
      pa.setXYZ(k, 0.88 + x * 0.30, y * 0.135 * taper + 0.02 + 0.03 * f, z * 0.15 * taper);
    }
    add(g, 2, [0.85, 0.02, 0]);
  }
  // flippers: long wing-like fronts, short rounded rears (a flattened, curved blade)
  const flipper = (len, chord, sweep, side) => {
    const n = Math.round(16 * detail), m = 8, g = new THREE.BufferGeometry(), p = [], uv = [], ix = [];
    for (const face of [1, -1]) {
      const base = p.length / 3;
      for (let i = 0; i <= n; i++) {
        const f = i / n, c = chord * (1 - Math.pow(f, 1.6) * 0.85) * (0.7 + 0.3 * Math.sin(Math.PI * Math.min(1, f * 1.4)));
        for (let j = 0; j <= m; j++) {
          const v = j / m;
          const x = -sweep * f * f - c * (v - 0.25), z = side * len * f, y = face * 0.022 * (1 - f * 0.7) * Math.sin(Math.PI * v);
          p.push(x, y, z); uv.push(f, v);
        }
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const a = base + i * (m + 1) + j, b = a + 1, c = a + m + 1, e = c + 1;
        if ((face > 0) === (side > 0)) ix.push(a, b, c, b, e, c); else ix.push(a, c, b, b, c, e);
      }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    return g;
  };
  for (const side of [1, -1]) {
    const f = flipper(1.05, 0.30, 0.45, side); f.translate(0.45, -0.03, side * 0.48); add(f, side > 0 ? 3 : 4, [0.45, -0.03, side * 0.48]);
    const r = flipper(0.36, 0.22, 0.10, side); r.rotateY(side * 0.9); r.translate(-0.78, -0.04, side * 0.36); add(r, side > 0 ? 5 : 6, [-0.78, -0.04, side * 0.36]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(PART, 1));
  g.setAttribute('aPivot', new THREE.Float32BufferAttribute(PIV, 3));
  g.setIndex(I); g.computeVertexNormals();
  return g;
}
export function turtleMaterial(vis) {
  const m = new THREE.MeshStandardMaterial({ map: paintCarapace(), roughness: 0.55, metalness: 0.0, side: THREE.DoubleSide, transparent: true, envMapIntensity: 0.6 });
  const pre = /* glsl */`
attribute float aPart; attribute vec3 aPivot;
uniform float uStroke;
varying float vPart; varying vec3 vLoc;
mat3 rotX(float a){ float c = cos(a), s = sin(a); return mat3(1,0,0, 0,c,s, 0,-s,c); }
mat3 rotY(float a){ float c = cos(a), s = sin(a); return mat3(c,0,-s, 0,1,0, s,0,c); }
mat3 rotZ(float a){ float c = cos(a), s = sin(a); return mat3(c,s,0, -s,c,0, 0,0,1); }
// the stroke: front flippers sweep down and back like wings, then feather and recover; rear flippers steer
mat3 limb(){
  float ph = uTime * uStroke;
  if (aPart > 2.5 && aPart < 4.5){
    float side = aPart < 3.5 ? 1.0 : -1.0;
    return rotY(side * (0.25 + 0.38 * sin(ph - 1.57))) * rotX(side * (0.12 + 0.62 * sin(ph))) * rotZ(-0.45 * cos(ph) * side * side);
  }
  if (aPart > 4.5){ float side = aPart < 5.5 ? 1.0 : -1.0; return rotY(side * 0.25 * sin(ph * 0.5 + 0.8)) * rotX(side * 0.12 * sin(ph * 0.5)); }
  if (aPart > 1.5 && aPart < 2.5) return rotZ(0.05 * sin(ph * 0.5)) * rotY(0.06 * sin(ph * 0.25));
  return mat3(1.0);
}`;
  underwater(m, {
    key: 'turtle', vis, uniforms: { uStroke: { value: 1.05 } }, vertexPre: pre,
    normal: `objectNormal = limb() * objectNormal;`,
    vertex: `transformed = aPivot + limb() * (position - aPivot); vPart = aPart; vLoc = position;`,
    fragPre: /* glsl */`
varying float vPart; varying vec3 vLoc;
vec2 th2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
float tcells(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(x, y); vec2 o = th2(i + g);
    float d = length(g + o - f); if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return d2 - d1; }`,
    fragColor: /* glsl */`
  if (vPart > 0.5) {
    // skin: dark polygonal scales with pale seams (the plastron is a plain pale cream)
    float sc = vPart > 1.5 && vPart < 2.5 ? 26.0 : 16.0;
    float seam = smoothstep(0.06, 0.0, tcells(vLoc.xz * sc + vLoc.y * 7.0));
    vec3 skin = mix(vec3(0.11, 0.09, 0.06), vec3(0.30, 0.27, 0.19), seam * 0.8) * (0.85 + 0.3 * cz_n(vLoc.xz * 6.0));
    if (vPart < 1.5) skin = vec3(0.46, 0.42, 0.30) * (0.9 + 0.1 * cz_n(vLoc.xz * 12.0));
    // the eye
    if (vPart > 1.5 && vPart < 2.5){ float e = length(vec2(vLoc.x - 1.02, abs(vLoc.z) - 0.085)) ; if (e < 0.03 && vLoc.y > 0.0) skin = vec3(0.02); }
    diffuseColor.rgb = skin;
  }`,
  });
  return m;
}

/* ------------------------------------------------------------------ silver school: CC0 model */

// Barramundi Fish (Khronos glTF sample assets, CC0 1.0, Microsoft 2017). Re-oriented to face +x and scaled to
// the same length as the procedural fish, so the same swimming shader drives it.
export async function loadBarramundi(url) {
  const { GLTFLoader } = await import('../vendor/three/addons/GLTFLoader.js');
  const gltf = await new GLTFLoader().loadAsync(url);
  let mesh = null; gltf.scene.traverse(o => { if (o.isMesh && !mesh) mesh = o; });
  if (!mesh) throw new Error('no mesh');
  const g = mesh.geometry.clone();
  g.applyMatrix4(mesh.matrixWorld);
  g.computeBoundingBox();
  const bb = g.boundingBox, len = bb.max.z - bb.min.z;
  g.translate(0, -(bb.max.y + bb.min.y) / 2, -(bb.max.z + bb.min.z) / 2);
  g.rotateY(Math.PI / 2);                          // its head is at +z: turn it to +x
  g.scale(1.66 / len, 1.66 / len, 1.66 / len);
  g.setAttribute('aFin', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  const src = mesh.material;
  return { geometry: g, skin: { map: src.map, roughnessMap: src.roughnessMap || src.metalnessMap, normalMap: src.normalMap, emissiveMap: null } };
}
