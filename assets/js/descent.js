// The descent: one full-screen water shader plus a particle field, driven by state.{above, depth, warm, speed}.
// Loaded lazily by main.js only when WebGL is available and the visitor has not asked for reduced motion.
import * as THREE from '../vendor/three/three.module.min.js';

const FRAG = /* glsl */`
precision highp float;
uniform float uTime, uAbove, uDepth, uWarm, uHz;
uniform vec2 uRes;
varying vec2 vUv;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a*noise(p); p *= 2.03; a *= 0.5; } return v; }

float wave(vec2 p, float t){
  float h = sin(p.x*0.35 + t*0.6)*0.30 + sin(p.y*0.50 - t*0.75 + p.x*0.2)*0.22;
  h += (fbm(p*0.55 + vec2(t*0.10, t*0.07)) - 0.5)*0.9;
  h += (fbm(p*2.2 - vec2(t*0.22, 0.0)) - 0.5)*0.22;
  return h;
}
const vec3 SUN = vec3(0.16, 0.085, 0.983);
vec3 sky(vec3 rd){
  float y = max(rd.y, 0.0);
  vec3 c = mix(vec3(0.89, 0.92, 0.91), vec3(0.66, 0.77, 0.82), pow(y, 0.45));
  float s = max(dot(rd, normalize(SUN)), 0.0);
  c += vec3(1.0, 0.96, 0.88)*(pow(s, 900.0)*1.6 + pow(s, 12.0)*0.18);
  return c;
}
vec3 aboveWater(vec2 uv){
  float hz = uHz;                                // horizon in clip space: the sky holds the text
  vec3 rd = normalize(vec3(uv.x, uv.y - hz, 1.6));
  if (rd.y > 0.0) return sky(rd);
  float camH = mix(1.2, 3.6, uAbove);
  float t = camH / -rd.y;
  vec2 p = rd.xz * t;
  float e = 0.06, h = wave(p, uTime);
  vec3 n = normalize(vec3(-(wave(p+vec2(e,0.0), uTime)-h)/e*0.22, 1.0, -(wave(p+vec2(0.0,e), uTime)-h)/e*0.22));
  n = normalize(mix(n, vec3(0,1,0), clamp(t/140.0, 0.0, 0.92)));
  vec3 r = reflect(rd, n);
  float fres = 0.03 + 0.97*pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
  vec3 col = mix(vec3(0.025, 0.10, 0.14), sky(r), fres);
  col += vec3(1.0, 0.95, 0.86) * pow(max(dot(r, normalize(SUN)), 0.0), 420.0) * 3.2;
  return mix(col, vec3(0.83, 0.88, 0.88), smoothstep(40.0, 190.0, t)*0.8);
}
vec3 underwater(vec2 uv){
  float d = uDepth;
  vec3 shallow = vec3(0.10, 0.36, 0.40), mid = vec3(0.025, 0.13, 0.20), deep = vec3(0.006, 0.028, 0.050);
  vec3 col = d < 0.55 ? mix(shallow, mid, d/0.55) : mix(mid, deep, (d-0.55)/0.45);
  float up = smoothstep(-1.3, 1.2, uv.y);
  col *= mix(0.55, 1.3, up*(1.0 - d*0.7));
  // god-rays: slanted bands that fade with depth
  float x = uv.x*0.85 + uv.y*0.32;
  float r = pow(fbm(vec2(x*2.6 + uTime*0.035, uTime*0.02))*0.6 + fbm(vec2(x*6.5 - uTime*0.05, 4.0 + uTime*0.03))*0.4, 3.2) * 2.4;
  r *= smoothstep(-1.1, 1.0, uv.y) * (1.0 - smoothstep(0.12, 0.62, d));
  col += vec3(0.50, 0.82, 0.78) * r * 0.32;
  // surface shimmer seen from just below
  float sh = fbm(uv*vec2(5.0, 13.0) + vec2(uTime*0.12, uTime*0.07));
  col += vec3(0.65, 0.92, 0.88) * pow(sh, 4.0) * smoothstep(0.55, 1.0, uv.y) * (1.0 - smoothstep(0.0, 0.22, d)) * 0.7;
  // dawn on the ascent
  col = mix(col, col*vec3(1.22, 1.06, 0.92) + vec3(0.05, 0.035, 0.0)*(uv.y + 1.0), uWarm*0.55);
  col *= 1.0 - 0.30*dot(uv*0.55, uv*0.55);
  return col;
}
void main(){
  vec2 uv = (vUv*2.0 - 1.0) * vec2(uRes.x/uRes.y, 1.0);
  vec2 cuv = vec2(uv.x, vUv.y*2.0 - 1.0);
  vec3 col;
  if (uAbove <= 0.001) col = underwater(cuv);
  else {
    // the waterline rises past the lens as the visitor leaves the surface
    float line = mix(1.35, -1.35, uAbove) + sin(uv.x*3.0 + uTime*1.2)*0.035 + sin(uv.x*7.0 - uTime*1.7)*0.015;
    float under = smoothstep(line + 0.012, line - 0.012, cuv.y);
    col = mix(aboveWater(cuv), underwater(cuv), under);
    col += vec3(0.9, 1.0, 1.0) * smoothstep(0.02, 0.0, abs(cuv.y - line)) * 0.25 * (1.0 - uAbove) * step(0.02, uAbove);
  }
  col += (hash(gl_FragCoord.xy + uTime) - 0.5) / 255.0 * 2.0;   // dither against banding
  gl_FragColor = vec4(col, 1.0);
}`;

const P_VERT = /* glsl */`
uniform float uTime, uDrift, uPx, uDepth;
attribute float aBio; attribute float aSeed;
varying float vBio; varying float vAlpha;
void main(){
  vec3 p = position;
  p.y = mod(p.y + uDrift + uTime*(0.12 + aSeed*0.10), 30.0) - 15.0;   // descending: the water rises past you
  p.x += sin(uTime*0.25 + aSeed*12.0)*0.35;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float s = mix(1.0, 2.2, aSeed) * (aBio > 0.5 ? 1.8 : 1.0);
  gl_PointSize = s * uPx * (14.0 / -mv.z);
  vBio = aBio;
  float pulse = 0.55 + 0.45*sin(uTime*(0.8 + aSeed*1.6) + aSeed*40.0);
  vAlpha = aBio > 0.5 ? smoothstep(0.55, 0.85, uDepth) * pulse : 0.55;
  vAlpha *= smoothstep(-32.0, -6.0, mv.z) * (1.0 - smoothstep(-4.0, -1.5, mv.z));
}`;
const P_FRAG = /* glsl */`
precision mediump float;
uniform float uVis;
varying float vBio; varying float vAlpha;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  vec3 c = vBio > 0.5 ? vec3(0.55, 0.95, 0.90) : vec3(0.85, 0.88, 0.82);
  gl_FragColor = vec4(c, a * vAlpha * uVis);
}`;

export function start(canvas, state) {
  const small = Math.min(innerWidth, innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'low-power' });
  const scale = small ? 0.7 : 1;
  const dpr = () => Math.min(devicePixelRatio || 1, 1.5) * scale;
  renderer.setPixelRatio(dpr());
  renderer.autoClear = false;

  // background quad
  const bgScene = new THREE.Scene(), bgCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = { uTime: { value: 0 }, uAbove: { value: 1 }, uDepth: { value: 0 }, uWarm: { value: 0 }, uHz: { value: -0.72 }, uRes: { value: new THREE.Vector2(1, 1) } };
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: FRAG, depthTest: false, depthWrite: false }));
  bgScene.add(bg);

  // marine snow and a few bioluminescent specks
  const N = small ? 450 : 1100;
  const pos = new Float32Array(N * 3), bio = new Float32Array(N), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 34; pos[i * 3 + 1] = (Math.random() - 0.5) * 30; pos[i * 3 + 2] = -2 - Math.random() * 30;
    bio[i] = Math.random() < 0.07 ? 1 : 0; seed[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aBio', new THREE.BufferAttribute(bio, 1));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const pu = { uTime: { value: 0 }, uDrift: { value: 0 }, uPx: { value: dpr() }, uDepth: { value: 0 }, uVis: { value: 0 } };
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: pu, vertexShader: P_VERT, fragmentShader: P_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const pScene = new THREE.Scene(), pCam = new THREE.PerspectiveCamera(55, 1, 0.1, 60);
  pScene.add(pts);

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(dpr()); renderer.setSize(w, h, false);
    uniforms.uRes.value.set(w, h); uniforms.uHz.value = w < h ? -0.84 : -0.72; pCam.aspect = w / h; pCam.updateProjectionMatrix(); pu.uPx.value = dpr();
  }
  resize(); addEventListener('resize', resize);

  // smooth the scroll-driven values so the water eases rather than jumps
  const s = { above: state.above, depth: state.depth, warm: state.warm };
  let t0 = performance.now(), last = 0, raf = 0, drift = 0;
  const minFrame = small ? 1000 / 32 : 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < minFrame) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    const k = 1 - Math.pow(0.0015, dt);
    s.above += (state.above - s.above) * k; s.depth += (state.depth - s.depth) * k; s.warm += (state.warm - s.warm) * k;
    drift += state.speed * dt * 6;
    const t = (now - t0) / 1000;
    uniforms.uTime.value = t; uniforms.uAbove.value = s.above; uniforms.uDepth.value = s.depth; uniforms.uWarm.value = s.warm;
    pu.uTime.value = t; pu.uDrift.value = s.depth * 60 + drift; pu.uDepth.value = s.depth; pu.uVis.value = 1 - s.above;
    renderer.clear(); renderer.render(bgScene, bgCam);
    if (s.above < 0.98) renderer.render(pScene, pCam);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(raf); else { last = 0; raf = requestAnimationFrame(frame); }
  });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); canvas.classList.remove('ready'); });
  raf = requestAnimationFrame(frame);
  requestAnimationFrame(() => canvas.classList.add('ready'));
}
