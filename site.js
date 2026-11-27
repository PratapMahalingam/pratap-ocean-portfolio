/* Interface behaviour: header state, mobile menu, reveal, case-study TOC.
   Independent of the ocean canvas. Everything works without it. */
(() => {
  const doc = document.documentElement;
  const header = document.querySelector('.site-header');
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.getElementById('site-nav');
  const label = toggle && toggle.querySelector('.menu-label');
  const mq = matchMedia('(max-width: 760px)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  /* header: transparent over the hero, frosted once content scrolls under it */
  const onScroll = () => header && header.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* mobile menu */
  function setOpen(open, { focusToggle = false } = {}) {
    if (!toggle || !nav) return;
    doc.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    if (label) label.textContent = open ? 'Close' : 'Menu';
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (mq.matches) nav.toggleAttribute('inert', !open);
    if (open) { const first = nav.querySelector('a'); first && first.focus({ preventScroll: true }); }
    else if (focusToggle) toggle.focus({ preventScroll: true });
  }
  function syncMode() {
    if (!nav) return;
    if (mq.matches) { if (!doc.classList.contains('menu-open')) nav.setAttribute('inert', ''); }
    else { nav.removeAttribute('inert'); doc.classList.remove('menu-open'); toggle && toggle.setAttribute('aria-expanded', 'false'); if (label) label.textContent = 'Menu'; }
  }
  if (toggle && nav) {
    toggle.setAttribute('aria-label', 'Open menu');
    toggle.addEventListener('click', () => setOpen(!doc.classList.contains('menu-open')));
    nav.addEventListener('click', (e) => {
      const a = e.target.closest('a'); if (!a || !doc.classList.contains('menu-open')) return;
      setOpen(false); // close first, then let the anchor jump happen with scroll unlocked
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && doc.classList.contains('menu-open')) setOpen(false, { focusToggle: true });
      if (e.key === 'Tab' && doc.classList.contains('menu-open')) {      // keep focus inside menu + toggle
        const items = [toggle, ...nav.querySelectorAll('a')];
        const i = items.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); items[items.length - 1].focus(); }
        else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); }
      }
    });
    mq.addEventListener ? mq.addEventListener('change', syncMode) : mq.addListener(syncMode);
    syncMode();
  }

  /* back to top: the header is fixed, so give #top links a reliable scroll */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href="#top"]'); if (!a) return;
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: reduce.matches ? 'auto' : 'smooth' });
    const t = document.getElementById('top'); t && t.focus({ preventScroll: true });
    history.replaceState(null, '', location.pathname + location.search);
  });

  /* content reveal: short, one-shot, never gates reading */
  const items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduce.matches) {
    const io = new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }),
      { rootMargin: '0px 0px -6% 0px' });
    items.forEach(el => io.observe(el));
  } else items.forEach(el => el.classList.add('in'));
  window.addEventListener('beforeprint', () => items.forEach(el => el.classList.add('in')));

  /* case-study table of contents: highlight the section being read */
  const toc = document.querySelectorAll('.cs-toc a');
  if (toc.length && 'IntersectionObserver' in window) {
    const map = new Map([...toc].map(a => [a.getAttribute('href').slice(1), a]));
    const io2 = new IntersectionObserver((es) => es.forEach(e => {
      if (e.isIntersecting) { toc.forEach(a => a.classList.remove('active')); map.get(e.target.id)?.classList.add('active'); }
    }), { rootMargin: '-30% 0px -60% 0px' });
    map.forEach((_, id) => { const s = document.getElementById(id); s && io2.observe(s); });
  }
})();
