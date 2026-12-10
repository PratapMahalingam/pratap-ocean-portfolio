// Marine life for the descent. Everything here is procedural (no downloaded models or textures):
// geometry is built in code and animated in vertex shaders, so it costs a few draw calls and no network.
//
//   blue school    the signature: a flock (boids) of blue fish that follows the visitor from the shallows
//                  to the deep, turns luminous in the dark, swirls around the cursor and scatters from a tap
//   silver school  a second, farther flock in the Exploration
//   manta, turtle  occasional slow crossings in the Exploration
//   jellyfish      translucent, pulsing, in the Deep
//   whale          a rare distant silhouette in the twilight and the Deep
//   kelp           swaying fronds at the edges of the shallows
//
// Creatures keep out of the reading: every few frames the visible text, charts and buttons are measured and
// fish are steered out of those rectangles; any fish still behind content is faded.
import * as THREE from '../vendor/three/three.module.min.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rnd = (a, b) => a + Math.random() * (b - a);
const TAN = Math.tan(THREE.MathUtils.degToRad(55 / 2));

// biome weights, kept in step with the water shader in descent.js
export function biomes(d) {
  const wS = 1 - ss(0.28, 0.42, d);
  const wT = ss(0.28, 0.42, d) * (1 - ss(0.50, 0.60, d));
  const wM = ss(0.50, 0.60, d) * (1 - ss(0.90, 0.975, d));
  const wA = ss(0.90, 0.975, d);
  return { wS, wT, wM, wA };
}
// the open-water colour at mid-screen, so fog melts creatures into the same water the shader draws
function waterColour(d, warm, out) {
  const { wS, wT, wM, wA } = biomes(d);
  let r = 0.09 * wS + 0.025 * wT + 0.004 * wM + 0.006 * wA;
  let g = 0.40 * wS + 0.12 * wT + 0.018 * wM + 0.026 * wA;
  let b = 0.43 * wS + 0.22 * wT + 0.035 * wM + 0.040 * wA;
  const l = warm * 0.75; r += (0.07 - r) * l; g += (0.33 - g) * l; b += (0.38 - b) * l;
  const m = 0.5 + 0.85 * 0.55 * (1 - d * 0.6);
  return out.setRGB(r * m, g * m, b * m);
}

/* ---------------------------------------------------------------- geometry */

// A body of revolution along +x with an elliptical cross-section. profile(t) gives the half-height at
// t (0 = tail end, 1 = snout); width = height * flat. Returns arrays to merge with fins.
function body(x0, x1, rings, seg, profile, flat) {
  const P = [], X = [], F = [], I = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, x = x0 + (x1 - x0) * t, h = profile(t);
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      P.push(x, Math.sin(a) * h, Math.cos(a) * h * flat); X.push(x); F.push(0);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
    const a = i * seg + j, b = i * seg + (j + 1) % seg, c = a + seg, e = b + seg;
    I.push(a, c, b, b, c, e);
  }
  return { P, X, F, I };
}
function addTris(g, pts, fin = 1) {   // flat triangles: [[x,y,z],...] in threes
  const base = g.P.length / 3;
  pts.forEach(p => { g.P.push(p[0], p[1], p[2]); g.X.push(p[0]); g.F.push(fin); });
  for (let k = 0; k < pts.length; k++) g.I.push(base + k);
}
function finStrip(g, xa, xb, yOf, hOf, n, sign) {   // a fin rising from the body outline
  for (let k = 0; k < n; k++) {
    const u0 = k / n, u1 = (k + 1) / n;
    const xa0 = xa + (xb - xa) * u0, xa1 = xa + (xb - xa) * u1;
    const y0 = yOf(xa0), y1 = yOf(xa1), h0 = hOf(u0) * sign, h1 = hOf(u1) * sign;
    addTris(g, [[xa0, y0, 0], [xa1, y1, 0], [xa1, y1 + h1, 0], [xa0, y0, 0], [xa1, y1 + h1, 0], [xa0, y0 + h0, 0]]);
  }
}
function toGeometry(g, extra) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(g.P, 3));
  geo.setAttribute('aX', new THREE.Float32BufferAttribute(g.X, 1));
  geo.setAttribute('aFin', new THREE.Float32BufferAttribute(g.F, 1));
  if (extra) for (const k in extra) geo.setAttribute(k, new THREE.Float32BufferAttribute(extra[k], 1));
  geo.setIndex(g.I);
  geo.computeVertexNormals();
  return geo;
}

// a deep-bodied reef fish, about 1.6 units long, snout at +x
function fishGeometry() {
  const prof = t => 0.03 + 0.29 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.85)), 0.85);
  const g = body(-0.62, 0.66, 18, 12, prof, 0.36);
  const top = x => prof((x + 0.62) / 1.28) * 0.97;
  // forked tail
  addTris(g, [[-0.60, 0.04, 0], [-1.00, 0.30, 0], [-0.86, 0.0, 0], [-0.60, -0.04, 0], [-0.86, 0.0, 0], [-1.00, -0.30, 0],
              [-0.60, 0.04, 0], [-0.86, 0.0, 0], [-0.60, -0.04, 0]]);
  finStrip(g, 0.30, -0.50, top, u => 0.11 * Math.sin(Math.PI * Math.pow(u, 0.7)) + 0.015, 8, 1);     // dorsal
  finStrip(g, -0.05, -0.50, x => -top(x), u => 0.08 * Math.sin(Math.PI * u) + 0.01, 6, -1);          // anal
  // pectoral fins, angled back from behind the gill on each side
  for (const s of [1, -1]) addTris(g, [[0.30, -0.02, 0.09 * s], [0.08, -0.10, 0.17 * s], [0.12, 0.04, 0.15 * s]]);
  return toGeometry(g);
}

// a humpback-like whale, about 16 units long, flukes horizontal
function whaleGeometry() {
  const prof = t => 0.12 + 0.95 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 1.1);
  const g = body(-7, 7, 22, 12, prof, 1.05);
  for (const s of [1, -1]) {   // long pectoral fins and the flukes, in the horizontal plane
    addTris(g, [[3.0, -0.5, 0.8 * s], [-1.6, -1.6, 5.2 * s], [1.6, -0.6, 0.9 * s]]);
    addTris(g, [[-6.8, 0, 0.2 * s], [-9.0, 0.1, 3.0 * s], [-8.2, 0, 0.3 * s]]);
  }
  return toGeometry(g);
}

// a manta seen from above: a swept wing grid in the x-z plane, nose at +x
function mantaGeometry() {
  const P = [], X = [], F = [], S = [], I = [];
  const NS = 28, NC = 8;
  for (let i = 0; i <= NS; i++) {
    const u = i / NS * 2 - 1, s = Math.abs(u);
    const lead = 0.55 - 0.55 * Math.pow(s, 1.25) + 0.16 * Math.exp(-Math.pow((s - 0.11) / 0.05, 2));
    const chord = 1.05 * (1 - Math.pow(s, 1.7)) + 0.05;
    for (let j = 0; j <= NC; j++) {
      const v = j / NC, x = lead - chord * v;
      P.push(x, 0.12 * Math.pow(1 - s, 2.2) * Math.sin(Math.PI * v), u * 2.0);
      X.push(x); F.push(0); S.push(s);
    }
  }
  for (let i = 0; i < NS; i++) for (let j = 0; j < NC; j++) {
    const a = i * (NC + 1) + j, b = a + 1, c = a + NC + 1, e = c + 1;
    I.push(a, b, c, b, e, c);
  }
  const base = P.length / 3;   // the thin tail
  P.push(-0.45, 0.02, 0.04, -0.45, 0.02, -0.04, -1.6, 0.0, 0.0); X.push(-0.45, -0.45, -1.6); F.push(1, 1, 1); S.push(0, 0, 0);
  I.push(base, base + 1, base + 2);
  return toGeometry({ P, X, F, I }, { aSpan: S });
}

// a sea turtle from ellipsoids: shell, head and four flippers (aPart says which, for the flipper stroke)
function turtleGeometry() {
  const parts = [
    // [part, scale xyz, offset xyz, rotY]
    [0, [0.95, 0.30, 0.72], [0, 0.02, 0], 0], [0, [0.92, 0.14, 0.68], [0, -0.06, 0], 0],
    [1, [0.30, 0.17, 0.19], [1.05, 0.0, 0], 0],
    [2, [0.62, 0.035, 0.19], [0.55, -0.04, 0.95], -0.75], [3, [0.62, 0.035, 0.19], [0.55, -0.04, -0.95], 0.75],
    [4, [0.28, 0.03, 0.13], [-0.75, -0.05, 0.48], 0.6], [5, [0.28, 0.03, 0.13], [-0.75, -0.05, -0.48], -0.6],
  ];
  const P = [], X = [], F = [], R = [], I = [];
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  for (const [part, sc, off, ry] of parts) {
    const sph = new THREE.SphereGeometry(1, 14, 9);
    m.makeRotationY(ry).premultiply(new THREE.Matrix4().makeTranslation(off[0], off[1], off[2]));
    m.multiply(new THREE.Matrix4().makeScale(sc[0], sc[1], sc[2]));
    const pa = sph.attributes.position, base = P.length / 3;
    for (let k = 0; k < pa.count; k++) {
      v.fromBufferAttribute(pa, k).applyMatrix4(m);
      P.push(v.x, v.y, v.z); X.push(v.x); F.push(part === 0 ? 0 : 1); R.push(part);
    }
    for (const k of sph.index.array) I.push(base + k);
  }
  return toGeometry({ P, X, F, I }, { aPart: R });
}

/* ---------------------------------------------------------------- shaders */

const FOG = /* glsl */`
uniform vec3 uWater; uniform float uFog, uVis;
vec3 fogged(vec3 c, vec3 wp){ return mix(c, uWater, 1.0 - exp(-length(wp - cameraPosition) * uFog)); }`;

const FISH_V = /* glsl */`
attribute float aX, aFin;
attribute vec3 aState;        // swim phase, behind-content dim, sonar light
uniform float uAmp;
varying vec3 vN, vL, vW; varying float vFin, vDim, vLit;
void main(){
  vec3 p = position;
  float tail = clamp((0.66 - aX) / 1.66, 0.0, 1.0);
  p.z += sin(aState.x - aX * 4.2) * (0.015 + 0.17 * tail * tail) * uAmp;
  vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
  vW = wp.xyz; vL = position; vFin = aFin; vDim = aState.y; vLit = aState.z;
  vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const FISH_F = /* glsl */`
precision highp float;
${FOG}
uniform vec3 uBack, uBody, uBelly, uFinC, uLight, uGlowC;
uniform float uGlow, uShallow, uTime, uEyeX;
varying vec3 vN, vL, vW; varying float vFin, vDim, vLit;
void main(){
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 V = normalize(cameraPosition - vW);
  float yN = clamp(vL.y / 0.32 * 0.5 + 0.5, 0.0, 1.0);
  vec3 base = mix(uBelly, uBody, smoothstep(0.18, 0.55, yN));
  base = mix(base, uBack, smoothstep(0.68, 0.98, yN));
  // a dark sweep along the upper flank and a finer lateral line
  float sweep = smoothstep(0.035, 0.0, abs(vL.y - (0.10 + 0.10 * sin((vL.x + 0.25) * 2.6)))) * smoothstep(-0.55, -0.1, vL.x) * smoothstep(0.55, 0.2, vL.x);
  base = mix(base, uBack * 0.3, sweep * 0.4 * (1.0 - vFin));
  // fins darker and slightly translucent-looking; only the tail tips carry the gold
  vec3 finC = mix(uBack * 0.75, uFinC, smoothstep(-0.70, -0.95, vL.x) * 0.75);
  base = mix(base, finC, vFin);
  float eye = smoothstep(0.034, 0.024, length(vL.xy - vec2(uEyeX, 0.05)));
  base = mix(base, vec3(0.02, 0.03, 0.04), eye * (1.0 - vFin));
  float diff = 0.42 + 0.58 * max(dot(n, normalize(vec3(0.25, 1.0, 0.35))), 0.0);
  float rim = pow(1.0 - abs(dot(n, V)), 3.0);
  vec3 H = normalize(normalize(vec3(0.25, 1.0, 0.35)) + V);
  float spec = pow(max(dot(n, H), 0.0), 40.0) * (1.0 - vFin) * 0.5;
  // dappled sunlight on the flanks in the shallows
  float dap = pow(max(0.0, sin(vW.x * 4.1 + uTime * 1.3) * sin(vW.y * 3.6 - uTime * 1.05 + vW.z)), 3.0);
  vec3 col = base * uLight * (diff + dap * uShallow * 0.6) + uLight * (spec + rim * 0.22);
  // the deep: the school turns luminous, light along the edges and the lateral line
  float line = smoothstep(0.02, 0.0, abs(vL.y - 0.02 - 0.05 * sin(vL.x * 3.0))) * step(-0.55, vL.x) * (1.0 - vFin);
  col += uGlowC * (0.16 + rim * 1.6 + line * 1.1 + vFin * 0.25) * uGlow;
  col += vec3(0.45, 1.0, 0.92) * vLit * 0.9;
  col = fogged(col, vW);
  gl_FragColor = vec4(col, uVis * (1.0 - vDim * 0.62));
}`;

const MANTA_V = /* glsl */`
attribute float aX, aFin, aSpan;
uniform float uTime, uFlap;
varying vec3 vN, vW, vL; varying float vSpan;
void main(){
  vec3 p = position;
  float s = aSpan;
  // the wing stroke travels out along the span and back along the chord
  p.y += sin(uTime * 0.9 - s * 2.3 + aX * 0.8) * 0.55 * pow(s, 1.5) * uFlap;
  p.y += sin(uTime * 1.6 - aX * 3.0) * 0.06 * aFin;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vW = wp.xyz; vL = position; vSpan = s;
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const MANTA_F = /* glsl */`
precision highp float;
${FOG}
uniform vec3 uLight;
varying vec3 vN, vW, vL; varying float vSpan;
void main(){
  vec3 n = normalize(vN);
  vec3 nn = gl_FrontFacing ? n : -n;
  // dark above with pale shoulder patches; white below
  float pale = smoothstep(0.35, 0.0, length(vec2(vL.x - 0.05, abs(vL.z) - 0.55) * vec2(1.8, 1.0)));
  vec3 back = mix(vec3(0.05, 0.07, 0.09), vec3(0.30, 0.34, 0.36), pale * 0.55);
  // white belly with a dark margin along the wingtips and trailing edge, and a dark mouth bar
  vec3 belly = mix(vec3(0.86, 0.89, 0.88), vec3(0.16, 0.19, 0.22), smoothstep(0.62, 0.95, vSpan));
  belly = mix(belly, vec3(0.16, 0.19, 0.22), smoothstep(-0.25, -0.5, vL.x - 0.4 * vSpan) * 0.7);
  belly = mix(belly, vec3(0.10, 0.12, 0.14), smoothstep(0.06, 0.0, abs(vL.x - 0.52)) * step(abs(vL.z), 0.25));
  vec3 base = gl_FrontFacing ? back : belly;
  float diff = 0.45 + 0.55 * max(dot(nn, vec3(0.0, 1.0, 0.0)), 0.0);
  vec3 col = fogged(base * uLight * diff, vW);
  gl_FragColor = vec4(col, uVis);
}`;

const TURTLE_V = /* glsl */`
attribute float aX, aFin, aPart;
uniform float uTime;
varying vec3 vN, vW, vL; varying float vPart;
void main(){
  vec3 p = position;
  // front flippers row like wings; rear flippers steer gently
  if (aPart > 1.5){
    float front = aPart < 3.5 ? 1.0 : 0.0;
    float side = mod(aPart, 2.0) < 0.5 ? 1.0 : -1.0;
    vec3 pivot = front > 0.5 ? vec3(0.55, -0.04, 0.32 * side) : vec3(-0.6, -0.05, 0.25 * side);
    float a = front > 0.5 ? sin(uTime * 1.1) * 0.55 : sin(uTime * 1.1 + 1.5) * 0.2;
    vec3 q = p - pivot;
    float c = cos(a), s = sin(a);
    q.yz = vec2(c * q.y - s * q.z * side, s * q.y * side + c * q.z);
    p = pivot + q;
  }
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vW = wp.xyz; vL = position; vPart = aPart;
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const TURTLE_F = /* glsl */`
precision highp float;
${FOG}
uniform vec3 uLight;
varying vec3 vN, vW, vL; varying float vPart;
vec2 h2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
float cells(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(x, y); vec2 o = h2(i + g);
    float d = length(g + o - f); if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return d2 - d1; }
void main(){
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 skin = vec3(0.34, 0.33, 0.24);
  vec3 base = skin;
  if (vPart < 0.5){
    float seam = smoothstep(0.06, 0.0, cells(vL.xz * 2.4));
    vec3 shell = mix(vec3(0.24, 0.20, 0.13), vec3(0.36, 0.31, 0.19), cells(vL.xz * 2.4 + 3.0));
    base = vL.y > -0.02 ? mix(shell, vec3(0.08, 0.06, 0.04), seam * 0.8) : vec3(0.70, 0.64, 0.46);
  } else {
    base = mix(skin, vec3(0.12, 0.11, 0.08), smoothstep(0.08, 0.0, cells(vL.xz * 9.0)) * 0.6);
  }
  float diff = 0.40 + 0.60 * max(dot(n, normalize(vec3(0.2, 1.0, 0.3))), 0.0);
  gl_FragColor = vec4(fogged(base * uLight * diff, vW), uVis);
}`;

const WHALE_V = /* glsl */`
attribute float aX, aFin;
uniform float uTime;
varying vec3 vW; varying float vY;
void main(){
  vec3 p = position;
  float tail = clamp((-aX - 1.0) / 8.0, 0.0, 1.0);
  p.y += sin(uTime * 0.55 - aX * 0.25) * 0.9 * tail * tail;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vW = wp.xyz; vY = normal.y;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const WHALE_F = /* glsl */`
precision highp float;
${FOG}
varying vec3 vW; varying float vY;
void main(){
  vec3 c = mix(vec3(0.004, 0.012, 0.02), vec3(0.03, 0.07, 0.10), smoothstep(-0.5, 1.0, vY));
  gl_FragColor = vec4(fogged(c, vW), uVis);
}`;

const JELLY_BELL_V = /* glsl */`
uniform float uTime, uSeed;
varying vec3 vN, vW, vL; varying float vRim;
void main(){
  vec3 p = position;
  float rim = clamp(1.0 - p.y, 0.0, 1.0);                 // 0 at the crown, 1 at the margin
  float pulse = pow(0.5 + 0.5 * sin(uTime * 1.25 + uSeed * 6.0), 2.0);
  p.xz *= 1.0 - pulse * 0.16 * smoothstep(0.2, 1.0, rim);
  p.y *= 1.0 + pulse * 0.10;
  p.y -= 0.18 * rim * rim;                                  // a flared margin
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vW = wp.xyz; vL = position; vRim = rim;
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const JELLY_BELL_F = /* glsl */`
precision highp float;
${FOG}
uniform float uTime, uSeed; uniform vec3 uTint;
varying vec3 vN, vW, vL; varying float vRim;
void main(){
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 V = normalize(cameraPosition - vW);
  float fres = pow(1.0 - abs(dot(n, V)), 2.2);
  float az = atan(vL.z, vL.x);
  float canals = pow(abs(cos(az * 4.0)), 60.0) * smoothstep(0.05, 0.6, vRim);
  float gonad = smoothstep(0.10, 0.0, abs(length(vL.xz) - 0.32) - 0.03) * pow(abs(cos(az * 2.0)), 3.0) * step(0.55, vL.y);
  float margin = smoothstep(0.85, 1.0, vRim) * (0.6 + 0.4 * sin(az * 24.0 + uTime * 2.0));
  float shimmer = 0.7 + 0.3 * sin(uTime * 2.2 + vL.y * 9.0 + uSeed * 5.0);
  vec3 c = uTint * (0.16 + fres * 1.2 + canals * 0.45 + margin * 0.8) * shimmer + vec3(0.9, 0.6, 0.95) * gonad * 0.45;
  float a = (0.16 + fres * 0.75 + canals * 0.3 + gonad * 0.35 + margin * 0.5) * uVis;
  // bioluminescent light of its own: fog dims it far less than reflected light
  gl_FragColor = vec4(mix(c, fogged(c, vW), 0.4), a);
}`;
const JELLY_TENT_V = /* glsl */`
attribute float aT, aA, aL;
uniform float uTime, uSeed, uR;
varying float vT; varying vec3 vW;
void main(){
  float pulse = pow(0.5 + 0.5 * sin(uTime * 1.25 + uSeed * 6.0 - aT * 2.5), 2.0);
  float r = uR * (1.0 - pulse * 0.16) * (1.0 - aT * 0.35 * (1.0 - aL));
  vec3 p = vec3(cos(aA) * r, -0.15 - aT * (aL > 0.5 ? 3.8 : 1.6), sin(aA) * r);
  p.x += sin(uTime * 0.7 + aT * 5.0 + aA * 3.0 + uSeed) * 0.22 * aT;
  p.z += cos(uTime * 0.6 + aT * 4.0 + aA * 2.0) * 0.18 * aT;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vW = wp.xyz; vT = aT;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const JELLY_TENT_F = /* glsl */`
precision highp float;
${FOG}
uniform vec3 uTint;
varying float vT; varying vec3 vW;
void main(){ gl_FragColor = vec4(mix(uTint, fogged(uTint, vW), 0.4), (1.0 - vT) * 0.6 * uVis); }`;

const KELP_V = /* glsl */`
attribute float aSeed;
uniform float uTime;
varying float vY, vS, vX; varying vec3 vW;
void main(){
  vec3 p = position;                       // a ribbon 0..1 tall
  float y = p.y;
  p.x *= 0.6 + 0.4 * sin(y * 18.0 + aSeed * 9.0) * (1.0 - y * 0.6);
  p.x += sin(uTime * 0.5 + aSeed * 6.3 + y * 1.6) * 0.20 * pow(y, 1.4) + sin(uTime * 1.3 + y * 6.0 + aSeed) * 0.02;
  vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
  vW = wp.xyz; vY = y; vS = aSeed; vX = position.x;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const KELP_F = /* glsl */`
precision highp float;
${FOG}
uniform vec3 uLight;
varying float vY, vS, vX; varying vec3 vW;
void main(){
  vec3 c = mix(vec3(0.05, 0.12, 0.08), vec3(0.22, 0.30, 0.14), vY) * uLight;
  c += vec3(0.25, 0.35, 0.15) * smoothstep(0.04, 0.0, abs(vX)) * 0.25;   // the midrib catches light
  gl_FragColor = vec4(fogged(c, vW), uVis * smoothstep(1.0, 0.85, vY));
}`;

/* ---------------------------------------------------------------- the flock */

class School {
  constructor(n, opts) {
    this.max = n; this.n = n; this.o = opts;
    this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.dir = new Float32Array(n * 3);
    this.size = new Float32Array(n); this.phase = new Float32Array(n); this.dim = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const z = rnd(opts.z0, opts.z1);
      this.pos.set([rnd(-3, 3), rnd(-1.5, 1.5), z], i * 3);
      const a = rnd(0, Math.PI * 2); this.vel.set([Math.cos(a), rnd(-0.2, 0.2), Math.sin(a) * 0.2], i * 3);
      this.dir.set([1, 0, 0], i * 3);
      this.size[i] = opts.size * rnd(0.82, 1.18); this.phase[i] = rnd(0, 6.28);
    }
    const geo = fishGeometry();
    this.state = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); this.state.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aState', this.state);
    this.mat = new THREE.ShaderMaterial({ vertexShader: FISH_V, fragmentShader: FISH_F, uniforms: opts.uniforms,
      side: THREE.DoubleSide, transparent: true });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.goal = [0, 0, (opts.z0 + opts.z1) / 2];
    this.dash = 0;
  }
  setCount(n) { this.n = Math.min(this.max, n); this.mesh.count = this.n; }
  // world half-extents of the view at distance D
  step(dt, ctx) {
    const { pos, vel, dir, n, o } = this;
    const R2 = o.neigh * o.neigh, S2 = o.sep * o.sep;
    const maxV = o.speed * (1 + this.dash * 1.2), minV = o.speed * 0.45;
    const ar = ctx.aspect;
    for (let i = 0; i < n; i++) {
      const ix = i * 3, px = pos[ix], py = pos[ix + 1], pz = pos[ix + 2];
      let cx = 0, cy = 0, cz = 0, ax = 0, ay = 0, az = 0, sx = 0, sy = 0, sz = 0, k = 0;
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const jx = j * 3, dx = pos[jx] - px, dy = pos[jx + 1] - py, dz = pos[jx + 2] - pz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < R2) {
          k++; cx += dx; cy += dy; cz += dz; ax += vel[jx]; ay += vel[jx + 1]; az += vel[jx + 2];
          if (d2 < S2) { const w = 1 / (d2 + 0.01); sx -= dx * w; sy -= dy * w; sz -= dz * w; }
        }
      }
      let fx = 0, fy = 0, fz = 0;
      if (k) {
        fx += cx / k * o.coh + (ax / k - vel[ix]) * o.ali + sx * o.sepW;
        fy += cy / k * o.coh + (ay / k - vel[ix + 1]) * o.ali + sy * o.sepW;
        fz += cz / k * o.coh + (az / k - vel[ix + 2]) * o.ali + sz * o.sepW;
      }
      // seek the wandering goal
      fx += (this.goal[0] - px) * o.seek; fy += (this.goal[1] - py) * o.seek; fz += (this.goal[2] - pz) * o.seek * 0.5;
      // stay inside the view at this depth
      const D = -pz, hh = D * TAN, hw = hh * ar;
      if (px > hw * 0.92) fx -= (px - hw * 0.92) * 3; if (px < -hw * 0.92) fx -= (px + hw * 0.92) * 3;
      if (py > hh * 0.85) fy -= (py - hh * 0.85) * 3; if (py < -hh * 0.85) fy -= (py + hh * 0.85) * 3;
      if (pz > o.z0) fz -= (pz - o.z0) * 2; if (pz < o.z1) fz -= (pz - o.z1) * 2;
      // screen position, for the cursor, the sonar and the reading rectangles
      const nx = px / hw, ny = py / hh;
      // the cursor: drawn in from a distance, swirling clear of it close by
      if (ctx.pa > 0.05) {
        const qx = ctx.cx * hw - px, qy = ctx.cy * hh - py, qd = Math.hypot(qx, qy) + 1e-3;
        const near = o.size * 2.4;
        if (qd < near) { const w = (1 - qd / near) * 6 * ctx.pa; fx -= qx / qd * w; fy -= qy / qd * w; }
        else if (qd < hw * 0.7) { const w = 0.9 * ctx.pa; fx += qx / qd * w; fy += qy / qd * w; }
      }
      // a sonar ping or a tap: scatter from it, and light up as the ring passes
      let lit = 0;
      if (ctx.pingAge < 4) {
        const qx = (nx - ctx.pingX) * ar, qy = ny - ctx.pingY, qd = Math.hypot(qx, qy);
        if (ctx.pingAge < 0.6 && qd < 0.8) { const w = (1 - qd / 0.8) * 40; fx += qx / (qd + 1e-3) * w; fy += qy / (qd + 1e-3) * w; }
        const r = ctx.pingAge * 0.9 * 2;          // ring radius in these units (the shader works in half-screens)
        lit = Math.exp(-Math.abs(qd - r) * 6) * (1 - ctx.pingAge / 4);
      }
      // keep out of the reading: push toward the nearest edge of any rectangle the fish is behind
      let behind = 0;
      const rs = ctx.rects;
      for (let r = 0; r < rs.length; r += 4) {
        const x0 = rs[r], x1 = rs[r + 1], y0 = rs[r + 2], y1 = rs[r + 3];
        if (nx > x0 && nx < x1 && ny > y0 && ny < y1) {
          behind = 1;
          const l = nx - x0, rr = x1 - nx, b = (ny - y0) * ctx.vBias, t = (y1 - ny) * ctx.vBias, m = Math.min(l, rr, b, t);
          const w = o.avoid * ctx.avoidK;
          if (m === l) fx -= w * hw; else if (m === rr) fx += w * hw; else if (m === b) fy -= w * hh; else fy += w * hh;
          break;
        }
      }
      this.dim[i] += (behind * ctx.dimK - this.dim[i]) * Math.min(1, dt * 3);
      // integrate
      let vx = vel[ix] + fx * dt, vy = vel[ix + 1] + fy * dt, vz = vel[ix + 2] + fz * dt;
      const sp = Math.hypot(vx, vy, vz) + 1e-5, cl = Math.min(maxV, Math.max(minV, sp)) / sp;
      vx *= cl; vy *= cl * 0.8; vz *= cl;
      vel[ix] = vx; vel[ix + 1] = vy; vel[ix + 2] = vz;
      pos[ix] = px + vx * dt; pos[ix + 1] = py + vy * dt + ctx.scrollShift * (12 / D); pos[ix + 2] = pz + vz * dt;
      // smoothed heading, so turns read as swimming rather than snapping
      const kk = Math.min(1, dt * 5);
      dir[ix] += (vx / sp - dir[ix]) * kk; dir[ix + 1] += (vy / sp * 0.6 - dir[ix + 1]) * kk; dir[ix + 2] += (vz / sp - dir[ix + 2]) * kk;
      this.phase[i] += dt * (5 + sp * 5);
      this.state.array[ix] = this.phase[i]; this.state.array[ix + 1] = this.dim[i]; this.state.array[ix + 2] = lit;
    }
    this.dash = Math.max(0, this.dash - dt * 0.25);
    this.state.needsUpdate = true;
    this.write();
  }
  write() {
    const a = this.mesh.instanceMatrix.array, { pos, dir, n } = this;
    for (let i = 0; i < n; i++) {
      const ix = i * 3, s = this.size[i];
      let x0 = dir[ix], x1 = dir[ix + 1], x2 = dir[ix + 2];
      const l = Math.hypot(x0, x1, x2) || 1; x0 /= l; x1 /= l; x2 /= l;
      // z = x × up, y = z × x
      let z0 = -x2, z1 = 0, z2 = x0; const zl = Math.hypot(z0, z2) || 1; z0 /= zl; z2 /= zl;
      const y0 = z1 * x2 - z2 * x1, y1 = z2 * x0 - z0 * x2, y2 = z0 * x1 - z1 * x0;
      const m = i * 16;
      a[m] = x0 * s; a[m + 1] = x1 * s; a[m + 2] = x2 * s; a[m + 3] = 0;
      a[m + 4] = y0 * s; a[m + 5] = y1 * s; a[m + 6] = y2 * s; a[m + 7] = 0;
      a[m + 8] = z0 * s; a[m + 9] = z1 * s; a[m + 10] = z2 * s; a[m + 11] = 0;
      a[m + 12] = pos[ix]; a[m + 13] = pos[ix + 1]; a[m + 14] = pos[ix + 2]; a[m + 15] = 1;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  // how many fish are on screen and their mean on-screen length in CSS pixels (for testing)
  measure(aspect, H) {
    let on = 0, len = 0;
    for (let i = 0; i < this.n; i++) {
      const ix = i * 3, D = -this.pos[ix + 2], hh = D * TAN, hw = hh * aspect;
      if (Math.abs(this.pos[ix]) < hw && Math.abs(this.pos[ix + 1]) < hh) { on++; len += this.size[i] * 1.66 / (2 * hh) * H; }
    }
    return { on, px: on ? Math.round(len / on) : 0 };
  }
}

/* ---------------------------------------------------------------- the whole cast */

export function createMarine(renderer, camera, state, tier) {
  const scene = new THREE.Scene();
  const water = { value: new THREE.Color() }, fog = { value: 0.05 }, light = { value: new THREE.Color(1, 1, 1) };
  const time = { value: 0 }, shallow = { value: 1 };
  const small = tier !== 'high';

  const fishU = (cols, vis) => ({
    uWater: water, uFog: fog, uVis: vis, uLight: light, uTime: time, uShallow: shallow, uAmp: { value: 1 },
    uBack: { value: new THREE.Color(cols[0]) }, uBody: { value: new THREE.Color(cols[1]) }, uBelly: { value: new THREE.Color(cols[2]) },
    uFinC: { value: new THREE.Color(cols[3]) }, uGlowC: { value: new THREE.Color(cols[4]) }, uGlow: { value: 0 }, uEyeX: { value: 0.47 },
  });
  // blue: a cobalt back, a vivid flank, pale belly and a gold-tipped tail; silver: a cooler, farther school
  const blueVis = { value: 0 }, silverVis = { value: 0 };
  const blue = new School(small ? 46 : 92, { z0: -7, z1: small ? -12 : -16, size: small ? 0.27 : 0.33, speed: 1.4,
    neigh: 1.5, sep: 0.62, coh: 0.9, ali: 1.3, sepW: 0.55, seek: 0.34, avoid: 2.2,
    uniforms: fishU(['#0a2763', '#2a68cf', '#b9cfe0', '#cfae52', '#4fc3ff'], blueVis) });
  const silver = new School(small ? 22 : 48, { z0: -16, z1: -24, size: small ? 0.24 : 0.28, speed: 1.7,
    neigh: 1.3, sep: 0.45, coh: 1.0, ali: 1.6, sepW: 0.35, seek: 0.28, avoid: 1.6,
    uniforms: fishU(['#41505c', '#a9b8c2', '#e8eef0', '#8fa0aa', '#9fe6ff'], silverVis) });
  silver.mat.uniforms.uEyeX.value = 0.5;
  scene.add(blue.mesh, silver.mesh);

  const mantaVis = { value: 0 };
  const manta = new THREE.Mesh(mantaGeometry(), new THREE.ShaderMaterial({ vertexShader: MANTA_V, fragmentShader: MANTA_F,
    uniforms: { uWater: water, uFog: { value: 0.03 }, uVis: mantaVis, uLight: light, uTime: time, uFlap: { value: 1 } }, side: THREE.DoubleSide, transparent: true }));
  manta.frustumCulled = false;
  const turtleVis = { value: 0 };
  const turtle = new THREE.Mesh(turtleGeometry(), new THREE.ShaderMaterial({ vertexShader: TURTLE_V, fragmentShader: TURTLE_F,
    uniforms: { uWater: water, uFog: fog, uVis: turtleVis, uLight: light, uTime: time }, transparent: true }));
  turtle.frustumCulled = false;
  const whaleVis = { value: 0 }, whaleFog = { value: 0.03 };
  const whale = new THREE.Mesh(whaleGeometry(), new THREE.ShaderMaterial({ vertexShader: WHALE_V, fragmentShader: WHALE_F,
    uniforms: { uWater: water, uFog: whaleFog, uVis: whaleVis, uTime: time }, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
  whale.frustumCulled = false; whale.renderOrder = -1;
  scene.add(manta, turtle, whale);

  // jellyfish: a bell plus trailing tentacles and four longer oral arms
  const jellyVis = { value: 0 };
  const bellGeo = new THREE.SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const jellies = [];
  const nJ = small ? 3 : 5;
  for (let i = 0; i < nJ; i++) {
    const seed = { value: Math.random() * 10 };
    const tint = { value: new THREE.Color().setHSL(rnd(0.52, 0.62), 0.6, 0.72) };
    const g = new THREE.Group();
    const bell = new THREE.Mesh(bellGeo, new THREE.ShaderMaterial({ vertexShader: JELLY_BELL_V, fragmentShader: JELLY_BELL_F,
      uniforms: { uWater: water, uFog: fog, uVis: jellyVis, uTime: time, uSeed: seed, uTint: tint },
      side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const T = [], A = [], L = [], S = 22, K = small ? 14 : 22;
    for (let k = 0; k < K + 4; k++) {
      const arm = k >= K ? 1 : 0, ang = arm ? (k - K) / 4 * Math.PI * 2 + 0.4 : k / K * Math.PI * 2;
      for (let s = 0; s < S; s++) for (const e of [s, s + 1]) { T.push(e / S); A.push(ang); L.push(arm); }
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(T.length * 3), 3));
    tg.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1)); tg.setAttribute('aA', new THREE.Float32BufferAttribute(A, 1));
    tg.setAttribute('aL', new THREE.Float32BufferAttribute(L, 1));
    const tent = new THREE.LineSegments(tg, new THREE.ShaderMaterial({ vertexShader: JELLY_TENT_V, fragmentShader: JELLY_TENT_F,
      uniforms: { uWater: water, uFog: fog, uVis: jellyVis, uTime: time, uSeed: seed, uTint: tint, uR: { value: 0.9 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    tent.frustumCulled = false; bell.frustumCulled = false;
    g.add(bell, tent);
    const side = i % 2 ? 1 : -1;
    jellies.push({ g, side, fx: rnd(0.55, 0.9), y: rnd(-1, 1), z: rnd(-8, small ? -12 : -16), s: rnd(0.45, 0.8), seed: seed.value, tilt: rnd(-0.25, 0.25) });
    scene.add(g);
  }

  // kelp at the edges of the shallows
  const kelpVis = { value: 0 };
  const nK = small ? 8 : 18;
  const kgeo = new THREE.PlaneGeometry(0.34, 1, 1, 24); kgeo.translate(0, 0.5, 0);
  const kseed = new Float32Array(nK); for (let i = 0; i < nK; i++) kseed[i] = Math.random();
  kgeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(kseed, 1));
  const kelp = new THREE.InstancedMesh(kgeo, new THREE.ShaderMaterial({ vertexShader: KELP_V, fragmentShader: KELP_F,
    uniforms: { uWater: water, uFog: fog, uVis: kelpVis, uLight: light, uTime: time }, side: THREE.DoubleSide, transparent: true }), nK);
  kelp.frustumCulled = false;
  const kelpBase = [];
  for (let i = 0; i < nK; i++) kelpBase.push({ side: i % 2 ? 1 : -1, f: rnd(0.72, 1.05), z: rnd(-9, -26), h: rnd(5, 10), w: rnd(0.8, 1.4) });
  scene.add(kelp);

  /* reading rectangles, in normalised device coordinates */
  const SEL = 'main h1,main h2,main h3,main p,main dt,main dd,main li,main summary,main .big';
  let els = [], rects = new Float32Array(0), rectAt = -1;
  const collect = () => { els = Array.from(document.querySelectorAll(SEL)); };
  collect(); addEventListener('load', collect);
  function measureRects() {
    const W = innerWidth, H = innerHeight, out = [], pad = 10;
    for (const e of els) {
      const r = e.getBoundingClientRect();
      if (r.bottom < 0 || r.top > H || r.width === 0) continue;
      out.push((r.left - pad) / W * 2 - 1, (r.right + pad) / W * 2 - 1, 1 - (r.bottom + pad) / H * 2, 1 - (r.top - pad) / H * 2);
    }
    rects = Float32Array.from(out);
  }

  /* crossings for the big animals */
  const demo = /[?&]demo=1\b/.test(location.search);   // QA and recordings: start each crossing as soon as its zone is reached
  const cross = (o, dur, gapMin, gapMax) => Object.assign(o, { t: demo ? 0 : -rnd(gapMin * 0.3, gapMax * 0.5), dur, gapMin, gapMax, side: 1 });
  const mantaRun = cross({}, small ? 34 : 42, 10, 22), turtleRun = cross({}, small ? 30 : 38, 18, 40), whaleRun = cross({}, 70, 25, 50);
  function advance(run, dt, active) {
    if (run.t < 0) { if (active) run.t += dt; return -1; }
    if (!active && run.t < 0.5) return -1;               // wait at the start line until the zone is in view
    run.t += dt;
    if (run.t > run.dur) { run.t = -rnd(run.gapMin, run.gapMax); run.side *= -1; return -1; }
    return run.t / run.dur;
  }

  /* per-frame */
  let lastScroll = scrollY, zoneIx = -1, rectTimer = 0;
  const ping = { x: 0, y: 0, t: -100 };
  const goalPhase = { blue: Math.random() * 6, silver: Math.random() * 6 };
  const api = { scene, blue, silver, stats: {}, runs: { manta: mantaRun, turtle: turtleRun, whale: whaleRun } };

  api.ping = (x, y, clock) => { ping.x = x * 2 - 1; ping.y = y * 2 - 1; ping.t = clock; blue.dash = Math.max(blue.dash, 0.8); silver.dash = Math.max(silver.dash, 0.8); };
  api.setTier = t => {
    if (t === 'low') { blue.setCount(28); silver.setCount(0); kelp.count = Math.min(nK, 6); }
    else if (t === 'mid') { blue.setCount(Math.min(blue.max, 60)); silver.setCount(Math.min(silver.max, 26)); }
  };

  api.update = (dt, clock, s) => {
    time.value = clock;
    const aspect = innerWidth / innerHeight, d = s.depth, warm = s.warm;
    const { wS, wT, wM, wA } = biomes(d);
    const under = 1 - Math.min(1, s.above * 1.6);
    waterColour(d, warm, water.value);
    fog.value = 0.032 + 0.05 * (wM + wA) + 0.02 * wT - 0.012 * warm;
    const lit = Math.max(wS + wT * 0.45 + wM * 0.12 + wA * 0.1, warm * 0.9);
    light.value.setRGB(1.05 * lit + 0.04, 1.1 * lit + 0.06, 1.12 * lit + 0.08);
    shallow.value = Math.max(wS, warm);

    // scroll moves the world past the visitor (nearer things faster)
    const sy = scrollY, dyPx = sy - lastScroll; lastScroll = sy;
    const scrollShift = Math.max(-0.6, Math.min(0.6, dyPx / innerHeight * 0.55));

    rectTimer -= dt; if (rectTimer <= 0) { measureRects(); rectTimer = 0.2; }
    const ctx = { aspect, rects, vBias: aspect > 1 ? 1.8 : 1, dimK: aspect > 1 ? 1 : 0.7, avoidK: aspect > 1 ? 1 : 0.35, pa: s.pa || 0, cx: (s.px - 0.5) * 2, cy: (s.py - 0.5) * 2,
      pingAge: clock - ping.t, pingX: ping.x, pingY: ping.y, scrollShift };

    // zone changes send the blue school across the screen: the signature crossing
    const zi = d < 0.22 ? 0 : d < 0.49 ? 1 : d < 0.95 ? 2 : 3;
    if (zone(zi)) { goalPhase.blue += Math.PI; blue.dash = 1; }

    // blue school: shallows to the deep (luminous there), gone in the Observatory, back for the Horizon
    const bv = under * Math.max(ss(0.02, 0.06, d) * (1 - ss(0.88, 0.95, d)), warm) ;
    blueVis.value = bv; blue.mesh.visible = bv > 0.01;
    blue.mat.uniforms.uGlow.value = Math.max(0, wM + wA * 0.5 - warm) * 1.0 + wT * 0.25;
    if (blue.mesh.visible) {
      goalPhase.blue += dt * 0.045;
      const zc = -10, hh = -zc * TAN, hw = hh * aspect;
      // dwell in the side margins, cross between them now and then
      blue.goal[0] = Math.tanh(Math.sin(goalPhase.blue) * 3) * hw * (aspect > 1 ? 0.7 : 0.35);
      blue.goal[1] = Math.sin(goalPhase.blue * 0.73 + 1) * hh * 0.35;
      blue.goal[2] = zc;
      blue.step(dt, ctx);
    }
    // silver school in the Exploration
    const sv = under * ss(0.18, 0.26, d) * (1 - ss(0.50, 0.58, d)) * (1 - warm);
    silverVis.value = sv; silver.mesh.visible = sv > 0.01 && silver.n > 0;
    if (silver.mesh.visible) {
      goalPhase.silver += dt * 0.035;
      const zc = -20, hh = -zc * TAN, hw = hh * aspect;
      silver.goal[0] = Math.sin(goalPhase.silver + 2) * hw * 0.7; silver.goal[1] = Math.cos(goalPhase.silver * 0.8) * hh * 0.25 + hh * 0.2; silver.goal[2] = zc;
      silver.step(dt, ctx);
    }

    // manta: slow crossings through the Exploration
    const mActive = under * ss(0.16, 0.24, d) * (1 - ss(0.52, 0.6, d)) * (1 - warm);
    const mp = advance(mantaRun, dt, mActive > 0.3);
    manta.visible = mp >= 0 && mActive > 0.01;
    if (manta.visible) {
      // it emerges from the haze far below and glides up and over the viewer, belly lit, wings spread across the view
      const e = mp * mp * (3 - 2 * mp), z = -58 + e * (small ? 46 : 42), hh = -z * TAN, hw = hh * aspect, sc = small ? 1.25 : 1.9;
      manta.position.set(mantaRun.side * (0.45 - 0.6 * e) * hw, (-0.22 + 0.58 * e) * hh + Math.sin(clock * 0.4) * 0.2, z);
      manta.rotation.set(-0.72 - 0.22 * e, -Math.PI / 2 + mantaRun.side * 0.3, Math.sin(clock * 0.45) * 0.05);
      manta.scale.setScalar(sc);
      manta.material.uniforms.uFog.value = fog.value * 0.5;
      mantaVis.value = mActive * Math.min(1, mp * 5, (1 - mp) * 6);
    }
    // turtle: an occasional visitor in the upper Exploration
    const tActive = under * ss(0.14, 0.22, d) * (1 - ss(0.40, 0.48, d)) * (1 - warm);
    const tp = advance(turtleRun, dt, tActive > 0.3);
    turtle.visible = tp >= 0 && tActive > 0.01;
    if (turtle.visible) {
      const z = -11, hh = -z * TAN, hw = hh * aspect, sc = small ? 0.75 : 0.95;
      turtle.position.set((tp * 2 - 1) * (hw + 2.5) * -turtleRun.side, -hh * 0.45 + Math.sin(clock * 0.35) * 0.25 + tp * hh * 0.3, z);
      turtle.rotation.set(0.55, turtleRun.side > 0 ? Math.PI : 0, 0.08 + 0.06 * Math.sin(clock * 0.55));
      turtle.scale.setScalar(sc);
      turtleVis.value = tActive * Math.min(1, tp * 8, (1 - tp) * 8);
    }
    // whale: rare, far and faint, twilight into the Deep
    // against the light from above, where a dark shape still reads
    const wActive = under * ss(0.30, 0.40, d) * (1 - ss(0.62, 0.70, d)) * (1 - warm);
    const wp = advance(whaleRun, dt, wActive > 0.3);
    whale.visible = wp >= 0 && wActive > 0.01;
    if (whale.visible) {
      const z = -75, hh = -z * TAN, hw = hh * aspect;
      whale.position.set((wp * 2 - 1) * (hw + 12) * whaleRun.side, hh * 0.42 - wp * hh * 0.08, z);
      whale.rotation.set(0, whaleRun.side > 0 ? 0 : Math.PI, -0.04);
      whaleFog.value = 0.011 + 0.006 * wM;
      whaleVis.value = wActive * Math.min(1, wp * 6, (1 - wp) * 6) * 0.9;
    }
    // jellyfish in the Deep, kept toward the sides
    const jv = under * ss(0.44, 0.54, d) * (1 - ss(0.92, 0.975, d)) * (1 - warm);
    jellyVis.value = jv;
    for (const j of jellies) {
      j.g.visible = jv > 0.01;
      if (!j.g.visible) continue;
      const hh = -j.z * TAN, hw = hh * aspect;
      const pulse = Math.pow(0.5 + 0.5 * Math.sin(clock * 1.25 + j.seed * 6), 2);
      j.y += dt * (0.05 + pulse * 0.12) + scrollShift * (10 / -j.z);
      if (j.y * hh > hh * 1.4) j.y = -1.6; if (j.y * hh < -hh * 1.8) j.y = 1.3;
      const sideX = aspect > 1 ? j.fx : 0.25 + j.fx * 0.6;
      j.g.position.set(j.side * sideX * hw + Math.sin(clock * 0.1 + j.seed) * 0.4, j.y * hh, j.z);
      j.g.rotation.set(j.tilt * 0.4, clock * 0.05, j.tilt + Math.sin(clock * 0.3 + j.seed) * 0.06);
      j.g.scale.setScalar(j.s);
    }
    // kelp: rooted below the shallows; it sinks out of view as the reef falls away
    const kv = under * (1 - ss(0.16, 0.30, d)) * (1 - warm);
    kelpVis.value = kv; kelp.visible = kv > 0.01;
    if (kelp.visible) {
      const m = new THREE.Matrix4();
      kelpBase.forEach((k, i) => {
        const hh = -k.z * TAN, hw = hh * aspect;
        const x = k.side * k.f * hw, y = -hh * 1.05 - (d / 0.3) * hh * 1.6;
        m.makeScale(k.w, k.h, 1).setPosition(x, y, k.z);
        kelp.setMatrixAt(i, m);
      });
      kelp.instanceMatrix.needsUpdate = true;
    }

    if (!api._mt || clock - api._mt > 0.5) {
      api._mt = clock;
      const b = blue.mesh.visible ? blue.measure(aspect, innerHeight) : { on: 0, px: 0 };
      Object.assign(api.stats, { blueOnScreen: b.on, bluePx: b.px, blueVis: +bv.toFixed(2), silver: silver.mesh.visible, manta: manta.visible,
        turtle: turtle.visible, whale: whale.visible, jellies: jellies[0].g.visible ? nJ : 0, kelp: kelp.visible,
        behindText: blue.mesh.visible ? +(blue.dim.slice(0, blue.n).reduce((a, v) => a + v, 0) / blue.n).toFixed(2) : 0 });
    }
  };
  function zone(zi) { const changed = zoneIx !== -1 && zi !== zoneIx; zoneIx = zi; return changed; }

  api.render = () => renderer.render(scene, camera);
  return api;
}
