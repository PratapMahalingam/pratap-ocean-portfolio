/* Ocean background: dot-matrix whale, free-swimming blue fish, bubbles, light rays.
   Purely decorative. Never intercepts scroll or input. */
(() => {
  const cv = document.getElementById('ocean');
  const ctx = cv.getContext('2d', { alpha: false });
  const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const calm = document.body.dataset.scene === 'calm';   // long-read pages: no whale, fewer fish, dimmer
  const depthFill = document.getElementById('depthFill');
  const depthLabel = document.getElementById('depthLabel');

  let W = 0, H = 0, DPR = 1, mobile = false;
  let scrollY = window.scrollY, docH = 1;
  let whale = null, fishSprite = null, schools = [], bubbles = [], snow = [];
  let running = false, last = 0, t = 0, raf = 0;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const mix = (c1, c2, k) => `rgb(${c1.map((v, i) => Math.round(lerp(v, c2[i], k))).join(',')})`;
  const rand = (a, b) => a + Math.random() * (b - a);

  /* ---------- whale: sample a silhouette into a dot grid ---------- */
  function buildWhale(step) {
    const body = new Path2D();
    body.moveTo(985, 205);
    body.bezierCurveTo(972, 168, 905, 140, 800, 132);
    body.bezierCurveTo(650, 120, 480, 128, 360, 150);
    body.bezierCurveTo(270, 166, 200, 186, 150, 198);
    body.bezierCurveTo(120, 204, 98, 200, 82, 192);
    body.bezierCurveTo(62, 168, 36, 132, 8, 112);
    body.bezierCurveTo(40, 148, 56, 184, 64, 205);
    body.bezierCurveTo(52, 232, 32, 268, 8, 298);
    body.bezierCurveTo(42, 278, 72, 242, 86, 218);
    body.bezierCurveTo(104, 212, 126, 214, 156, 220);
    body.bezierCurveTo(240, 242, 360, 280, 520, 286);
    body.bezierCurveTo(680, 292, 840, 272, 930, 246);
    body.bezierCurveTo(972, 233, 992, 220, 985, 205);
    const dorsal = new Path2D();
    dorsal.moveTo(345, 158); dorsal.quadraticCurveTo(318, 126, 292, 130);
    dorsal.quadraticCurveTo(300, 150, 286, 170); dorsal.closePath();
    const fin = new Path2D();
    fin.moveTo(770, 262);
    fin.bezierCurveTo(735, 320, 672, 382, 590, 410);
    fin.bezierCurveTo(608, 384, 660, 322, 708, 268);
    fin.closePath();

    const probe = document.createElement('canvas').getContext('2d');
    const inBody = (x, y) => probe.isPointInPath(body, x, y) || probe.isPointInPath(dorsal, x, y);
    const pts = [];
    for (let y = 100; y < 420; y += step) {
      for (let x = 0; x < 1000; x += step) {
        const jx = x + (Math.random() - .5) * step * .35, jy = y + (Math.random() - .5) * step * .35;
        const isFin = probe.isPointInPath(fin, jx, jy);
        if (!isFin && !inBody(jx, jy)) continue;
        if (Math.hypot(jx - 905, jy - 196) < step * 0.9) continue; // eye
        const edge = !isFin && (!inBody(jx + step, jy) || !inBody(jx - step, jy) || !inBody(jx, jy + step) || !inBody(jx, jy - step));
        let b = 0.45 + 0.45 * (1 - clamp((jy - 120) / 170, 0, 1)); // lit from above
        if (jy > 232 && jx > 420 && Math.floor(jy / step) % 2 === 0) b = 0.95; // ventral grooves
        if (edge) b = 1;
        if (isFin) b = 0.55 + 0.4 * Math.random();
        pts.push({ x: jx, y: jy, fin: isFin, lvl: Math.min(3, Math.floor(b * 3.99)) });
      }
    }
    // tubercles along the head
    for (let i = 0; i < 9; i++) pts.push({ x: 860 + i * 13, y: 150 + i * 4 + Math.random() * 4, fin: false, lvl: 3 });
    return pts;
  }

  function buildFishSprite() {
    // blue reef-fish sprite, drawn facing right; centre at (20,8)
    const c = document.createElement('canvas'); c.width = 40; c.height = 16;
    const o = c.getContext('2d');
    const g = o.createLinearGradient(0, 2, 0, 14);
    g.addColorStop(0, '#bfeaff'); g.addColorStop(.45, '#3fa6ff'); g.addColorStop(1, '#0a4fa3');
    o.fillStyle = g;
    o.beginPath(); o.ellipse(22, 8, 14, 5, 0, 0, Math.PI * 2); o.fill();
    o.beginPath(); o.moveTo(9, 8); o.lineTo(1, 2); o.lineTo(3, 8); o.lineTo(1, 14); o.closePath(); o.fill();
    o.fillStyle = 'rgba(190,240,255,.55)'; o.fillRect(12, 7, 20, 1.2);   // lateral stripe
    o.fillStyle = '#041a33'; o.beginPath(); o.arc(31, 7, 1.3, 0, 7); o.fill();
    return c;
  }

  function buildScene() {
    mobile = W < 720;
    whale = buildWhale(mobile ? 10 : 7);
    fishSprite = fishSprite || buildFishSprite();
    // Each fish swims on its own: own heading, speed, wander and bursts.
    // A loose school bias keeps them drifting in groups without moving as a block.
    const nSchools = calm ? 2 : (mobile ? 2 : 4), perSchool = calm ? (mobile ? 8 : 14) : (mobile ? 18 : 30);
    schools = Array.from({ length: nSchools }, (_, i) => {
      const far = i % 2 === 1;
      const heading = Math.random() < .5 ? rand(-.25, .25) : Math.PI + rand(-.25, .25);
      const cx = rand(.1, .9) * W, cy = rand(.2, .8) * H;
      return {
        far, cx, cy, heading,
        alpha: far ? .34 : .66,
        fish: Array.from({ length: perSchool }, () => newFish(far, cx + rand(-120, 120), cy + rand(-50, 50), heading + rand(-.5, .5)))
      };
    });
    bubbles = Array.from({ length: calm ? (mobile ? 14 : 30) : (mobile ? 26 : 70) }, () => newBubble(true));
    snow = Array.from({ length: mobile ? 36 : 90 }, () => ({ x: rand(0, W), y: rand(0, H), r: rand(.5, 1.6), v: rand(4, 12), ph: rand(0, 6.28) }));
  }

  function newFish(far, x, y, a) {
    const base = far ? rand(16, 26) : rand(30, 48);
    return { x, y, a, v: base, base, target: base, ph: rand(0, 6.28), wf: rand(.4, 1.1),
             s: (far ? rand(.38, .5) : rand(.6, .9)), burstIn: rand(2, 8) };
  }

  function newBubble(anywhere) {
    const big = Math.random() < .12;
    return { x: rand(0, W), y: anywhere ? rand(0, H) : H + rand(10, 80), r: big ? rand(4, 9) : rand(1, 3.6), v: big ? rand(40, 70) : rand(18, 45), ph: rand(0, 6.28), w: rand(.6, 1.8) };
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, W < 720 ? 1.5 : 1.75);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    docH = Math.max(1, document.documentElement.scrollHeight - H);
    buildScene();
    if (typeof W8 !== 'undefined') { W8.init = false; wOX = null; }
  }

  /* ---------- drawing ---------- */
  function draw(dt) {
    const depth = calm ? clamp(.45 + .55 * scrollY / docH, 0, 1) : clamp(scrollY / docH, 0, 1);
    const hp = calm ? 1 : clamp(scrollY / (H * 0.9), 0, 1);     // hero progress (calm pages start 'past the hero')
    const env = (1 - 0.82 * hp) * (mobile ? .7 : 1) * (calm ? .75 : 1);   // fish & bubbles fade to ~15% behind content                        // calmer behind content

    // water column
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, mix([6, 70, 168], [4, 20, 70], Math.pow(depth, .7)));
    g.addColorStop(.55, mix([6, 40, 112], [2, 12, 48], Math.pow(depth, .7)));
    g.addColorStop(1, mix([3, 20, 72], [1, 6, 28], depth));
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    // light rays from the surface
    const rayA = (1 - depth) * (1 - .55 * hp);
    if (rayA > .02) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const x = W * (.12 + i * .17) + Math.sin(t * .18 + i * 1.7) * 40;
        const wTop = 18 + (i % 3) * 14, wBot = 140 + (i % 3) * 90, skew = W * .08 + Math.sin(t * .1 + i) * 30;
        const rg = ctx.createLinearGradient(0, 0, 0, H * .95);
        const a = rayA * (.07 + .05 * Math.sin(t * .6 + i * 2.1));
        rg.addColorStop(0, `rgba(190,232,255,${a})`); rg.addColorStop(1, 'rgba(190,232,255,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.moveTo(x - wTop, -10); ctx.lineTo(x + wTop, -10);
        ctx.lineTo(x + skew + wBot, H * .95); ctx.lineTo(x + skew - wBot, H * .95);
        ctx.closePath(); ctx.fill();
      }
      // surface shimmer
      const sg = ctx.createRadialGradient(W * .55, -H * .1, 10, W * .55, -H * .1, H * .8);
      sg.addColorStop(0, `rgba(210,240,255,${.22 * rayA})`); sg.addColorStop(1, 'rgba(210,240,255,0)');
      ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
    }

    // marine snow
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(200,230,255,.35)';
    for (const p of snow) {
      p.y -= p.v * dt * .15; p.x += Math.sin(t * .3 + p.ph) * dt * 3;
      if (p.y < -4) { p.y = H + 4; p.x = rand(0, W); }
      ctx.fillRect(p.x, p.y, p.r, p.r);
    }

    // far fish behind whale
    drawSchools(dt, true, env);

    // whale: as the hero scrolls away, its own dots disintegrate into drifting plankton;
    // scrolling back reassembles the same particles (video-to-particle-field: one stable population,
    // three stages — coherent, breakup peaking mid-way, coherent destination).
    if (!calm) {
      const raw = clamp((hp - .12) / .78, 0, 1);
      const D = reduceMQ.matches ? (hp < .5 ? 0 : 1) : raw;
      // past ~2 screens the plankton thins out and stops being drawn (cost control behind long reading)
      const far = clamp((scrollY - H * 1.6) / (H * .8), 0, 1);
      if (far < 1) drawWhale(1 - far, hp, dt, D);
    }

    drawSchools(dt, false, env);

    // bubbles
    ctx.globalCompositeOperation = 'lighter';
    for (const b of bubbles) {
      b.y -= b.v * dt; b.x += Math.sin(t * b.w + b.ph) * dt * 8;
      if (b.y < -20) Object.assign(b, newBubble(false));
      const a = (.25 + Math.min(.35, b.r / 18)) * env;
      ctx.strokeStyle = `rgba(210,240,255,${a})`;
      ctx.lineWidth = b.r > 3 ? 1.1 : .8;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.283); ctx.stroke();
      if (b.r > 2.5) { ctx.fillStyle = `rgba(255,255,255,${a * 1.2})`; ctx.fillRect(b.x - b.r * .45, b.y - b.r * .5, 1.4, 1.4); }
    }
    ctx.globalCompositeOperation = 'source-over';

    // gentle vignette keeps text edges calm
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .8);
    vg.addColorStop(0, 'rgba(1,5,26,0)'); vg.addColorStop(1, 'rgba(1,5,26,.55)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }

  /* ---------- the whale: an autonomous, touchable swimmer ----------
     Behaviours: cruise to self-chosen targets, glide, turn, breathe,
     approach a lingering pointer (curious), dart away from a tap/swipe (startle).
     Touch ripple: dots near the pointer part around it and flow back. */
  const W8 = { x: 0, y: 0, vx: 0, vy: 0, face: 1, mode: 'cruise', modeT: 0, tx: 0, ty: 0,
               phase: 0, freq: 1.5, amp: 34, init: false, breath: 3, startleCool: 0 };
  let whaleBubbles = [], wOX = null, wOY = null, lastBox = null, dU, dV, dPh, dDp;
  const ptr = { x: -9999, y: -9999, t: -99, vx: 0, vy: 0, down: false };
  function region() {
    return mobile ? { x0: W * .40, x1: W * .60, y0: H * .22, y1: H * .36, vmax: 20 }
                  : { x0: W * .66, x1: W * .80, y0: H * .46, y1: H * .66, vmax: 30 };
  }
  function pickTarget(away) {
    const R = region();
    if (away) { W8.tx = W8.x < (R.x0 + R.x1) / 2 ? R.x1 : R.x0; }
    else W8.tx = rand(R.x0, R.x1);
    W8.ty = rand(R.y0, R.y1);
  }
  function setMode(m, dur) { W8.mode = m; W8.modeT = dur; }
  function emitBubbles(n, s, burst) {
    const p = W8.headPt; if (!p) return;
    for (let k = 0; k < n; k++) whaleBubbles.push({ x: p[0] + rand(-8, 8), y: p[1] - k * (burst ? 4 : 10) * Math.max(.6, s * 2),
      r: rand(1.4, burst ? 5 : 4) * Math.max(.6, s * 1.4), v: rand(30, burst ? 90 : 60), ph: rand(0, 6.28), life: 1 });
  }
  function nearWhale(x, y, pad) {
    if (!lastBox) return false;
    return x > lastBox.x0 - pad && x < lastBox.x1 + pad && y > lastBox.y0 - pad && y < lastBox.y1 + pad;
  }
  function startle() {
    if (W8.startleCool > 0 || reduceMQ.matches) return;
    const dx = W8.x - ptr.x, dy = W8.y - ptr.y, d = Math.hypot(dx, dy) || 1;
    const R = region();
    W8.vx = dx / d * R.vmax * 3.2; W8.vy = dy / d * R.vmax * 1.6;
    setMode('startle', 1.6); W8.startleCool = 2.2; pickTarget(true);
    emitBubbles(mobile ? 10 : 18, W8.s || .5, true);
    if (wOX) for (let i = 0; i < wOX.length; i++) { wOX[i] += rand(-14, 14); wOY[i] += rand(-14, 14); }  // shimmer burst
  }
  function onMove(x, y) {
    const now = t, dt = Math.max(.016, now - ptr.t);
    ptr.vx = (x - ptr.x) / dt; ptr.vy = (y - ptr.y) / dt; ptr.x = x; ptr.y = y; ptr.t = now;
    if (Math.hypot(ptr.vx, ptr.vy) > (mobile ? 900 : 1400) && nearWhale(x, y, 0)) startle();   // fast swipe through it
  }
  addEventListener('pointermove', e => onMove(e.clientX, e.clientY), { passive: true });
  addEventListener('pointerdown', e => { onMove(e.clientX, e.clientY); if (nearWhale(e.clientX, e.clientY, 20)) startle(); }, { passive: true });
  addEventListener('touchstart', e => { const p = e.touches[0]; if (!p) return; ptr.x = p.clientX; ptr.y = p.clientY; ptr.t = t;
    if (nearWhale(p.clientX, p.clientY, 20)) startle(); }, { passive: true });
  addEventListener('touchmove', e => { const p = e.touches[0]; p && onMove(p.clientX, p.clientY); }, { passive: true });
  addEventListener('pointerleave', () => { ptr.t = -99; }, { passive: true });

  function updateWhale(dt) {
    const R = region();
    if (!W8.init) { W8.x = (R.x0 + R.x1) / 2; W8.y = (R.y0 + R.y1) / 2; pickTarget(); W8.init = true; }
    W8.modeT -= dt; W8.startleCool -= dt;
    const pointerFresh = t - ptr.t < 2.5 && ptr.x > -999;
    const pd = Math.hypot(ptr.x - W8.x, ptr.y - W8.y);
    // choose behaviour
    if (W8.mode !== 'startle') {
      if (pointerFresh && pd < Math.max(W, H) * .38) { if (W8.mode !== 'curious') setMode('curious', 9); }
      else if (W8.mode === 'curious') { setMode('cruise', rand(6, 10)); pickTarget(); }
      if (W8.modeT <= 0) {
        if (W8.mode === 'cruise' && Math.random() < .35) setMode('glide', rand(3, 5));
        else { setMode('cruise', rand(7, 13)); pickTarget(); }
      }
    } else if (W8.modeT <= 0) setMode('cruise', rand(6, 10));
    // steering
    let tx = W8.tx, ty = W8.ty, vmax = R.vmax, freq = 1.5, amp = 34;
    if (W8.mode === 'curious') { tx = clamp(ptr.x, R.x0, R.x1); ty = clamp(ptr.y, R.y0, R.y1); vmax = R.vmax * .6; freq = 1.2; amp = 26; }
    if (W8.mode === 'glide') { vmax = R.vmax * .35; freq = .55; amp = 9; }
    if (W8.mode === 'startle') { vmax = R.vmax * 3.4; freq = 3.4; amp = 58; }
    const dx = tx - W8.x, dy = ty - W8.y, d = Math.hypot(dx, dy);
    if (W8.mode === 'cruise' && d < 24) { pickTarget(); }
    const want = Math.min(vmax, d * .8);
    const dvx = (d ? dx / d * want : 0) - W8.vx, dvy = (d ? dy / d * want * .6 : 0) - W8.vy;
    const acc = W8.mode === 'startle' ? 3.5 : 1.1;
    W8.vx += dvx * Math.min(1, dt * acc); W8.vy += dvy * Math.min(1, dt * acc);
    W8.x += W8.vx * dt; W8.y += W8.vy * dt;
    // soft walls keep the whale clear of the text column
    if (W8.x < R.x0) W8.vx += (R.x0 - W8.x) * dt * 4; if (W8.x > R.x1) W8.vx -= (W8.x - R.x1) * dt * 4;
    if (W8.y < R.y0) W8.vy += (R.y0 - W8.y) * dt * 4; if (W8.y > R.y1) W8.vy -= (W8.y - R.y1) * dt * 4;
    // facing eases toward the direction of travel (~1 s turn)
    const targetFace = Math.abs(W8.vx) > 3 ? Math.sign(W8.vx) : W8.face >= 0 ? 1 : -1;
    W8.face += clamp(targetFace - W8.face, -dt * 2.2, dt * 2.2);
    // stroke: frequency and amplitude follow behaviour, phase accumulates smoothly
    W8.freq += (freq - W8.freq) * Math.min(1, dt * 2); W8.amp += (amp - W8.amp) * Math.min(1, dt * 2);
    W8.phase += W8.freq * dt;
    // breathing
    W8.breath -= dt;
    if (W8.breath <= 0 && W8.mode !== 'startle') { emitBubbles(mobile ? 7 : 12, W8.s || .5, false); W8.breath = rand(5, 10); }
  }

  function drawWhale(alpha, hp, dt, D = 0) {
    if (!reduceMQ.matches) updateWhale(dt);
    else if (!W8.init) { const R = region(); W8.x = (R.x0 + R.x1) / 2; W8.y = (R.y0 + R.y1) / 2; W8.init = true; }
    const baseW = mobile ? W * 1.05 : Math.min(W * .5, 780);
    const s = (baseW / 1000) * (1 - .25 * hp); W8.s = s;
    const cx = W8.x + hp * W * .08, cy = W8.y - hp * H * .10 + Math.sin(t * .42) * 6;
    const travel = D * D * (3 - 2 * D), breakup = Math.sin(Math.PI * D), coherent = 1 - travel;
    const speed = Math.hypot(W8.vx, W8.vy);
    const travelPitch = clamp(Math.atan2(W8.vy, Math.abs(W8.vx) + 8) * .7, -.2, .2) * (W8.face >= 0 ? 1 : -1);
    const pitch = travelPitch + .04 * Math.sin(W8.phase - .7);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const sx = Math.sign(W8.face || 1) * (.18 + .82 * Math.abs(W8.face));
    const toScreen = (x, y) => {
      const lx = (x - 500) * sx, ly = (y - 230);
      return [cx + (lx * cp - ly * sp) * s, cy + (lx * sp + ly * cp) * s];
    };
    W8.headPt = toScreen(870, 148);
    const bw = 520 * s * Math.max(.3, Math.abs(sx)), bh = 210 * s;
    lastBox = D < .3 ? { x0: cx - bw, x1: cx + bw, y0: cy - bh, y1: cy + bh } : null;

    ctx.globalCompositeOperation = 'lighter';
    const gl = ctx.createRadialGradient(cx, cy, 10, cx, cy, 520 * s);
    gl.addColorStop(0, `rgba(80,170,255,${(.22 + (W8.mode === 'startle' ? .08 : 0)) * alpha * coherent})`); gl.addColorStop(1, 'rgba(80,170,255,0)');
    ctx.fillStyle = gl; ctx.fillRect(cx - 560 * s, cy - 560 * s, 1120 * s, 1120 * s);

    if (!wOX || wOX.length !== whale.length) {
      const n = whale.length;
      wOX = new Float32Array(n); wOY = new Float32Array(n);
      // stable per-particle identity: destination in the water column, phase and depth
      dU = new Float32Array(n); dV = new Float32Array(n); dPh = new Float32Array(n); dDp = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const p = whale[i];
        dU[i] = clamp(.04 + .92 * (p.x / 1000) + rand(-.09, .09), .02, .98);
        dV[i] = clamp(.1 + .8 * ((p.y - 100) / 320) + rand(-.3, .3), .04, .96);
        dPh[i] = rand(0, 6.283); dDp[i] = rand(.35, 1);
      }
    }
    const fade = mobile ? .6 : 1;
    const levels = ['rgba(120,185,240,', 'rgba(150,205,250,', 'rgba(190,228,255,', 'rgba(235,248,255,'];
    const lvlA = [.35, .5, .72, .95];
    const sz0 = Math.max(1.2, (mobile ? 2.4 : 2.6) * s * 1.4);
    const plank = mobile ? .3 : .38;   // destination opacity: faint plankton behind reading content
    const finAng = .24 * Math.sin(W8.phase * .55 + .4) + (W8.mode === 'startle' ? .15 : 0), fc = Math.cos(finAng), fs = Math.sin(finAng);
    const shimmer = .88 + .12 * Math.sin(t * 2.2);
    const touching = !reduceMQ.matches && t - ptr.t < 1.5 && D < .3;
    const RR = mobile ? 80 : 120, RR2 = RR * RR;
    const kIn = Math.min(1, dt * 9), kOut = Math.min(1, dt * 2.6);
    for (let L = 0; L < 4; L++) {
      ctx.fillStyle = levels[L] + (lvlA[L] * alpha * fade * (L === 3 ? shimmer : 1) * (coherent + travel * plank)) + ')';
      const sz = sz0 * (1 - .45 * travel);
      const stride = D > .999 ? 3 : 1;
      for (let i = 0; i < whale.length; i += stride) {
        const p = whale[i]; if (p.lvl !== L) continue;
        let x = p.x, y = p.y;
        if (p.fin) { const dx = x - 765, dy = y - 262; x = 765 + dx * fc - dy * fs; y = 262 + dx * fs + dy * fc; }
        const tail = clamp((1000 - x) / 1000, 0, 1);
        y += Math.sin(W8.phase - x * .0075) * W8.amp * Math.pow(tail, 2.2);
        let [X, Y] = toScreen(x, y);
        // touch ripple: part around the pointer, then flow back
        let txo = 0, tyo = 0;
        if (touching) {
          const ddx = X - ptr.x, ddy = Y - ptr.y, d2 = ddx * ddx + ddy * ddy;
          if (d2 < RR2) { const d = Math.sqrt(d2) || 1, f = (RR - d) * .55; txo = ddx / d * f; tyo = ddy / d * f; }
        }
        const k = (txo || tyo) ? kIn : kOut;
        wOX[i] += (txo - wOX[i]) * k; wOY[i] += (tyo - wOY[i]) * k;
        if (D > 0) {
          // destination: a stable spot in the water, drifting slowly
          const ph = dPh[i], dp = dDp[i];
          const tx = dU[i] * W + Math.sin(t * .11 + ph) * 26 * dp, ty = dV[i] * H + Math.cos(t * .09 + ph * 1.3) * 18 * dp;
          // breakup: radial push from the whale's centre + phase turbulence, peaking mid-transition
          const rx = X - cx, ry = Y - cy, rl = Math.hypot(rx, ry) || 1;
          const bx = (rx / rl) * 140 * dp * breakup + Math.cos(ph) * W * .05 * breakup * dp;
          const by = (ry / rl) * 92 * dp * breakup + Math.sin(ph * 1.37) * H * .06 * breakup * dp;
          X = X + (tx - X) * travel + bx; Y = Y + (ty - Y) * travel + by;
        }
        ctx.fillRect(X + wOX[i], Y + wOY[i], sz, sz);
      }
    }

    ctx.globalCompositeOperation = 'lighter';
    for (let k = whaleBubbles.length - 1; k >= 0; k--) {
      const b = whaleBubbles[k];
      b.y -= b.v * dt; b.x += Math.sin(t * 3 + b.ph) * dt * 10; b.life -= dt * .22;
      if (b.life <= 0 || b.y < -20) { whaleBubbles.splice(k, 1); continue; }
      const a = .55 * b.life * alpha * coherent;
      ctx.strokeStyle = `rgba(220,245,255,${a})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.283); ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(b.x - b.r * .4, b.y - b.r * .5, 1.3, 1.3);
    }
    void speed;
  }

  function angleDiff(a, b) { let d = b - a; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; return d; }

  function drawSchools(dt, far, env) {
    ctx.globalCompositeOperation = 'source-over';
    for (const sc of schools) {
      if (sc.far !== far) continue;
      // school centre and mean heading (used only as a gentle bias)
      let mx = 0, my = 0, hx = 0, hy = 0;
      for (const f of sc.fish) { mx += f.x; my += f.y; hx += Math.cos(f.a); hy += Math.sin(f.a); }
      const n = sc.fish.length; mx /= n; my /= n;
      const meanA = Math.atan2(hy, hx);
      ctx.globalAlpha = sc.alpha * env;
      for (const f of sc.fish) {
        // 1. personal wander
        let turn = Math.sin(t * f.wf + f.ph) * .7 + Math.sin(t * f.wf * 2.3 + f.ph * 1.7) * .35;
        // 2. weak alignment + cohesion with the school
        turn += angleDiff(f.a, meanA) * .35;
        const dx = mx - f.x, dy = my - f.y, dist = Math.hypot(dx, dy);
        if (dist > 90) turn += angleDiff(f.a, Math.atan2(dy, dx)) * .45;
        // 3. stay inside the water column vertically
        if (f.y < H * .08) turn += angleDiff(f.a, .4 * Math.sign(Math.cos(f.a) || 1)) * 1.5;
        if (f.y > H * .92) turn += angleDiff(f.a, -.4 * Math.sign(Math.cos(f.a) || 1)) * 1.5;
        // keep headings mostly horizontal, like real fish
        const tilt = Math.asin(Math.max(-1, Math.min(1, Math.sin(f.a))));
        if (Math.abs(tilt) > .6) turn -= Math.sign(tilt) * Math.sign(Math.cos(f.a) || 1) * .8;
        f.a += turn * dt;
        // hard limit: no steeper than ~25 degrees from horizontal
        { const c = Math.cos(f.a) >= 0 ? 1 : -1, s = Math.sin(f.a), lim = .42;
          if (Math.abs(s) > Math.sin(lim)) f.a = c > 0 ? Math.sign(s) * lim : Math.PI - Math.sign(s) * lim; }
        // 4. occasional burst of speed
        f.burstIn -= dt;
        if (f.burstIn <= 0) { f.target = f.base * rand(1.6, 2.4); f.burstIn = rand(3, 9); }
        else if (f.v > f.base * 1.3 && Math.random() < dt * .8) f.target = f.base;
        f.v += (f.target - f.v) * Math.min(1, dt * 2.2);
        f.x += Math.cos(f.a) * f.v * dt; f.y += Math.sin(f.a) * f.v * dt;
        // wrap horizontally
        if (f.x > W + 60) f.x = -60; else if (f.x < -60) f.x = W + 60;
        // draw: face direction of travel, belly down, tail beat scales with speed
        const w = 40 * f.s, h = 16 * f.s;
        const beat = Math.sin(t * (6 + f.v * .12) + f.ph) * .07;
        const ca = Math.cos(f.a + beat), sa = Math.sin(f.a + beat);
        const flip = Math.cos(f.a) < 0 ? -1 : 1;
        ctx.setTransform(DPR * ca, DPR * sa, -DPR * sa * flip, DPR * ca * flip, DPR * f.x, DPR * f.y);
        ctx.drawImage(fishSprite, -w / 2, -h / 2, w, h);
      }
    }
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalAlpha = 1;
  }

  /* ---------- loop & lifecycle ---------- */
  // Behind reading content the scene is faint, so it repaints at ~30 fps there to save battery.
  // In the hero (and while the whale is visible) it runs at the display's full rate.
  function frame(now) {
    const behind = calm || scrollY > H * 1.1;
    if (behind && now - last < 30) { raf = running ? requestAnimationFrame(frame) : 0; return; }
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; t += dt;
    draw(dt);
    raf = running ? requestAnimationFrame(frame) : 0;
  }
  function start() {
    if (reduceMQ.matches) { running = false; cancelAnimationFrame(raf); t = 4; draw(0); return; }
    if (running) return;
    running = true; last = performance.now(); raf = requestAnimationFrame(frame);
  }
  function stop() { running = false; cancelAnimationFrame(raf); }

  let scrollQueued = false;
  function onScroll() {
    scrollY = window.scrollY;
    if (scrollQueued) return; scrollQueued = true;
    requestAnimationFrame(() => {
      scrollQueued = false;
      const d = clamp(scrollY / docH, 0, 1);
      if (depthFill) depthFill.style.height = (d * 100).toFixed(1) + '%';
      if (depthLabel) depthLabel.textContent = Math.round(d * 1200) + ' m';
      if (!running) draw(0); // reduced motion: static frame that follows depth
    });
  }

  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { resize(); if (!running) draw(0); }, 150); }, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  reduceMQ.addEventListener?.('change', () => { stop(); start(); });
  window.addEventListener('load', () => { docH = Math.max(1, document.documentElement.scrollHeight - H); });

  resize(); onScroll(); start();

})();
