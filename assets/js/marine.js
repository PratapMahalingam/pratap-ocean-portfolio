// Marine life for the descent.
//
//   blue tangs     the signature school (boids) in the sunlit water and again at the Horizon
//   lanternfish    a luminous school in the Deep, lit by rows of photophores
//   barramundi     a silver school in the Exploration (CC0 glTF model, high tier only; see assets/models/LICENSES.md)
//   manta, turtle  occasional slow crossings in the Exploration
//   jellyfish      translucent, pulsing, in the Deep
//   whale          a rare distant silhouette in the twilight water
//   kelp           swaying fronds at the edges of the shallows
//
// Fish, manta and turtle use physically based materials (creatures.js) with per-channel water absorption.
// Schools never get pushed fish by fish out of the reading: each school heads for the most open stretch of water,
// and any fish that drifts behind text is faded.
import * as THREE from '../vendor/three/three.module.min.js';
import { SHARED, TANG, LANTERN, fishGeometry, paintFish, fishMaterial, mantaGeometry, mantaMaterial, turtleGeometry, turtleMaterial, loadBarramundi } from './creatures.js';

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

/* ---------------------------------------------------------------- whale geometry (distant silhouette) */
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

/* ---------------------------------------------------------------- shaders for the jellyfish, whale and kelp */
const FOG = /* glsl */`
uniform vec3 uWater; uniform float uFog, uVis;
vec3 fogged(vec3 c, vec3 wp){ vec3 tr = exp(-length(wp - cameraPosition) * uFog * vec3(2.3, 1.0, 0.78)); return c * tr + uWater * (1.0 - tr); }`;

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

/* ---------------------------------------------------------------- swimming corridors */

// The view is divided into cells; a cell is taken if reading text, a chart or a control covers it (or the header band).
// From the free cells the largest empty rectangles are found: these are the corridors. A school is held inside one
// corridor (a single containment, never pushed fish by fish out of each block of text, which stacked them into columns),
// keeps it while it stays open, and moves to another when the page scrolls it shut.
const GX = 24, GY = 16;
function corridors(rects, aspect) {
  const minH = 3;   // a corridor must be tall enough for a school to swim in without brushing the text
  const occ = new Uint8Array(GX * GY), cw = 2 / GX, ch = 2 / GY;
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
    const x0 = -1 + i * cw, x1 = x0 + cw, y0 = -1 + j * ch, y1 = y0 + ch;
    let o = y1 > 0.88 ? 1 : 0;
    for (let r = 0; r < rects.length && !o; r += 4) if (rects[r] < x1 && rects[r + 1] > x0 && rects[r + 2] < y1 && rects[r + 3] > y0) o = 1;
    occ[j * GX + i] = o;
  }
  const S = new Int16Array((GX + 1) * (GY + 1));                 // prefix sums: any rectangle's emptiness in O(1)
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++)
    S[(j + 1) * (GX + 1) + i + 1] = occ[j * GX + i] + S[j * (GX + 1) + i + 1] + S[(j + 1) * (GX + 1) + i] - S[j * (GX + 1) + i];
  const taken = (i0, j0, i1, j1) => S[j1 * (GX + 1) + i1] - S[j0 * (GX + 1) + i1] - S[j1 * (GX + 1) + i0] + S[j0 * (GX + 1) + i0];
  const out = [];
  for (let j0 = 0; j0 < GY; j0++) for (let j1 = j0 + minH; j1 <= GY; j1++) for (let i0 = 0; i0 < GX; i0++) for (let i1 = i0 + 3; i1 <= GX; i1++) {
    if (taken(i0, j0, i1, j1)) break;                              // widening further only adds taken cells
    const w = (i1 - i0) * cw * aspect, h = (j1 - j0) * ch;          // in screen proportions
    out.push({ x0: -1 + i0 * cw, x1: -1 + i1 * cw, y0: -1 + j0 * ch, y1: -1 + j1 * ch, area: Math.min(w, h * 2.2) * Math.min(h, w * 0.9) });   // roomy, not merely long
  }
  out.sort((a, b) => b.area - a.area);
  return { list: out.slice(0, 12), free: (r) => { const i0 = Math.round((r.x0 + 1) / cw), i1 = Math.round((r.x1 + 1) / cw), j0 = Math.round((r.y0 + 1) / ch), j1 = Math.round((r.y1 + 1) / ch); return !taken(i0, j0, i1, j1); } };
}

/* ---------------------------------------------------------------- the flock */

class School {
  constructor(mesh, n, o) {
    this.mesh = mesh; this.max = n; this.n = n; this.o = o;
    this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.dir = new Float32Array(n * 3);
    this.size = new Float32Array(n); this.cf = new Float32Array(n); this.phase = new Float32Array(n);
    this.dim = new Float32Array(n); this.bend = new Float32Array(n); this.bank = new Float32Array(n);
    const col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      this.pos.set([rnd(-3, 3), rnd(-1, 1), rnd(o.z0, o.z1)], i * 3);
      this.vel.set([o.speed, 0, 0], i * 3); this.dir.set([1, 0, 0], i * 3);
      this.size[i] = o.size * rnd(0.8, 1.2); this.cf[i] = rnd(0.82, 1.18); this.phase[i] = rnd(0, 6.28);
      // no two fish quite alike: a small shift in brightness and hue
      col.setHSL(0, 0, 1); col.offsetHSL(rnd(-0.02, 0.02), 0, rnd(-0.08, 0.06)); mesh.setColorAt(i, col);
    }
    this.state = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.state.setUsage(THREE.DynamicDrawUsage);
    mesh.geometry.setAttribute('aState', this.state);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    this.goal = [0, 0, (o.z0 + o.z1) / 2]; this.lane = null; this.box = null; this.hold = 0; this.behindNow = 0;
  }
  setCount(n) { this.n = Math.min(this.max, n); this.mesh.count = this.n; }
  // hold a corridor while it stays open and roomy; on a zone change or when it closes, take another, preferably far off
  pickLane(dt, cor, cross, avoid) {
    this.hold -= dt;
    const best = cor.list[0];
    if (!best) { this.lane = null; return; }   // no open water: the school keeps to the edge of the view (see step)
    const ok = this.lane && cor.free(this.lane) && this.lane.area >= best.area * 0.45;
    if (ok && !cross && this.hold > 0) return;
    let pick = best, far = -1;
    const cx = this.lane ? (this.lane.x0 + this.lane.x1) / 2 : 0, cy = this.lane ? (this.lane.y0 + this.lane.y1) / 2 : 0;
    for (const r of cor.list) {
      if (r.area < best.area * 0.6) break;
      if (avoid && r.x0 < avoid.x1 && r.x1 > avoid.x0 && r.y0 < avoid.y1 && r.y1 > avoid.y0) continue;   // another school is there
      // the nearest roomy water wins: a short, unhurried move rather than a sprint across the page
      const d = this.lane ? Math.hypot((r.x0 + r.x1) / 2 - cx, (r.y0 + r.y1) / 2 - cy) : 0;
      const score = r.area / (1 + d * 1.6);
      if (score > far) { far = score; pick = r; }
    }
    if (pick !== this.lane) this.t0 = this.lane ? this.t0 : rnd(0, 6.28);
    this.lane = pick; this.hold = rnd(14, 24);
  }
  step(dt, ctx) {
    const { pos, vel, dir, n, o } = this;
    const ar = ctx.aspect, tight = ar < 1 ? 0.55 : 1;   // a phone's narrow view: a tighter school that stays inside it
    const R2 = (o.neigh * tight) ** 2, S2 = (o.sep * tight) ** 2;
    // ease the goal toward the chosen open water
    const zc = this.goal[2], hh0 = -zc * TAN, hw0 = hh0 * ar;
    // no corridor at all (a phone's reading column fills the width): the school keeps to one edge, half out of view
    const edge = !this.lane;
    if (edge && !this.edgeSide) this.edgeSide = Math.random() < 0.5 ? -1 : 1;
    if (!edge) this.edgeSide = 0;
    const L = this.lane || (this.edgeSide > 0 ? { x0: 0.9, x1: 1.3, y0: -0.75, y1: 0.6 } : { x0: -1.3, x1: -0.9, y0: -0.75, y1: 0.6 });   // tall and narrow: the school strings out along the edge
    this.t0 = (this.t0 || 0) + dt * 0.12;                          // wander along the corridor's length
    const lx = (L.x0 + L.x1) / 2 + (L.x1 - L.x0) * 0.28 * Math.sin(this.t0), ly = (L.y0 + L.y1) / 2 + (L.y1 - L.y0) * 0.22 * Math.sin(this.t0 * 1.7);
    const gx = lx * hw0, gy = ly * hh0, k = Math.min(1, dt * 0.3);
    this.goal[0] += (gx - this.goal[0]) * k; this.goal[1] += (gy - this.goal[1]) * k;
    // the containing walls glide to a new corridor over a few seconds, so nothing is ever shoved
    if (!this.box) this.box = { ...L };
    const kb = Math.min(1, dt * 0.35), B0 = this.box;
    B0.x0 += (L.x0 - B0.x0) * kb; B0.x1 += (L.x1 - B0.x1) * kb; B0.y0 += (L.y0 - B0.y0) * kb; B0.y1 += (L.y1 - B0.y1) * kb;
    let behindN = 0;
    for (let i = 0; i < n; i++) {
      const ix = i * 3, px = pos[ix], py = pos[ix + 1], pz = pos[ix + 2];
      let cx = 0, cy = 0, cz = 0, ax = 0, ay = 0, az = 0, sx = 0, sy = 0, sz = 0, c = 0;
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const jx = j * 3, dx = pos[jx] - px, dy = (pos[jx + 1] - py) * 1.8, dz = pos[jx + 2] - pz;   // vertical spacing counts for more: schools form layers
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < R2) {
          c++; cx += dx; cy += dy / 1.8; cz += dz; ax += vel[jx]; ay += vel[jx + 1]; az += vel[jx + 2];
          if (d2 < S2) { const w = 1 / (d2 + 0.02); sx -= dx * w; sy -= dy * w * 1.6; sz -= dz * w; }
        }
      }
      let fx = 0, fy = 0, fz = 0;
      if (c) {
        fx = cx / c * o.coh + (ax / c - vel[ix]) * o.ali + sx * o.sepW;
        fy = cy / c * o.coh * 0.6 + (ay / c - vel[ix + 1]) * o.ali + sy * o.sepW;
        fz = cz / c * o.coh + (az / c - vel[ix + 2]) * o.ali + sz * o.sepW;
      }
      const sk = o.seek;
      fx += (this.goal[0] - px) * sk; fy += (this.goal[1] - py) * sk * 0.8; fz += (this.goal[2] - pz) * sk * 0.6;
      const D = -pz, hh = D * TAN, hw = hh * ar;
      const xLim = edge ? 1.35 : 1.05;
      if (px > hw * xLim) fx -= (px - hw * xLim) * 2; if (px < -hw * xLim) fx -= (px + hw * xLim) * 2;
      if (py > hh * 0.8) fy -= (py - hh * 0.8) * 2; if (py < -hh * 0.9) fy -= (py + hh * 0.9) * 2;
      if (pz > o.z0) fz -= (pz - o.z0) * 2; if (pz < o.z1) fz -= (pz - o.z1) * 2;
      const nx = px / hw, ny = py / hh;
      { // stay inside the corridor: one soft wall all round it
        const B = this.box, m = 0.07, kx = (edge ? 4 : 2.4) * hw, ky = 2.4 * hh;
        if (nx < B.x0 + m) fx += (B.x0 + m - nx) * kx; else if (nx > B.x1 - m) fx -= (nx - B.x1 + m) * kx;
        if (ny < B.y0 + m) fy += (B.y0 + m - ny) * ky; else if (ny > B.y1 - m) fy -= (ny - B.y1 + m) * ky;
      }
      // the cursor: a gentle pull from a distance, a smooth swerve away close up
      if (ctx.pa > 0.05) {
        const qx = ctx.cx * hw - px, qy = ctx.cy * hh - py, qd = Math.hypot(qx, qy) + 1e-3, near = o.size * 3;
        if (qd < near) { const w = (1 - qd / near) * 5 * ctx.pa; fx -= qx / qd * w; fy -= qy / qd * w * 0.6; }
        else if (qd < hw * 0.6) { const w = 0.5 * ctx.pa; fx += qx / qd * w; fy += qy / qd * w * 0.5; }
      }
      // a tap or sonar ping: a startle away from it, and a flash of light as the ring passes
      let lit = 0;
      if (ctx.pingAge < 4) {
        const qx = (nx - ctx.pingX) * ar, qy = ny - ctx.pingY, qd = Math.hypot(qx, qy);
        if (ctx.pingAge < 0.5 && qd < 0.7) { const w = (1 - qd / 0.7) * 14; fx += qx / (qd + 1e-3) * w; fy += qy / (qd + 1e-3) * w * 0.6; }
        lit = Math.exp(-Math.abs(qd - ctx.pingAge * 1.8) * 6) * (1 - ctx.pingAge / 4);
      }
      // fade, do not shove, any fish that drifts behind the reading
      let behind = 0;
      const rs = ctx.rects;
      for (let r = 0; r < rs.length; r += 4) if (nx > rs[r] && nx < rs[r + 1] && ny > rs[r + 2] && ny < rs[r + 3]) {
        behind = 1;
        // ease out over or under the block, whichever edge is nearer: a gentle drift, never a shove
        const up = rs[r + 3] - ny, dn = ny - rs[r + 2];
        fy += (up < dn ? 1 : -1) * Math.min(1.4, 0.5 + 6 * Math.min(up, dn)) * hh * 0.35;
        break;
      }
      if (behind && Math.abs(nx) < 1 && Math.abs(ny) < 1) behindN++;
      this.dim[i] += (behind * ctx.dimK - this.dim[i]) * Math.min(1, (ctx.realDt ?? dt) * 2.5);
      // limited steering force: turns are arcs, not snaps
      const fm = Math.hypot(fx, fy, fz), maxF = o.maxF + (lit > 0 ? 6 : 0);
      if (fm > maxF) { fx *= maxF / fm; fy *= maxF / fm; fz *= maxF / fm; }
      let vx = vel[ix] + fx * dt, vy = vel[ix + 1] + fy * dt, vz = vel[ix + 2] + fz * dt;
      const sp = Math.hypot(vx, vy, vz) + 1e-5;
      const want = o.speed * this.cf[i], ns = sp + (want - sp) * Math.min(1, dt * 1.2);
      const sc = Math.min(want * 1.8, Math.max(want * 0.5, ns)) / sp;
      vx *= sc; vy *= sc; vz *= sc;
      const vyMax = Math.hypot(vx, vz) * 0.35; vy = Math.max(-vyMax, Math.min(vyMax, vy));   // shallow climbs and dives
      vel[ix] = vx; vel[ix + 1] = vy; vel[ix + 2] = vz;
      pos[ix] = px + vx * dt; pos[ix + 1] = py + vy * dt + ctx.scrollShift * (12 / D); pos[ix + 2] = pz + vz * dt;
      // heading turns at a limited rate; the turn bends the body and banks the fish
      const s2 = Math.hypot(vx, vy, vz) || 1, ox = dir[ix], oz = dir[ix + 2];
      const kk = Math.min(1, dt * 3.2);
      dir[ix] += (vx / s2 - dir[ix]) * kk; dir[ix + 1] += (vy / s2 * 0.7 - dir[ix + 1]) * kk; dir[ix + 2] += (vz / s2 - dir[ix + 2]) * kk;
      const yaw = (ox * dir[ix + 2] - oz * dir[ix]) / Math.max(dt, 1e-3);
      this.bend[i] += (Math.max(-0.14, Math.min(0.14, -yaw * 0.05)) - this.bend[i]) * Math.min(1, dt * 4);
      this.bank[i] += (Math.max(-0.45, Math.min(0.45, yaw * 0.12)) - this.bank[i]) * Math.min(1, dt * 3);
      this.phase[i] += dt * (4.5 + s2 * 4.5);
      const st = this.state.array; st[i * 4] = this.phase[i]; st[i * 4 + 1] = this.dim[i]; st[i * 4 + 2] = lit; st[i * 4 + 3] = this.bend[i];
    }
    this.behindNow = behindN;
    this.state.needsUpdate = true;
    this.write();
  }
  write() {
    const a = this.mesh.instanceMatrix.array, { pos, dir, n } = this;
    for (let i = 0; i < n; i++) {
      const ix = i * 3, s = this.size[i];
      let x0 = dir[ix], x1 = dir[ix + 1], x2 = dir[ix + 2];
      const l = Math.hypot(x0, x1, x2) || 1; x0 /= l; x1 /= l; x2 /= l;
      let z0 = -x2, z2 = x0; const zl = Math.hypot(z0, z2) || 1; z0 /= zl; z2 /= zl;
      let y0 = -z2 * x1, y1 = z2 * x0 - z0 * x2, y2 = z0 * x1;
      const b = this.bank[i], cb = Math.cos(b), sb = Math.sin(b);       // roll into the turn
      const Y0 = y0 * cb + z0 * sb, Y1 = y1 * cb, Y2 = y2 * cb + z2 * sb;
      const Z0 = z0 * cb - y0 * sb, Z1 = -y1 * sb, Z2 = z2 * cb - y2 * sb;
      const m = i * 16;
      a[m] = x0 * s; a[m + 1] = x1 * s; a[m + 2] = x2 * s; a[m + 3] = 0;
      a[m + 4] = Y0 * s; a[m + 5] = Y1 * s; a[m + 6] = Y2 * s; a[m + 7] = 0;
      a[m + 8] = Z0 * s; a[m + 9] = Z1 * s; a[m + 10] = Z2 * s; a[m + 11] = 0;
      a[m + 12] = pos[ix]; a[m + 13] = pos[ix + 1]; a[m + 14] = pos[ix + 2]; a[m + 15] = 1;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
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
  const water = SHARED.uWater, fog = SHARED.uFog, time = SHARED.uTime;
  const light = { value: new THREE.Color(1, 1, 1) };
  const small = tier !== 'high';
  const inspect = (/[?&]inspect=(\w+)/.exec(location.search) || [])[1] || '';

  // light: sky above, dark water below, a sun shaft from above; an environment for soft reflections
  const hemi = new THREE.HemisphereLight(0xcdeef2, 0x06222b, 1.0);
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.2); sun.position.set(0.35, 1, 0.45);
  scene.add(hemi, sun);
  {
    const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
    es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 vP; void main(){ float y = vP.y; vec3 c = mix(vec3(0.02,0.07,0.09), vec3(0.20,0.50,0.55), smoothstep(-0.6,0.2,y)); c = mix(c, vec3(1.4,1.6,1.6), smoothstep(0.55,1.0,y)); gl_FragColor = vec4(c,1.0); }' })));
    scene.environment = pm.fromScene(es, 0.03).texture; pm.dispose();
  }

  // blue tangs: the signature school, in the sunlit water
  const tangVis = { value: 0 }, lanternVis = { value: 0 }, silverVis = { value: 0 };
  const tangSkin = paintFish(TANG, 'tang');
  const tangGeo = fishGeometry(TANG, small ? 20 : 28, small ? 12 : 16);
  const tangMat = fishMaterial(tangSkin, { vis: tangVis, key: 'tang', metalness: 0.1, env: 0.8 });
  const nTang = small ? 24 : 40;   // fewer, finer fish: quality over numbers
  const blue = new School(new THREE.InstancedMesh(tangGeo, tangMat, nTang), nTang, { z0: -6.5, z1: small ? -12 : -15, size: small ? 0.27 : 0.32,
    speed: 1.15, neigh: 1.2, sep: 0.5, coh: 0.95, ali: 1.4, sepW: 0.7, seek: 0.32, maxF: 2.2 });
  // lanternfish: small, silver, with rows of light organs: the luminous school of the Deep
  const lanSkin = paintFish(LANTERN, 'lantern');
  const lanMat = fishMaterial(lanSkin, { vis: lanternVis, key: 'lantern', metalness: 0.55, env: 1.0, head: 0.66 });
  const nLan = small ? 22 : 40;
  const lantern = new School(new THREE.InstancedMesh(fishGeometry(LANTERN, small ? 16 : 22, small ? 10 : 14), lanMat, nLan), nLan,
    { z0: -6.5, z1: small ? -11 : -14, size: small ? 0.2 : 0.23, speed: 1.0, neigh: 1.0, sep: 0.38, coh: 0.95, ali: 1.5, sepW: 0.6, seek: 0.34, maxF: 2.4 });
  // silver school in the Exploration: the CC0 barramundi model where the device can afford it, else procedural
  const nSil = small ? 0 : 18;
  let silver = null;
  scene.add(blue.mesh, lantern.mesh);
  if (nSil) {
    loadBarramundi(new URL('../models/barramundi.glb', import.meta.url).href).then(({ geometry, skin }) => {
      const m = fishMaterial(skin, { vis: silverVis, key: 'barra', metalness: 0.35, env: 1.0, wave: 3.6, head: 0.83 });
      silver = new School(new THREE.InstancedMesh(geometry, m, nSil), nSil, { z0: -13, z1: -21, size: 0.36, speed: 1.3,
        neigh: 1.8, sep: 0.8, coh: 0.8, ali: 1.5, sepW: 0.6, seek: 0.28, maxF: 2.0 });
      scene.add(silver.mesh); applyCounts();
    }).catch(() => {});
  }

  const mantaVis = { value: 0 }, turtleVis = { value: 0 };
  const manta = new THREE.Mesh(mantaGeometry(small ? 40 : 64, small ? 14 : 22), mantaMaterial(mantaVis)); manta.frustumCulled = false;
  const turtle = new THREE.Mesh(turtleGeometry(small ? 0.7 : 1), turtleMaterial(turtleVis)); turtle.frustumCulled = false;
  const whaleVis = { value: 0 }, whaleFog = { value: 0.03 };
  const whale = new THREE.Mesh(whaleGeometry(), new THREE.ShaderMaterial({ vertexShader: WHALE_V, fragmentShader: WHALE_F,
    uniforms: { uWater: water, uFog: whaleFog, uVis: whaleVis, uTime: time }, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
  whale.frustumCulled = false; whale.renderOrder = -1;
  scene.add(manta, turtle, whale);

  // jellyfish: a bell plus trailing tentacles and four longer oral arms
  const jellyVis = { value: 0 };
  const bellGeo = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const jellies = [];
  const nJ = small ? 3 : 5;
  for (let i = 0; i < nJ; i++) {
    const seed = { value: Math.random() * 10 }, jv1 = { value: 0 };
    const tint = { value: new THREE.Color().setHSL(rnd(0.52, 0.62), 0.55, 0.72) };
    const g = new THREE.Group();
    const bell = new THREE.Mesh(bellGeo, new THREE.ShaderMaterial({ vertexShader: JELLY_BELL_V, fragmentShader: JELLY_BELL_F,
      uniforms: { uWater: water, uFog: fog, uVis: jv1, uTime: time, uSeed: seed, uTint: tint },
      side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const T = [], A = [], L = [], S = 28, K = small ? 16 : 26;
    for (let k = 0; k < K + 4; k++) {
      const arm = k >= K ? 1 : 0, ang = arm ? (k - K) / 4 * Math.PI * 2 + 0.4 : k / K * Math.PI * 2;
      for (let s = 0; s < S; s++) for (const e of [s, s + 1]) { T.push(e / S); A.push(ang); L.push(arm); }
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(T.length * 3), 3));
    tg.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1)); tg.setAttribute('aA', new THREE.Float32BufferAttribute(A, 1));
    tg.setAttribute('aL', new THREE.Float32BufferAttribute(L, 1));
    const tent = new THREE.LineSegments(tg, new THREE.ShaderMaterial({ vertexShader: JELLY_TENT_V, fragmentShader: JELLY_TENT_F,
      uniforms: { uWater: water, uFog: fog, uVis: jv1, uTime: time, uSeed: seed, uTint: tint, uR: { value: 0.9 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    tent.frustumCulled = false; bell.frustumCulled = false;
    g.add(bell, tent);
    jellies.push({ g, vis: jv1, fade: 1, side: i % 2 ? 1 : -1, fx: rnd(0.55, 0.9), y: rnd(-1, 1), z: rnd(-8, small ? -12 : -16), s: rnd(0.45, 0.8), seed: seed.value, tilt: rnd(-0.25, 0.25) });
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

  const maskBuf = new Float32Array(96 * 60), maskTmp = new Float32Array(96 * 60), maskPix = new Uint8Array(96 * 60);
  const readMask = new THREE.DataTexture(maskPix, 96, 60, THREE.RedFormat); readMask.flipY = false;
  readMask.minFilter = readMask.magFilter = THREE.LinearFilter; readMask.generateMipmaps = false;
  /* reading rectangles, in normalised device coordinates */
  const SEL = 'main h1,main h2,main h3,main p,main dt,main dd,main li,main summary,main .big,main figure,main table,main .btn,.foot p';
  let els = [], rects = new Float32Array(0), cor = { list: [], free: () => false };
  const collect = () => { els = Array.from(document.querySelectorAll(SEL)); };
  collect(); addEventListener('load', collect);
  function measureRects() {
    const W = innerWidth, H = innerHeight, out = [], pad = 14;
    for (const e of els) {
      const r = e.getBoundingClientRect();
      if (r.bottom < 0 || r.top > H || r.width === 0) continue;
      out.push((r.left - pad) / W * 2 - 1, (r.right + pad) / W * 2 - 1, 1 - (r.bottom + pad) / H * 2, 1 - (r.top - pad) / H * 2);
    }
    rects = Float32Array.from(out);
    // a soft reading mask for the background: text areas, blurred, so the photograph quietens under the words
    const MW = 96, MH = 60, m = maskBuf; m.fill(0);
    for (let r = 0; r < out.length; r += 4) {
      const x0 = Math.max(0, Math.floor((out[r] + 1) / 2 * MW)), x1 = Math.min(MW, Math.ceil((out[r + 1] + 1) / 2 * MW));
      const y0 = Math.max(0, Math.floor((1 - out[r + 3]) / 2 * MH)), y1 = Math.min(MH, Math.ceil((1 - out[r + 2]) / 2 * MH));
      for (let y = y0; y < y1; y++) m.fill(1, y * MW + x0, y * MW + x1);
    }
    // three box-blur passes each way (close to a gaussian): the veil has no edges to see
    for (let pass = 0; pass < 3; pass++) {
      for (let y = 0; y < MH; y++) { let acc = 0; const row = y * MW;
        for (let x = -3; x < MW; x++) { if (x + 3 < MW) acc += m[row + x + 3]; if (x - 4 >= 0) acc -= m[row + x - 4]; if (x >= 0) maskTmp[row + x] = acc / 7; } }
      for (let x = 0; x < MW; x++) { let acc = 0;
        for (let y = -3; y < MH; y++) { if (y + 3 < MH) acc += maskTmp[(y + 3) * MW + x]; if (y - 4 >= 0) acc -= maskTmp[(y - 4) * MW + x]; if (y >= 0) m[y * MW + x] = acc / 7; } }
    }
    // full veil on the text itself, easing out around it
    for (let i = 0; i < MW * MH; i++) maskPix[i] = Math.min(255, m[i] * 2.0 * 255);
    readMask.needsUpdate = true;
    cor = corridors(rects, innerWidth / innerHeight);
  }

  /* crossings for the big animals */
  const demo = /[?&]demo=1\b/.test(location.search);   // QA and recordings: start each crossing as soon as its zone is reached
  const cross = (o, dur, gapMin, gapMax) => Object.assign(o, { t: demo ? 0 : -rnd(gapMin * 0.3, gapMax * 0.5), dur, gapMin, gapMax, side: 1 });
  const mantaRun = cross({}, small ? 34 : 42, 10, 22), turtleRun = cross({}, small ? 30 : 38, 18, 40), whaleRun = cross({}, 70, 25, 50);
  function advance(run, dt, active) {
    if (run.t < 0) { if (active) run.t += dt; return -1; }
    if (!active && run.t < 0.5) return -1;
    run.t += dt;
    if (run.t > run.dur) { run.t = -rnd(run.gapMin, run.gapMax); run.side *= -1; return -1; }
    return run.t / run.dur;
  }

  let lastScroll = scrollY, zoneIx = -1, rectTimer = 0;
  const ping = { x: 0, y: 0, t: -100 };
  const api = { scene, blue, lantern, readMask, stats: {}, runs: { manta: mantaRun, turtle: turtleRun, whale: whaleRun }, inspect };
  api.ping = (x, y, clock) => { ping.x = x * 2 - 1; ping.y = y * 2 - 1; ping.t = clock; };
  // how many fish: the quality tier sets the ceiling, Calm mode halves the schools and leaves the silver school out
  let curTier = tier, calm = false;
  function applyCounts() {
    const base = curTier === 'low' ? [16, 14, 0] : curTier === 'mid' ? [28, 26, 12] : [nTang, nLan, nSil];
    const c = calm ? 0.5 : 1;
    blue.setCount(Math.min(blue.max, Math.round(base[0] * c))); lantern.setCount(Math.min(lantern.max, Math.round(base[1] * c)));
    if (silver) silver.setCount(calm ? 0 : Math.min(silver.max, base[2]));
    kelp.count = curTier === 'low' ? Math.min(nK, 6) : nK;
  }
  api.setTier = t => { curTier = t; applyCounts(); };
  api.setCalm = v => { calm = !!v; applyCounts(); };

  const inspectView = (dt, clock, aspect) => {
    // one creature, large and centred, turning slowly so its form and its motion can be judged
    for (const o of [blue.mesh, lantern.mesh, manta, turtle, whale, kelp, ...jellies.map(j => j.g)]) o.visible = false;
    if (silver) silver.mesh.visible = false;
    const show = { tang: blue, lantern, silver }[inspect];
    const a = 0.65 * Math.sin(clock * 0.3);   // swing either side of a side view
    if (show) {
      show.mesh.visible = true; show.setCount(1); show.mesh.material.userData.vis.value = 1;
      show.pos.set([0, 0, -2.6], 0); show.dir.set([Math.cos(a), 0, Math.sin(a)], 0); show.size[0] = 1;
      show.phase[0] += dt * 7; show.bank[0] = 0; const st = show.state.array; st[0] = show.phase[0]; st[1] = 0; st[2] = 0; st[3] = 0.05 * Math.sin(clock * 0.7);
      show.state.needsUpdate = true; show.write();
    } else if (inspect === 'manta') {
      manta.visible = true; mantaVis.value = 1; manta.position.set(0, -0.2, -6.5); manta.scale.setScalar(1.25);
      manta.rotation.set(-0.85 + 0.2 * Math.sin(clock * 0.3), -Math.PI / 2 + 0.5 * Math.sin(a), 0);
    } else if (inspect === 'turtle') {
      turtle.visible = true; turtleVis.value = 1; turtle.position.set(0, -0.1, -4.4); turtle.scale.setScalar(1);
      turtle.rotation.set(0.45, 2.6 + 0.6 * Math.sin(a), 0.05);
    } else if (inspect === 'jelly') {
      const j = jellies[0]; j.g.visible = true; jellyVis.value = 1; j.vis.value = 1; j.g.position.set(0, 0.9, -5); j.g.scale.setScalar(1); j.g.rotation.set(0.15, clock * 0.1, 0);
    } else if (inspect === 'whale') {
      whale.visible = true; whaleVis.value = 1; whale.position.set(0, 0, -40); whale.rotation.set(0, 0.3 + 0.2 * Math.sin(a), 0); whaleFog.value = 0.012;
    }
  };

  api.update = (dt, clock, s) => {
    time.value = clock;
    const aspect = innerWidth / innerHeight, d = s.depth, warm = s.warm;
    const { wS, wT, wM, wA } = biomes(d);
    const under = 1 - Math.min(1, s.above * 1.6);
    waterColour(d, warm, water.value);
    fog.value = 0.03 + 0.05 * (wM + wA) + 0.02 * wT - 0.012 * warm;
    const lit = Math.max(wS + wT * 0.45 + wM * 0.08 + wA * 0.06, warm * 0.9);
    light.value.setRGB(1.05 * lit + 0.04, 1.1 * lit + 0.06, 1.12 * lit + 0.08);
    hemi.intensity = 0.25 + 1.1 * lit; sun.intensity = 2.6 * lit * lit;
    scene.environmentIntensity = 0.15 + 0.85 * lit;
    SHARED.uCaustic.value = Math.max(wS, warm) * 0.9;

    if (inspect) { inspectView(dt, clock, aspect); return; }

    const sy = scrollY, dyPx = sy - lastScroll; lastScroll = sy;
    const scrollShift = Math.max(-0.6, Math.min(0.6, dyPx / innerHeight * 0.55));
    rectTimer -= dt; if (rectTimer <= 0 || Math.abs(dyPx) > 40) { measureRects(); rectTimer = 0.25; }
    const ctx = { aspect, rects, dimK: aspect > 1 ? 1 : 0.85, pa: calm ? 0 : s.pa || 0, cx: (s.px - 0.5) * 2, cy: (s.py - 0.5) * 2,
      pingAge: clock - ping.t, pingX: ping.x, pingY: ping.y, scrollShift, realDt: s.realDt };
    const zi = d < 0.22 ? 0 : d < 0.49 ? 1 : d < 0.95 ? 2 : 3;
    const crossed = zoneIx !== -1 && zi !== zoneIx; zoneIx = zi;

    // blue tangs: the sunlit water, and back again for the Horizon
    const bv = under * Math.max(ss(0.02, 0.06, d) * (1 - ss(0.40, 0.48, d)), warm);
    tangVis.value = bv; blue.mesh.visible = bv > 0.01;
    if (blue.mesh.visible) { blue.pickLane(dt, cor, crossed); blue.step(dt, ctx); }
    // lanternfish: the Deep
    const lv = under * ss(0.46, 0.56, d) * (1 - ss(0.90, 0.96, d)) * (1 - warm);
    lanternVis.value = lv; lantern.mesh.visible = lv > 0.01;
    if (lantern.mesh.visible) {
      lanMat.emissiveIntensity = 1.4 + Math.max(0, 1 - (clock - ping.t) / 3) * 2;
      lantern.pickLane(dt, cor, crossed); lantern.step(dt, ctx);
    }
    // silver school in the Exploration
    const sv = under * ss(0.18, 0.26, d) * (1 - ss(0.50, 0.58, d)) * (1 - warm);
    silverVis.value = sv;
    if (silver) { silver.mesh.visible = sv > 0.01 && silver.n > 0; if (silver.mesh.visible) { silver.pickLane(dt, cor, false, blue.mesh.visible ? blue.lane : null); silver.goal[2] = -17; silver.step(dt, ctx); } }

    // manta: emerges from the haze below and glides up and over the viewer
    const mActive = under * ss(0.16, 0.24, d) * (1 - ss(0.52, 0.6, d)) * (1 - warm);
    const mp = advance(mantaRun, dt, mActive > 0.3);
    manta.visible = mp >= 0 && mActive > 0.01;
    if (manta.visible) {
      const e = mp * mp * (3 - 2 * mp), z = -58 + e * (small ? 46 : 42), hh = -z * TAN, hw = hh * aspect, sc = small ? 1.25 : 1.9;
      manta.position.set(mantaRun.side * (0.45 - 0.6 * e) * hw, (-0.22 + 0.58 * e) * hh + Math.sin(clock * 0.4) * 0.2, z);
      manta.rotation.set(-0.72 - 0.22 * e, -Math.PI / 2 + mantaRun.side * 0.3, Math.sin(clock * 0.45) * 0.05);
      manta.scale.setScalar(sc);
      mantaVis.value = mActive * Math.min(1, mp * 5, (1 - mp) * 6) * (aspect > 1 ? 1 : 0.7);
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
      turtleVis.value = tActive * Math.min(1, tp * 8, (1 - tp) * 8) * (aspect > 1 ? 1 : 0.6);
    }
    // whale: rare, far and faint, against the light from above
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
    // jellyfish in the Deep, kept toward the sides, rising a little with each pulse
    const jv = under * ss(0.44, 0.54, d) * (1 - ss(0.92, 0.975, d)) * (1 - warm);
    jellyVis.value = jv * (aspect > 1 ? 1 : 0.55);   // on a phone the jellies share the column with the text: keep them faint
    for (const [ji, j] of jellies.entries()) {
      j.g.visible = jv > 0.01 && (!calm || ji < 2);   // Calm: two jellies, not five
      if (!j.g.visible) continue;
      const hh = -j.z * TAN, hw = hh * aspect;
      const pulse = Math.pow(0.5 + 0.5 * Math.sin(clock * 1.25 + j.seed * 6), 2);
      j.y += dt * (0.03 + pulse * 0.12) + scrollShift * (10 / -j.z);
      if (j.y > 1.4) j.y = -1.6; if (j.y < -1.8) j.y = 1.3;
      const sideX = aspect > 1 ? j.fx : 0.25 + j.fx * 0.6;
      j.g.position.set(j.side * sideX * hw + Math.sin(clock * 0.1 + j.seed) * 0.4, j.y * hh, j.z);
      j.g.rotation.set(j.tilt * 0.4, clock * 0.05, j.tilt + Math.sin(clock * 0.3 + j.seed) * 0.06);
      j.g.scale.setScalar(j.s);
      // behind the reading a jelly dims to a ghost; it returns as it drifts clear (bell plus trailing arms, roughly)
      const sx = j.g.position.x / hw, sy0 = j.g.position.y / hh, rx = j.s * 1.1 / hw, ry = j.s * 2.2 / hh;
      let over = 0;
      for (let r = 0; r < rects.length; r += 4) if (sx + rx > rects[r] && sx - rx < rects[r + 1] && sy0 + rx * aspect > rects[r + 2] && sy0 - ry < rects[r + 3]) { over = 1; break; }
      j.fade += ((over ? 0.12 : 1) - j.fade) * Math.min(1, (s.realDt ?? dt) * 1.5);
      j.vis.value = jellyVis.value * j.fade;
    }
    // kelp: rooted below the shallows; it sinks out of view as the reef falls away
    const kv = under * (1 - ss(0.16, 0.30, d)) * (1 - warm) * (state.plates ? 0 : 1);   // the photographed reef replaces the drawn kelp
    kelpVis.value = kv; kelp.visible = kv > 0.01;
    if (kelp.visible) {
      const m = new THREE.Matrix4();
      kelpBase.forEach((k, i) => {
        const hh = -k.z * TAN, hw = hh * aspect;
        m.makeScale(k.w, k.h, 1).setPosition(k.side * k.f * hw, -hh * 1.05 - (d / 0.3) * hh * 1.6, k.z);
        kelp.setMatrixAt(i, m);
      });
      kelp.instanceMatrix.needsUpdate = true;
    }

    if (!api._mt || clock - api._mt > 0.5) {
      api._mt = clock;
      const b = blue.mesh.visible ? blue.measure(aspect, innerHeight) : { on: 0, px: 0 };
      const l = lantern.mesh.visible ? lantern.measure(aspect, innerHeight) : { on: 0, px: 0 };
      const avgDim = sc => sc.mesh.visible ? +(sc.dim.slice(0, sc.n).reduce((a, v) => a + v, 0) / sc.n).toFixed(2) : 0;
      Object.assign(api.stats, { tangOnScreen: b.on, tangPx: b.px, lanternOnScreen: l.on, lanternPx: l.px,
        silver: !!(silver && silver.mesh.visible), manta: manta.visible, turtle: turtle.visible, whale: whale.visible,
        jellies: jellies[0].g.visible ? nJ : 0, kelp: kelp.visible, tangBehindText: avgDim(blue), lanternBehindText: avgDim(lantern),
        tangBehindFrac: b.on ? +(blue.behindNow / b.on).toFixed(2) : 0, lanternBehindFrac: l.on ? +(lantern.behindNow / l.on).toFixed(2) : 0 });
    }
  };

  api.render = () => renderer.render(scene, camera);
  return api;
}
