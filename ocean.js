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
  }

  /* ---------- drawing ---------- */
  function draw(dt) {
    const depth = calm ? clamp(.45 + .55 * scrollY / docH, 0, 1) : clamp(scrollY / docH, 0, 1);
    const hp = calm ? 1 : clamp(scrollY / (H * 0.9), 0, 1);     // hero progress (calm pages start 'past the hero')
    const env = (1 - 0.82 * hp) * (mobile ? .7 : 1) * (calm ? .75 : 1);   // fish & bubbles fade to ~15% behind content                        // calmer behind content

    // water column
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, mix([12, 86, 150], [3, 16, 34], Math.pow(depth, .7)));
    g.addColorStop(.55, mix([5, 44, 92], [2, 9, 20], Math.pow(depth, .7)));
    g.addColorStop(1, mix([2, 16, 38], [1, 4, 10], depth));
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

    // whale: swims into the distance as the hero scrolls away
    const wa = clamp(1 - hp * 1.05, 0, 1);
    if (wa > 0.01) drawWhale(wa, hp, dt);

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
    vg.addColorStop(0, 'rgba(0,4,12,0)'); vg.addColorStop(1, 'rgba(0,4,12,.55)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }

  /* ---------- the whale: a living swimmer ----------
     - travels a slow path and turns around (narrows like a 3D turn, then mirrors)
     - tail stroke is a travelling wave, stronger just after a turn
     - body pitches with each stroke, pectoral fins sweep
     - exhales a stream of bubbles from the blowhole every few seconds */
  let whaleBubbles = [], nextBreath = 3;
  function drawWhale(alpha, hp, dt) {
    const baseW = mobile ? W * 1.05 : Math.min(W * .5, 780);
    const s = (baseW / 1000) * (1 - .62 * hp);
    // swim path: x oscillates; facing follows velocity
    const u = t * .085;                                   // ~74 s for a full lap
    const travel = Math.sin(u), vel = Math.cos(u);
    const face = clamp(vel * 5.5, -1, 1);                 // +1 right, -1 left; the turn itself takes ~1 s
    const turnBoost = 1 + .6 * (1 - Math.abs(face));      // harder strokes while turning
    const span = mobile ? W * .07 : W * .045;
    const cx = (mobile ? W * .5 : W * .725) + travel * span + hp * W * .22;
    const cy = (mobile ? H * .30 : H * .56) - hp * H * .30 + Math.sin(t * .42) * 10 + Math.sin(u * 2) * 14;
    const om = 1.55;                                      // stroke rate (rad/s)
    const pitch = .045 * Math.sin(t * om - .7) + .03 * Math.sin(u * 2 + 1) * Math.sign(face || 1);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const sx = Math.sign(face || 1) * (.18 + .82 * Math.abs(face));          // narrows during the turn, never flat
    const toScreen = (x, y) => {                          // local (0..1000, 0..420) -> screen
      let lx = (x - 500) * sx, ly = (y - 230);
      const rx = lx * cp - ly * sp, ry = lx * sp + ly * cp;
      return [cx + rx * s, cy + ry * s];
    };

    // soft glow behind body
    ctx.globalCompositeOperation = 'lighter';
    const gl = ctx.createRadialGradient(cx, cy, 10, cx, cy, 520 * s);
    gl.addColorStop(0, `rgba(80,170,255,${.22 * alpha})`); gl.addColorStop(1, 'rgba(80,170,255,0)');
    ctx.fillStyle = gl; ctx.fillRect(cx - 560 * s, cy - 560 * s, 1120 * s, 1120 * s);

    const fade = mobile ? .6 : 1;
    const levels = ['rgba(120,185,240,', 'rgba(150,205,250,', 'rgba(190,228,255,', 'rgba(235,248,255,'];
    const lvlA = [.35, .5, .72, .95];
    const sz = Math.max(1.2, (mobile ? 2.4 : 2.6) * s * 1.4);
    const amp = 34 * turnBoost;
    const finAng = .24 * Math.sin(t * om * .55 + .4), fc = Math.cos(finAng), fs = Math.sin(finAng);
    const shimmer = .88 + .12 * Math.sin(t * 2.2);        // light ripples over the back
    for (let L = 0; L < 4; L++) {
      ctx.fillStyle = levels[L] + (lvlA[L] * alpha * fade * (L === 3 ? shimmer : 1)) + ')';
      for (let i = 0; i < whale.length; i++) {
        const p = whale[i]; if (p.lvl !== L) continue;
        let x = p.x, y = p.y;
        if (p.fin) { const dx = x - 765, dy = y - 262; x = 765 + dx * fc - dy * fs; y = 262 + dx * fs + dy * fc; }
        const tail = clamp((1000 - x) / 1000, 0, 1);
        y += Math.sin(t * om - x * .0075) * amp * Math.pow(tail, 2.2);   // travelling wave, head steady
        const [X, Y] = toScreen(x, y);
        ctx.fillRect(X, Y, sz, sz);
      }
    }

    // breathing: a stream of bubbles from the blowhole
    if (!reduceMQ.matches && alpha > .3) {
      nextBreath -= dt;
      if (nextBreath <= 0) {
        const [bx, by] = toScreen(870, 148);
        const n = mobile ? 7 : 12;
        for (let k = 0; k < n; k++) whaleBubbles.push({ x: bx + rand(-6, 6) * s * 3, y: by - k * 7 * s * 2, r: rand(1.4, 4.2) * Math.max(.6, s * 1.4), v: rand(30, 60), ph: rand(0, 6.28), life: 1 });
        nextBreath = rand(5, 9);
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let k = whaleBubbles.length - 1; k >= 0; k--) {
      const b = whaleBubbles[k];
      b.y -= b.v * dt; b.x += Math.sin(t * 3 + b.ph) * dt * 10; b.life -= dt * .22;
      if (b.life <= 0 || b.y < -20) { whaleBubbles.splice(k, 1); continue; }
      const a = .55 * b.life * alpha;
      ctx.strokeStyle = `rgba(220,245,255,${a})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.283); ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(b.x - b.r * .4, b.y - b.r * .5, 1.3, 1.3);
    }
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
  function frame(now) {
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
