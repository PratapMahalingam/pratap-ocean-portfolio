// Ocean Portfolio — page controller.
// One value drives everything: how deep the visitor is. Scroll stays native; nothing is pinned.
const root = document.documentElement;
const body = document.body;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { above: 1, depth: 0, warm: 0, speed: 0 };

// Viewing modes. Ocean: the full living sea. Calm: the same water and reef, the sea slowed to half speed with fewer
// fish, no reveals, no cursor light or sonar; with the system's reduced-motion setting Calm holds the sea still.
// Recruiter: the plain page. The choice is kept in this browser only; with reduced motion the default is Calm.
state.view = root.dataset.view || (reduced ? 'calm' : 'ocean');
state.still = reduced;
const reveals = [];
function setView(v, save = true) {
  state.view = v; root.dataset.view = v;
  if (save) try { localStorage.setItem('pm-view', v); } catch {}
  document.querySelectorAll('.modes button[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === v)));
  if (v === 'calm') {
    reveals.forEach(t => { if (t.scrollTrigger) t.scrollTrigger.kill(); t.progress(1); });   // anything still waiting to surface is simply there
    document.querySelectorAll('.demo video').forEach(x => { if (!x.dataset.userPlay) x.pause(); });
    body.classList.remove('ping-on');
  }
}
document.querySelectorAll('.modes button[data-mode]').forEach(b => b.addEventListener('click', () => setView(b.dataset.mode)));
document.querySelectorAll('.modes a[data-mode="recruiter"]').forEach(a => a.addEventListener('click', () => { try { localStorage.setItem('pm-view', 'recruiter'); } catch {} }));
setView(state.view, false);

// Depth anchors: metres at the top of each zone (a guide to the page, not data).
const anchors = [
  ['surface', 0], ['descent-zone', 0], ['exploration', 200], ['deep', 1000],
  ['observatory', 4000], ['horizon', 4200],
].map(([id, m]) => ({ el: document.getElementById(id), m, id })).filter(a => a.el);
const END_M = 90; // the Horizon ascends almost to the surface

const readout = document.querySelector('[data-depth-readout]');
const zoneLabel = document.querySelector('[data-depth-zone]');
const rail = document.querySelector('.depth-log');
const water = document.querySelector('.water');
const header = document.querySelector('.site-header');
const navLinks = [...document.querySelectorAll('.nav a[href^="#"]')];

let tops = [];
function measure() {
  tops = anchors.map(a => a.el.getBoundingClientRect().top + scrollY);
}
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const fmt = new Intl.NumberFormat('en-GB');

let lastY = scrollY, lastT = performance.now();
function update() {
  const y = scrollY, vh = innerHeight, probe = y + vh * 0.5;
  const docEnd = root.scrollHeight - vh * 0.5;
  // metres by linear interpolation between anchors
  let m = 0, zone = anchors[0];
  for (let i = 0; i < anchors.length; i++) {
    const t0 = tops[i], t1 = i + 1 < anchors.length ? tops[i + 1] : docEnd;
    const m0 = anchors[i].m, m1 = i + 1 < anchors.length ? anchors[i + 1].m : END_M;
    if (probe >= t0) { zone = anchors[i]; m = m0 + (m1 - m0) * clamp((probe - t0) / Math.max(1, t1 - t0)); }
  }
  // above water while the hero fills the screen; the waterline crosses as it leaves
  const heroH = tops[1] || vh;
  state.above = 1 - clamp((y - heroH * 0.35) / (heroH * 0.5));
  state.depth = clamp(Math.sqrt(m / 4200));
  state.warm = clamp((probe - tops[tops.length - 1]) / Math.max(1, docEnd - tops[tops.length - 1]));
  const now = performance.now();
  state.speed = clamp(Math.abs(y - lastY) / Math.max(1, now - lastT) / 4);
  lastY = y; lastT = now;

  root.style.setProperty('--depth', state.depth.toFixed(3));
  // offer the sonar ping once the water is dark enough to show it, until the visitor has tried it
  // shown once for a few seconds, so it never sits over the reading for long
  if (!state.hintAt && state.webgl && state.view === 'ocean' && !state.pinged && state.depth > 0.5 && state.depth < 0.97) {
    state.hintAt = now;
    body.classList.add('ping-on');
    setTimeout(() => body.classList.remove('ping-on'), 5000);
  }
  const onSky = state.above > 0.5;
  body.classList.toggle('on-sky', onSky);
  water.classList.toggle('at-surface', onSky);
  header.classList.toggle('scrolled', y > 24 && !onSky);
  if (readout) {
    readout.textContent = `${fmt.format(Math.round(m / 10) * 10)} m`;
    zoneLabel.textContent = zone.el.dataset.zone || '';
    rail.style.setProperty('--depth-pos', clamp(m / 4200).toFixed(3));
  }
  navLinks.forEach(a => a.getAttribute('href') === '#' + zone.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
}

let ticking = false;
function onScroll() {
  if (ticking) return; ticking = true;
  requestAnimationFrame(() => { update(); ticking = false; });
}
measure(); update();
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', () => { measure(); update(); });
addEventListener('load', () => { measure(); update(); });
if ('ResizeObserver' in window) new ResizeObserver(() => { measure(); update(); }).observe(document.querySelector('main'));

// Mobile menu
const menuBtn = document.querySelector('.menu-btn');
if (menuBtn) {
  const close = () => { header.classList.remove('menu-open'); menuBtn.setAttribute('aria-expanded', 'false'); };
  menuBtn.addEventListener('click', () => {
    const open = header.classList.toggle('menu-open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });
  document.querySelectorAll('#nav a').forEach(a => a.addEventListener('click', close));
  addEventListener('keydown', e => { if (e.key === 'Escape' && header.classList.contains('menu-open')) { close(); menuBtn.focus(); } });
}

// Evidence filters (progressive enhancement: table is complete without JS)
const filters = document.querySelector('.filters');
if (filters) {
  filters.hidden = false;
  const rows = [...document.querySelectorAll('.ledger tbody tr')];
  filters.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    filters.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    const k = b.dataset.filter;
    rows.forEach(r => { r.hidden = k !== 'all' && r.dataset.k !== k; });
    measure(); update();
  });
}

// Pointer: the deep water answers a moving cursor with a little light (fine pointers only).
state.px = 0.5; state.py = 0.5; state.pa = 0;
if (matchMedia('(pointer: fine)').matches) {   // the scene ignores it outside Ocean mode
  addEventListener('pointermove', e => { state.px = e.clientX / innerWidth; state.py = 1 - e.clientY / innerHeight; state.pa = 1; }, { passive: true });
}

// Demo video: plays only while on screen, never with reduced motion; a button gives control either way.
// Its frames are painted into a plain 2D canvas: a playing <video> layer left a band of page background above it, where the
// water should show through (seen in Chromium's compositor output; the canvas keeps a single layer, so it cannot happen).
document.querySelectorAll('.demo').forEach(fig => {
  const v = fig.querySelector('video'), b = fig.querySelector('.demo-toggle');
  if (!v || !b) return;
  if ('requestVideoFrameCallback' in HTMLVideoElement.prototype) {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    if (g) {
      c.width = v.width; c.height = v.height; c.className = 'demo-frame';
      c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Recording of the fraud monitor scoring payments');
      c.setAttribute('aria-describedby', v.getAttribute('aria-describedby') || '');
      const poster = new Image(); poster.onload = () => { if (v.paused && v.readyState < 2) g.drawImage(poster, 0, 0, c.width, c.height); }; poster.src = v.poster;
      const draw = () => { if (v.readyState >= 2) g.drawImage(v, 0, 0, c.width, c.height); v.requestVideoFrameCallback(draw); };
      v.requestVideoFrameCallback(draw);
      v.after(c); v.hidden = true; v.setAttribute('aria-hidden', 'true');
    }
  }
  let userPaused = false;
  const sync = () => { const on = !v.paused; b.textContent = on ? 'Pause demo' : 'Play demo'; b.setAttribute('aria-pressed', String(on)); };
  v.addEventListener('play', sync); v.addEventListener('pause', sync);
  b.addEventListener('click', () => { if (v.paused) { userPaused = false; v.dataset.userPlay = '1'; v.play(); } else { userPaused = true; delete v.dataset.userPlay; v.pause(); } });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => {
      const auto = state.view === 'ocean' && !reduced;   // only Ocean mode starts it by itself
      if (en.isIntersecting && !userPaused && (auto || v.dataset.userPlay)) v.play().catch(() => {}); else if (!en.isIntersecting) v.pause();
    }, { threshold: 0.35 }).observe(fig);
  }
});

// YouTube: a link until clicked, then a privacy-enhanced player (no third-party load before intent).
document.querySelectorAll('.yt[data-yt]').forEach(box => {
  const a = box.querySelector('a');
  a.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${box.dataset.yt}?autoplay=1&rel=0`;
    f.title = 'FlightGuard AI demo video';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.loading = 'lazy';
    box.replaceChildren(f); f.focus();
  });
});

// Split display headings into masked words; screen readers get the original text from a hidden copy.
function split(el) {
  const text = el.textContent.replace(/\s+/g, ' ').trim();
  const words = text.split(' ').map(w => `<span class="wm"><span class="w">${w}</span></span>`).join(' ');
  el.innerHTML = `<span class="sr-only">${text}</span><span aria-hidden="true">${words}</span>`;
}

// Choreography: one grammar for the whole page. Headings surface from below, the log line fills
// with depth, charts draw their own data in. Everything is already in its final state in the HTML.
// once a heading has surfaced, drop its mask so nothing can ever be cut
function unmask() { this.targets().forEach(w => w.parentElement.classList.add('is-in')); }

function choreograph() {
  const { gsap, ScrollTrigger } = window;
  if (!gsap || !ScrollTrigger || reduced || state.view === 'calm') return;
  gsap.registerPlugin(ScrollTrigger);
  const ease = 'expo.out';
  // every reveal is kept, so switching to Calm can finish them at once
  const from = (...a) => { const t = gsap.from(...a); reveals.push(t); return t; };

  // hero name on load (split by line so the italic keeps its indent)
  document.querySelectorAll('#hero-name [data-split]').forEach(split);
  from('#hero-name .w', { yPercent: 108, duration: 1.4, ease, stagger: 0.09, delay: 0.15, onComplete: unmask });
  from(['.surface .fix', '.surface-side', '.creds', '.dive'], { autoAlpha: 0, y: 16, duration: 1, ease, stagger: 0.08, delay: 0.55 });
  // the name drifts up a little slower than the page as you leave the surface
  gsap.to('#hero-name', { yPercent: -18, ease: 'none', scrollTrigger: { trigger: '.surface', start: 'top top', end: 'bottom top', scrub: true } });

  document.querySelectorAll('.zhead h2[data-split], .horizon h2[data-split]').forEach(h => {
    split(h);
    from(h.querySelectorAll('.w'), { yPercent: 108, duration: 1.2, ease, stagger: 0.07, onComplete: unmask,
      scrollTrigger: { trigger: h, start: 'top 86%', once: true } });
    const sub = h.nextElementSibling;
    if (sub) from(sub, { autoAlpha: 0, y: 18, duration: 1, ease, delay: 0.2, scrollTrigger: { trigger: h, start: 'top 86%', once: true } });
  });

  // dive log: the line fills as you read down it; each stop arrives once
  const fill = document.querySelector('[data-log-fill]');
  if (fill) gsap.fromTo(fill, { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.log', start: 'top 70%', end: 'bottom 70%', scrub: 0.6 } });
  gsap.utils.toArray('.stop').forEach(st => from(st, { autoAlpha: 0, y: 26, duration: 0.9, ease, scrollTrigger: { trigger: st, start: 'top 88%', once: true } }));

  // spreads and studies settle in
  gsap.utils.toArray('.spread-copy, .spread-media, .mini, .study, .pl').forEach(el =>
    from(el, { autoAlpha: 0, y: 34, duration: 1.1, ease, scrollTrigger: { trigger: el, start: 'top 90%', once: true } }));
  from('.giant', { xPercent: -6, autoAlpha: 0, duration: 1.6, ease, scrollTrigger: { trigger: '.cyber', start: 'top 80%', once: true } });

  // charts draw their own data
  gsap.utils.toArray('.chart').forEach(ch => {
    const st = { trigger: ch, start: 'top 85%', once: true };
    const grow = ch.querySelectorAll('[data-grow]'), rise = ch.querySelectorAll('[data-rise]'), dots = ch.querySelectorAll('circle.dot:not(.big)'), pop = ch.querySelectorAll('[data-pop]');
    if (grow.length) from(grow, { scaleX: 0, transformOrigin: '0% 50%', duration: 1.3, ease, stagger: 0.12, scrollTrigger: st });
    if (rise.length) from(rise, { scaleY: 0, transformOrigin: '50% 100%', duration: 1.2, ease, stagger: 0.1, scrollTrigger: st });
    if (dots.length) from(dots, { autoAlpha: 0, duration: 0.5, ease: 'power1.out', stagger: { amount: 0.9, from: 'random' }, scrollTrigger: st });
    if (pop.length) from(pop, { scale: 0, transformOrigin: '50% 50%', duration: 0.9, ease: 'back.out(2)', delay: 0.3, scrollTrigger: st });
  });
  const rng = document.querySelector('[data-grow-x]');
  if (rng) from(rng, { scaleX: 0, duration: 1.4, ease, scrollTrigger: { trigger: rng, start: 'top 90%', once: true } });

  addEventListener('load', () => ScrollTrigger.refresh());
}
if (window.gsap) choreograph(); else addEventListener('load', choreograph);

// The descent scene: loaded after first paint, only where it can run well.
function canRunWebGL() {
  // reduced motion no longer rules the scene out: it starts in Calm, held still
  const c = navigator.connection;
  if (c && (c.saveData || /2g/.test(c.effectiveType || ''))) return false;
  if (navigator.deviceMemory && navigator.deviceMemory < 2) return false;
  try {
    const t = document.createElement('canvas');
    const gl = t.getContext('webgl2') || t.getContext('webgl');
    if (!gl) return false;
    // A software rasteriser (no GPU) would draw the full-screen water on the CPU and stall the page:
    // keep the CSS water there. ?webgl=1 forces the scene for testing.
    if (/[?&]webgl=1\b/.test(location.search)) return true;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer);
  } catch { return false; }
}
const canvas = document.getElementById('descent');
// Without WebGL (no GPU, data saver, low memory) the ocean still has life: two schools of fish drawn as SVG,
// moved only with CSS transforms. With reduced motion they hold still at the edge of the view.
function liteLife() {
  const water = document.querySelector('.water');
  if (!water || water.querySelector('.lite-life')) return;
  const fish = 'M40 10C33 2.5 17 1.5 10 8L2 2.5 4.5 10 2 17.5 10 12C17 18.5 33 17.5 40 10Z';
  const school = (n, seed) => {
    let r = seed, out = '';
    const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < n; i++) {
      const x = rand() * 260, y = rand() * 90, k = 0.7 + rand() * 0.5;
      out += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(2)})"><path d="${fish}" fill="url(#lf-b)"/><circle cx="33" cy="8.5" r="1.3" fill="#061826"/></g>`;
    }
    return out;
  };
  water.insertAdjacentHTML('beforeend', '<div class="lite-reef" aria-hidden="true"></div>');   // the photographed reef, without WebGL
  water.insertAdjacentHTML('beforeend', `<div class="lite-life">
    <svg class="lite-school a" viewBox="0 0 300 110" aria-hidden="true"><defs><linearGradient id="lf-b" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#123b8c"/><stop offset=".55" stop-color="#2f74d6"/><stop offset="1" stop-color="#b9d0e2"/></linearGradient></defs>${school(13, 7)}</svg>
    <svg class="lite-school b" viewBox="0 0 300 110" aria-hidden="true">${school(9, 31)}</svg></div>`);
}
function startScene() {
  if (!canvas || !canRunWebGL()) { liteLife(); return; }
  import('./descent.js').then(m => { m.start(canvas, state); state.webgl = true; }).catch(liteLife);
}
const idle = window.requestIdleCallback || (fn => setTimeout(fn, 300));
if (document.readyState === 'complete') idle(startScene); else addEventListener('load', () => idle(startScene));
