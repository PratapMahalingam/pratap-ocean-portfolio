// Ocean Portfolio — page controller.
// One value drives everything: how deep the visitor is. Scroll stays native; nothing is pinned.
const root = document.documentElement;
const body = document.body;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { above: 1, depth: 0, warm: 0, speed: 0 };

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

// Headings unmask once as they arrive (the only scroll-triggered text motion)
function headings() {
  const { gsap, ScrollTrigger } = window;
  if (!gsap || !ScrollTrigger || reduced) return;
  gsap.registerPlugin(ScrollTrigger);
  gsap.utils.toArray('[data-unmask]').forEach((el, i) => {
    if (i === 0) { // hero name: on load
      gsap.from(el, { clipPath: 'inset(0 0 100% 0)', y: 24, duration: 1.1, ease: 'expo.out', delay: 0.1 });
      return;
    }
    gsap.from(el, { clipPath: 'inset(0 0 100% 0)', y: 28, duration: 1, ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
  });
}
if (window.gsap) headings(); else addEventListener('load', headings);

// The descent scene: loaded after first paint, only where it can run well.
function canRunWebGL() {
  if (reduced) return false;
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
function startScene() {
  if (!canvas || !canRunWebGL()) return;
  import('./descent.js').then(m => m.start(canvas, state)).catch(() => { /* CSS water remains */ });
}
const idle = window.requestIdleCallback || (fn => setTimeout(fn, 300));
if (document.readyState === 'complete') idle(startScene); else addEventListener('load', () => idle(startScene));
