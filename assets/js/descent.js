// The descent: one full-screen water shader with five environments blended by depth, plus a particle
// field. Driven by state.{above, depth, warm, speed, px, py, pa} from main.js.
// Loaded lazily only when WebGL is available and a GPU is present. Under reduced motion it opens in Calm, held still.
//
// Environments (depth d is sqrt(metres / 4200)):
//   surface    sky, sun and a wind-driven sea seen from above
//   sunlit     0–200 m    reef shelf below, caustic light, strong rays, rising bubbles
//   twilight   200–1000 m canyon walls in three layers of blue haze that slide past as you sink
//   midnight   1000–4000 m near darkness; bioluminescence answers the cursor
//   abyss      4000 m+    a bathymetric seafloor, read by a sonar sweep (the Observatory)
//   ascent     the Horizon: light returns from above
// Signature interaction: click or tap anywhere in the water to send a sonar ping. It rings outward,
// lights up the particles it passes and, in the deep, wakes the bioluminescence.
import * as THREE from '../vendor/three/three.module.min.js';
import { createMarine } from './marine.js';

const FRAG = /* glsl */`
precision highp float;
uniform float uTime, uAbove, uDepth, uWarm, uHz, uPa, uPingT;
uniform vec2 uRes, uPtr, uPing;
uniform sampler2D uPA, uPB, uRead; uniform vec2 uPAr; uniform float uPlates;   // photographic plates (shallow reef, open blue)
varying vec2 vUv;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a*noise(p); p *= 2.03; a *= 0.5; } return v; }
float fbm3(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 3; i++){ v += a*noise(p); p *= 2.07; a *= 0.5; } return v; }
// ridged noise sharpened into the bright web that sunlight makes on a sea floor
float caustic(vec2 p, float t){
  vec2 w = vec2(fbm3(p*0.7 + t*0.05), fbm3(p*0.7 - t*0.04 + 3.1));
  float a = 1.0 - abs(noise(p*1.6 + w*2.2 + t*0.20)*2.0 - 1.0);
  float b = 1.0 - abs(noise(p*2.3 - w*1.7 - t*0.16 + 7.0)*2.0 - 1.0);
  return pow(a, 7.0)*0.7 + pow(b, 9.0)*0.6;
}

float wave(vec2 p, float t){
  float h = sin(p.x*0.35 + t*0.6)*0.30 + sin(p.y*0.50 - t*0.75 + p.x*0.2)*0.22;
  h += (fbm(p*0.55 + vec2(t*0.10, t*0.07)) - 0.5)*0.9;
  h += (fbm3(p*2.2 - vec2(t*0.22, 0.0)) - 0.5)*0.22;
  return h;
}
const vec3 SUN = vec3(0.16, 0.085, 0.983);
vec3 sky(vec3 rd){
  float y = max(rd.y, 0.0);
  vec3 c = mix(vec3(0.89, 0.92, 0.91), vec3(0.62, 0.75, 0.81), pow(y, 0.45));
  float s = max(dot(rd, normalize(SUN)), 0.0);
  c += vec3(1.0, 0.96, 0.88)*(pow(s, 900.0)*1.6 + pow(s, 12.0)*0.20);
  // a few high, thin clouds
  vec2 q = rd.xz / max(rd.y, 0.04) * 0.6;
  c = mix(c, vec3(0.97, 0.98, 0.97), smoothstep(0.55, 0.85, fbm3(q + uTime*0.006)) * smoothstep(0.0, 0.25, y) * 0.55);
  return c;
}
vec3 aboveWater(vec2 uv){
  vec3 rd = normalize(vec3(uv.x, uv.y - uHz, 1.6));
  if (rd.y > 0.0) return sky(rd);
  float camH = mix(1.2, 3.6, uAbove);
  float t = camH / -rd.y;
  vec2 p = rd.xz * t;
  float e = 0.06, h = wave(p, uTime);
  vec3 n = normalize(vec3(-(wave(p+vec2(e,0.0), uTime)-h)/e*0.22, 1.0, -(wave(p+vec2(0.0,e), uTime)-h)/e*0.22));
  n = normalize(mix(n, vec3(0,1,0), clamp(t/140.0, 0.0, 0.92)));
  vec3 r = reflect(rd, n);
  float fres = 0.03 + 0.97*pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
  vec3 body = mix(vec3(0.03, 0.13, 0.16), vec3(0.05, 0.24, 0.26), clamp(h + 0.4, 0.0, 1.0));   // sub-surface colour in the troughs
  vec3 col = mix(body, sky(r), fres);
  col += vec3(1.0, 0.95, 0.86) * pow(max(dot(r, normalize(SUN)), 0.0), 420.0) * 3.4;
  return mix(col, vec3(0.83, 0.88, 0.88), smoothstep(40.0, 190.0, t)*0.8);
}

float ridge(float x, float seed, float f){ return fbm(vec2(x*f + seed, seed*1.7)); }

vec3 underwater(vec2 uv, vec2 suv){
  float d = uDepth, t = uTime;
  // kept in step with biomes() in marine.js
  float wS = 1.0 - smoothstep(0.28, 0.42, d);                          // sunlit, through the first half of the Exploration
  float wT = smoothstep(0.28, 0.42, d) * (1.0 - smoothstep(0.50, 0.60, d)); // twilight
  float wM = smoothstep(0.50, 0.60, d) * (1.0 - smoothstep(0.90, 0.975, d)); // midnight
  float wA = smoothstep(0.90, 0.975, d);                               // abyss
  float lift = uWarm;                                                  // ascent brings the light back

  // open-water colour
  vec3 cS = vec3(0.09, 0.40, 0.43), cT = vec3(0.025, 0.12, 0.22), cM = vec3(0.004, 0.018, 0.035), cA = vec3(0.006, 0.026, 0.040);
  vec3 col = cS*wS + cT*wT + cM*wM + cA*wA;
  col = mix(col, vec3(0.07, 0.33, 0.38), lift*0.75);
  float up = smoothstep(-1.2, 1.1, uv.y);
  col *= mix(0.5, 1.35, up*(1.0 - d*0.6));

  // rays: strong in the shallows, returning on the ascent
  float rayAmt = max(wS + wT*0.35, lift*0.8);
  if (rayAmt > 0.01){
    float x = uv.x*0.8 + uv.y*0.34;
    float r = pow(fbm(vec2(x*2.4 + t*0.03, t*0.02))*0.6 + fbm3(vec2(x*7.0 - t*0.05, 4.0 + t*0.03))*0.4, 3.0) * 2.6;
    r *= smoothstep(-1.0, 1.0, uv.y);
    col += vec3(0.55, 0.88, 0.82) * r * 0.36 * rayAmt;
    // the bright, rippling ceiling just below the surface
    float sh = fbm3(uv*vec2(4.0, 11.0) + vec2(t*0.12, t*0.07));
    col += vec3(0.7, 0.95, 0.9) * pow(sh, 3.5) * smoothstep(0.5, 1.0, uv.y) * 0.9 * max(wS*(1.0 - d*4.0), lift*0.5);
  }

  // photographic plates: a real reef in the shallows and open water below it, graded into the water,
  // softened with distance and lit by moving caustics; they slide up and away as the visitor sinks
  if (uPlates > 0.5 && (wS + wT) > 0.01){
    float sa = uRes.x / uRes.y, drop = clamp(d / 0.40, 0.0, 1.4);
    vec2 par = (uPtr - 0.5) * 0.012;
    vec2 ca = sa > uPAr.x ? vec2(1.0, uPAr.x / sa) : vec2(sa / uPAr.x, 1.0);
    vec2 a = (suv - 0.5) * ca / 1.06 + 0.5 + par + vec2(0.0, -drop*0.34);          // the reef sinks out of view
    float rd = texture2D(uRead, vec2(suv.x, 1.0 - suv.y)).r;                               // where the words are
    vec3 pa = texture2D(uPA, a, drop*2.5 + rd*1.2).rgb;                              // softer (out of focus) under text
    pa = pow(pa, vec3(1.08));
    float lum = dot(pa, vec3(0.3, 0.55, 0.15));
    pa = mix(vec3(lum) * vec3(0.75, 1.05, 1.08), pa, 0.82);
    pa = mix(vec3(0.16, 0.36, 0.40), pa, 0.86 - rd*0.16);                             // lower contrast, more so behind text
    pa *= vec3(0.78, 1.0, 1.04);                                                     // red is the first light the sea takes
    pa += vec3(0.75, 1.0, 0.9) * caustic(a*vec2(9.0, 7.0), t) * smoothstep(0.15, 0.6, lum) * 0.22 * (1.0 - drop*0.6);
    float hazeA = clamp(0.24 + drop*0.7 + rd*0.12, 0.0, 1.0);
    float showA = wS * smoothstep(1.02, 0.94, a.y) * smoothstep(-0.02, 0.06, a.y);   // fades at the plate's own edges
    col = mix(col, mix(pa * 1.04, col, hazeA), showA);
    vec2 cb = sa > uPAr.y ? vec2(1.0, uPAr.y / sa) : vec2(sa / uPAr.y, 1.0);
    vec2 b = (suv - 0.5) * cb / 1.1 + 0.5 + par*1.6 + vec2(0.0, (d - 0.35)*0.5);
    vec3 pb = texture2D(uPB, b, 2.0 + rd*2.0).rgb * vec3(0.62, 0.92, 1.06);
    float showB = wT * smoothstep(1.02, 0.9, b.y) * smoothstep(-0.02, 0.1, b.y) * (1.0 - smoothstep(0.42, 0.58, d));
    col = mix(col, mix(pb, col, 0.45 + 0.4*smoothstep(0.38, 0.56, d)), showB);
  }

  // sunlit: a reef shelf with caustics; it falls away below as you sink (procedural, when there are no plates)
  if (wS > 0.01 && uPlates < 0.5){
    float drop = d / 0.40;                               // the reef falls away through the Exploration
    float floorY = -0.30 - drop*1.05 - uv.x*0.10 + (fbm(vec2(uv.x*1.3, 2.0)) - 0.5)*0.45;
    float onFloor = smoothstep(floorY + 0.015, floorY - 0.015, uv.y);
    if (onFloor > 0.0){
      float depthIn = clamp((floorY - uv.y)*1.5, 0.0, 1.0);
      float z = 1.0 / (0.16 + depthIn);                    // cheap perspective: far at the shelf edge, near at the bottom
      vec2 fp = vec2(uv.x * z, z) * 0.9;
      float far = exp(-z*0.28);                            // detail fades into haze with distance
      vec3 sand = mix(vec3(0.20, 0.42, 0.40), vec3(0.32, 0.50, 0.44), fbm3(fp*1.5));
      float rock = smoothstep(0.55, 0.75, fbm(fp*0.6 + 11.0));
      sand = mix(sand, vec3(0.06, 0.18, 0.20), rock*0.8);
      sand += vec3(0.75, 1.0, 0.9) * caustic(fp*1.1, t) * (0.75 - rock*0.4) * far;
      sand = mix(sand, cS*1.05, clamp((1.0 - far)*0.75 + drop*0.5, 0.0, 1.0));      // haze with distance
      col = mix(col, sand, onFloor * wS);
    }
    // coral heads and lacy sea fans along the shelf edge, softened by distance and the loss of red light
    float coralTop = floorY + (0.11*pow(fbm3(vec2(uv.x*4.5, 1.0)), 1.4) + 0.07*pow(abs(sin(uv.x*7.0 + fbm3(vec2(uv.x*2.5, 5.0))*5.0)), 6.0)) * (1.0 - drop*0.5);
    if (uv.y < coralTop + 0.01 && uv.y > floorY - 0.02){
      float band = max(coralTop - floorY, 0.001);
      float lace = smoothstep(0.42, 0.60, fbm3(vec2(uv.x*30.0, uv.y*20.0 - uv.x*4.0)));
      float k = smoothstep(coralTop + 0.006, coralTop - 0.006, uv.y) * mix(lace, 1.0, smoothstep(coralTop - band*0.2, floorY, uv.y));
      vec3 cc = mix(vec3(0.46, 0.26, 0.26), vec3(0.48, 0.40, 0.22), fbm3(vec2(uv.x*3.5, 3.0)));
      cc = mix(cc, vec3(0.10, 0.26, 0.27), 0.55);
      cc *= 0.55 + 0.35*caustic(uv*vec2(5.0, 7.0), t) + 0.35*smoothstep(floorY, coralTop, uv.y);
      cc = mix(cc, cS*1.05, clamp(drop*0.55, 0.0, 0.8));
      col = mix(col, cc, k * wS * 0.92);
    }
  }

  // twilight: canyon walls in three hazy layers that rise past as you sink
  if (wT > 0.01){
    float prog = clamp((d - 0.16)/0.40, 0.0, 1.0);
    for (int i = 0; i < 3; i++){
      float fi = float(i);
      float speed = 0.9 + fi*0.9;                         // nearer layers move faster
      float base = -1.25 + fi*0.18 - prog*speed*0.9 + 0.55;
      float side = abs(uv.x) * (0.55 + fi*0.12);
      float edge = base + side*side*(0.9 - fi*0.15) + (ridge(uv.x, 3.0 + fi*7.0, 1.4 + fi*0.8) - 0.5)*(0.5 - fi*0.08);
      float m = smoothstep(edge + 0.01, edge - 0.01, uv.y);
      vec3 wall = mix(cT*0.72, cT*0.28, fi/2.0);
      wall += vec3(0.12, 0.30, 0.36) * pow(fbm3(vec2(uv.x*3.0, uv.y*6.0) + fi), 3.0) * 0.10 * (1.0 - fi*0.4);
      wall += vec3(0.10, 0.25, 0.30) * smoothstep(0.03, 0.0, abs(uv.y - edge)) * (0.35 - fi*0.1);   // faint rim light on each ridge   // faint relief
      col = mix(col, wall, m * wT * (1.0 - 0.65*uPlates));
    }
    // marine haze
    col += vec3(0.05, 0.14, 0.22) * fbm3(uv*1.2 + vec2(t*0.02, 0.0)) * 0.25 * wT;
  }

  // midnight: darkness, a few slow light-strings, and light where the cursor moves
  if (wM > 0.01){
    for (int i = 0; i < 3; i++){
      float fi = float(i);
      float cx = sin(t*0.05 + fi*2.1)*1.1 + (fi - 1.0)*0.9;
      float sx = cx + sin(uv.y*(1.6 + fi*0.4) + t*(0.25 + fi*0.07) + fi)*0.18;
      float beads = pow(0.5 + 0.5*sin(uv.y*38.0 - t*(1.2 + fi*0.3) + fi*5.0), 6.0);
      float glow = exp(-abs(uv.x - sx)*90.0) * (0.25 + beads*0.9) * smoothstep(-1.1, -0.2, uv.y - fi*0.2 + 0.5) * smoothstep(1.2, 0.3, uv.y + fi*0.15);
      col += vec3(0.30, 0.95, 0.85) * glow * 0.20 * wM;
    }
    float pd = length((suv - uPtr) * vec2(uRes.x/uRes.y, 1.0));
    col += vec3(0.20, 0.75, 0.70) * exp(-pd*pd*16.0) * 0.08 * uPa * wM;
  }

  // abyss: bathymetric floor read by a sonar sweep
  if (wA > 0.01){
    float hz = -0.05;
    if (uv.y < hz){
      float z = 1.4 / (hz - uv.y + 0.02);
      vec2 p = vec2(uv.x*z, z);
      float h = fbm(p*0.22 + 4.0);
      float lines = smoothstep(0.08, 0.0, abs(fract(h*14.0) - 0.5) - 0.42);
      float fade = exp(-z*0.09);
      vec3 floorC = mix(vec3(0.01, 0.04, 0.06), vec3(0.03, 0.09, 0.11), h);
      float sweepR = fract(t*0.07)*26.0;
      float sweep = exp(-abs(length(p - vec2(0.0, 4.0)) - sweepR)*1.3);
      floorC += vec3(0.25, 0.85, 0.80) * lines * (0.10 + sweep*0.9) * fade;
      col = mix(col, floorC, smoothstep(hz, hz - 0.05, uv.y) * wA * (1.0 - lift));
    }
  }

  // sonar ping (signature interaction): an expanding ring from where the visitor clicked
  float age = t - uPingT;
  if (age < 4.0){
    float pd = length((suv - uPing) * vec2(uRes.x/uRes.y, 1.0));
    float rr = age * 0.9;
    float ring = exp(-abs(pd - rr)*42.0) * (1.0 - age/4.0);
    col += vec3(0.45, 1.0, 0.92) * ring * mix(0.18, 0.55, d);
  }

  col *= 1.0 - 0.32*dot(uv*0.55, uv*0.55);
  // reading veil: under text (the soft, blurred mask, never a box) the water is held dark enough for
  // light text to keep 4.5:1; elsewhere the shallows stay as bright as they are
  float rv = texture2D(uRead, vec2(suv.x, 1.0 - suv.y)).r;
  if (rv > 0.001){
    vec3 lin = pow(max(col, vec3(0.0)), vec3(2.2));
    float L = dot(lin, vec3(0.2126, 0.7152, 0.0722));
    float k = min(1.0, 0.062 / max(L, 1e-4));
    col *= mix(1.0, pow(k, 1.0/2.2), rv);
  }
  return col;
}

void main(){
  vec2 uv = (vUv*2.0 - 1.0) * vec2(uRes.x/uRes.y, 1.0);
  vec2 cuv = vec2(uv.x, vUv.y*2.0 - 1.0);
  vec3 col;
  if (uAbove <= 0.001) col = underwater(cuv, vUv);
  else {
    // the waterline rises past the lens as the visitor leaves the surface
    float line = mix(1.35, -1.35, uAbove) + sin(uv.x*3.0 + uTime*1.2)*0.035 + sin(uv.x*7.0 - uTime*1.7)*0.015;
    float under = smoothstep(line + 0.012, line - 0.012, cuv.y);
    col = mix(aboveWater(cuv), under > 0.0 ? underwater(cuv, vUv) : vec3(0.0), under);
    col += vec3(0.9, 1.0, 1.0) * smoothstep(0.02, 0.0, abs(cuv.y - line)) * 0.25 * (1.0 - uAbove) * step(0.02, uAbove);
  }
  col += (hash(gl_FragCoord.xy + uTime) - 0.5) / 255.0 * 2.0;   // dither against banding
  gl_FragColor = vec4(col, 1.0);
}`;

const P_VERT = /* glsl */`
uniform float uTime, uDrift, uPx, uDepth, uShallow, uPingT, uPa;
uniform vec2 uPing, uPtr, uAspect;
attribute float aBio; attribute float aSeed;
varying float vBio; varying float vAlpha; varying float vLit;
void main(){
  vec3 p = position;
  // shallow water: bubbles rise; deeper: marine snow, with the water rising past you as you sink
  float rise = uShallow * (0.6 + aSeed*0.8);
  p.y = mod(p.y + uDrift + uTime*(0.12 + aSeed*0.10 + rise), 30.0) - 15.0;
  p.x += sin(uTime*0.25 + aSeed*12.0)*0.35 + sin(uTime*2.0 + aSeed*30.0)*0.05*uShallow;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vec2 sp = gl_Position.xy / gl_Position.w * 0.5 + 0.5;
  // light from the ping ring and from the cursor
  float age = uTime - uPingT;
  float pd = length((sp - uPing) * uAspect);
  float ring = age < 4.0 ? exp(-abs(pd - age*0.9)*10.0) * (1.0 - age/4.0) : 0.0;
  float near = exp(-pow(length((sp - uPtr) * uAspect), 2.0) * 30.0) * uPa;
  vLit = ring + near * smoothstep(0.4, 0.7, uDepth);
  float s = mix(1.0, 2.2, aSeed) * (aBio > 0.5 ? 1.8 : 1.0) * mix(1.0, 1.5, uShallow) * (1.0 + vLit*0.8);
  gl_PointSize = s * uPx * (14.0 / -mv.z);
  vBio = aBio;
  float pulse = 0.55 + 0.45*sin(uTime*(0.8 + aSeed*1.6) + aSeed*40.0);
  vAlpha = aBio > 0.5 ? (smoothstep(0.5, 0.8, uDepth) * pulse + vLit) : 0.5 + vLit;
  vAlpha *= smoothstep(-32.0, -6.0, mv.z) * (1.0 - smoothstep(-4.0, -1.5, mv.z));
}`;
const P_FRAG = /* glsl */`
precision highp float;
uniform float uVis, uShallow;
varying float vBio; varying float vAlpha; varying float vLit;
void main(){
  vec2 q = gl_PointCoord - 0.5;
  float d = length(q);
  // bubbles read as rings in the shallows; specks elsewhere
  float speck = smoothstep(0.5, 0.0, d);
  float bubble = smoothstep(0.5, 0.42, d) * smoothstep(0.25, 0.42, d) + smoothstep(0.2, 0.0, length(q + 0.15))*0.6;
  float a = mix(speck, bubble, uShallow * (1.0 - vBio));
  vec3 c = vBio > 0.5 ? vec3(0.55, 0.95, 0.90) : mix(vec3(0.85, 0.88, 0.82), vec3(0.6, 1.0, 0.95), clamp(vLit, 0.0, 1.0));
  gl_FragColor = vec4(c, a * clamp(vAlpha, 0.0, 1.5) * uVis);
}`;

export function start(canvas, state) {
  const small = Math.min(innerWidth, innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'low-power' });
  // phones render the water at reduced resolution and frame rate; it is soft, blurry water anyway
  const scale = small ? 0.55 : 0.85;
  const dpr = () => Math.min(devicePixelRatio || 1, 1.5) * scale;
  renderer.setPixelRatio(dpr());
  renderer.autoClear = false;
  renderer.info.autoReset = false;   // one frame is several render calls; count them together

  const bgScene = new THREE.Scene(), bgCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    uTime: { value: 0 }, uAbove: { value: 1 }, uDepth: { value: 0 }, uWarm: { value: 0 }, uHz: { value: -0.8 },
    uRes: { value: new THREE.Vector2(1, 1) }, uPtr: { value: new THREE.Vector2(0.5, 0.5) }, uPa: { value: 0 },
    uPing: { value: new THREE.Vector2(0.5, 0.5) }, uPingT: { value: -100 },
    uPA: { value: null }, uPB: { value: null }, uRead: { value: null }, uPAr: { value: new THREE.Vector2(1.5, 1.5) }, uPlates: { value: 0 },
  };
  // Plates: real underwater photographs as the far layer (?bg=procedural keeps the drawn reef, for comparison)
  {
    const blank = new THREE.DataTexture(new Uint8Array([20, 90, 100, 255]), 1, 1); blank.needsUpdate = true;
    uniforms.uPA.value = uniforms.uPB.value = blank;
    const want = (/[?&]bg=(\w+)/.exec(location.search) || [])[1] || 'plates';
    if (want === 'plates') {
      const portrait = innerWidth < innerHeight, sz = portrait ? 'p' : (innerWidth > 1100 ? 'l' : 'm');
      const load = (name, slot, ax) => new THREE.TextureLoader().load(`assets/media/plates/${name}-${sz}.webp`, tx => {
        tx.colorSpace = THREE.NoColorSpace; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.anisotropy = 2;
        uniforms[slot].value = tx; uniforms.uPAr.value[ax] = tx.image.width / tx.image.height;
        if (uniforms.uPA.value !== blank && uniforms.uPB.value !== blank) { uniforms.uPlates.value = 1; state.plates = true; }
      }, undefined, () => {});
      load('reef', 'uPA', 'x'); load('blue', 'uPB', 'y');
    }
  }
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: FRAG, depthTest: false, depthWrite: false }));
  bgScene.add(bg);

  const N = small ? 380 : 1000;
  const pos = new Float32Array(N * 3), bio = new Float32Array(N), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 34; pos[i * 3 + 1] = (Math.random() - 0.5) * 30; pos[i * 3 + 2] = -2 - Math.random() * 30;
    bio[i] = Math.random() < 0.09 ? 1 : 0; seed[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aBio', new THREE.BufferAttribute(bio, 1));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const pu = {
    uTime: { value: 0 }, uDrift: { value: 0 }, uPx: { value: dpr() }, uDepth: { value: 0 }, uVis: { value: 0 }, uShallow: { value: 0 },
    uPing: uniforms.uPing, uPingT: uniforms.uPingT, uPtr: uniforms.uPtr, uPa: uniforms.uPa, uAspect: { value: new THREE.Vector2(1, 1) },
  };
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: pu, vertexShader: P_VERT, fragmentShader: P_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const pScene = new THREE.Scene(), pCam = new THREE.PerspectiveCamera(55, 1, 0.1, 160);
  pScene.add(pts);

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(dpr()); renderer.setSize(w, h, false);
    uniforms.uRes.value.set(w, h); uniforms.uHz.value = w < h ? -0.86 : -0.8;
    pCam.aspect = w / h; pCam.updateProjectionMatrix(); pu.uPx.value = dpr(); pu.uAspect.value.set(w / h, 1);
  }
  resize(); addEventListener('resize', resize);

  // Marine life. Quality tier from the device, then a frame-time governor steps it down if frames run long.
  const q = /[?&]tier=(high|mid|low)\b/.exec(location.search);
  const modest = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  let tier = q ? q[1] : small || modest ? 'mid' : 'high';
  const marine = createMarine(renderer, pCam, state, tier);
  marine.setTier(tier);
  let calm = state.view === 'calm'; marine.setCalm(calm);
  uniforms.uRead.value = marine.readMask;
  // governor levels below the tiers: 'lean' drops the drifting particles and more resolution, 'still' stops the animation
  // and draws only when the visitor scrolls. Each step needs a sustained slow spell; nothing steps back up mid-visit.
  const gov = { ema: 0, n: 0, pinned: !!q, level: 0, steps: [] };
  const ocean = window.__ocean = { tier, fps: 0, stats: marine.stats, runs: marine.runs, marine, info: renderer.info, gov };

  // Sonar ping: any click or tap on the water itself (not on text, links or controls) while below the surface.
  let clock = 0;
  addEventListener('click', e => {
    if (state.above > 0.5 || state.view === 'calm') return;
    if (e.target.closest('a,button,input,select,textarea,summary,details,figure,table,svg,video,iframe,.chart,.creds')) return;
    uniforms.uPing.value.set(e.clientX / innerWidth, 1 - e.clientY / innerHeight);
    uniforms.uPingT.value = clock;
    marine.ping(e.clientX / innerWidth, 1 - e.clientY / innerHeight, clock);
    state.pinged = true; document.body.classList.remove('ping-on');
  }, { passive: true });
  state.ping = (x = 0.5, y = 0.45) => { uniforms.uPing.value.set(x, y); uniforms.uPingT.value = clock; marine.ping(x, y, clock); };

  const s = { above: state.above, depth: state.depth, warm: state.warm, pa: 0, px: 0.5, py: 0.5 };
  let last = 0, raf = 0, drift = 0, ts = state.view === 'calm' ? (state.still ? 0 : 0.5) : 1, drawn = null;
  const minFrame = small ? 1000 / 30 : 0;
  // QA close-ups: ?inspect=<creature>&d=<depth> holds the water at one depth with the surface out of view
  const inspectD = marine.inspect ? parseFloat((/[?&]d=([\d.]+)/.exec(location.search) || [])[1] || '0.3') : -1;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < minFrame) return;
    const raw = (now - (last || now)) / 1000, dt0 = Math.min(0.05, raw); last = now;   // raw (uncapped) feeds the governor
    // Ocean runs at full speed; Calm slows the whole sea to half; Calm with reduced motion (or the governor's last
    // step) holds it still and redraws only when the view changes
    if (calm !== (state.view === 'calm')) { calm = state.view === 'calm'; marine.setCalm(calm); }
    const still = (calm && state.still) || gov.level >= 2;
    const tsWant = still ? 0 : calm ? 0.5 : 1;
    ts += (tsWant - ts) * Math.min(1, dt0 * 2); if (Math.abs(ts - tsWant) < 0.01) ts = tsWant;
    const dt = dt0 * ts;
    const k = 1 - Math.pow(0.0015, still ? 0.2 : dt0);
    if (inspectD >= 0) { state.depth = inspectD; state.above = 0; state.warm = 0; }
    s.above += (state.above - s.above) * k; s.depth += (state.depth - s.depth) * k; s.warm += (state.warm - s.warm) * k;
    s.px += ((state.px ?? 0.5) - s.px) * k * 0.6; s.py += ((state.py ?? 0.5) - s.py) * k * 0.6;
    s.pa += ((calm ? 0 : state.pa || 0) - s.pa) * k * 0.3; if (state.pa) state.pa *= 0.985;   // the light fades when the cursor rests
    drift += (state.speed || 0) * dt * 6;
    clock += dt;
    if (still) {   // nothing moves: draw only when depth, size or the reading layout changes
      const key = `${s.above.toFixed(3)}|${s.depth.toFixed(4)}|${s.warm.toFixed(3)}|${scrollY}|${innerWidth}x${innerHeight}|${state.plates ? 1 : 0}`;
      if (key === drawn) return;
      drawn = key;
    } else drawn = null;
    uniforms.uTime.value = clock; uniforms.uAbove.value = s.above; uniforms.uDepth.value = s.depth; uniforms.uWarm.value = s.warm;
    uniforms.uPtr.value.set(s.px, s.py); uniforms.uPa.value = s.pa;
    pu.uTime.value = clock; pu.uDrift.value = s.depth * 60 + drift; pu.uDepth.value = s.depth;
    pu.uVis.value = (1 - s.above) * (calm ? 0.45 : 1) * (gov.level >= 1 ? 0 : 1);   // Calm: fewer motes in the water
    pu.uShallow.value = Math.max(0, 1 - s.depth / 0.2) * (1 - s.warm);
    s.realDt = still ? 0.5 : dt0;   // fading behind the text still happens when the sea is held still
    if (s.above < 0.98) {
      if (still && !gov.settled) {   // before the first still frame, let the schools find open water
        for (let i = 0; i < 180; i++) { clock += 1 / 30; s.realDt = 1 / 30; marine.update(1 / 30, clock, s); }
        gov.settled = true; s.realDt = 0.5;
      }
      marine.update(dt, clock, s);
    }
    renderer.info.reset();
    renderer.clear(); renderer.render(bgScene, bgCam);
    if (s.above < 0.98) { marine.render(); if (pu.uVis.value > 0.01) renderer.render(pScene, pCam); }
    // governor: if frames run well over budget for a couple of seconds, shed fish and resolution
    // governor: frames that run well over budget for a sustained spell (about two seconds) shed detail, one step at a time:
    // high -> mid -> low fish counts, then 'lean' (no particles, lower resolution), then 'still' (the scene stops moving)
    if (!still && dt0 > 0 && performance.now() > gov.t0 + 3000) {
      const rf = Math.min(raw, 0.5); gov.ema += (rf - gov.ema) * Math.min(0.3, rf * 3); gov.n += rf;   // time-weighted, so slow devices react as fast as quick ones
      ocean.fps = Math.round(1 / Math.max(gov.ema, 1e-3));
      const budget = (minFrame || 16.7) / 1000;
      const limit = gov.level >= 1 ? 1 / 15 : budget * (small ? 1.5 : 1.7);   // the sea is only held still below ~15 fps
      if (!gov.pinned && gov.n > 2.5 && gov.ema > limit) {   // ~2.5 s below ~20 fps (phone) or ~35 fps (desktop)
        if (tier !== 'low') { tier = tier === 'high' ? 'mid' : 'low'; ocean.tier = tier; marine.setTier(tier); }
        else gov.level++;
        renderer.setPixelRatio(renderer.getPixelRatio() * 0.8);
        gov.steps.push({ at: Math.round(performance.now()), fps: ocean.fps, to: gov.level ? ['', 'lean', 'still'][Math.min(2, gov.level)] : tier });
        gov.n = 0; gov.ema = budget;
      }
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(raf); else { last = 0; raf = requestAnimationFrame(frame); }
  });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); canvas.classList.remove('ready'); });
  gov.t0 = performance.now();
  raf = requestAnimationFrame(frame);
  requestAnimationFrame(() => canvas.classList.add('ready'));
}
