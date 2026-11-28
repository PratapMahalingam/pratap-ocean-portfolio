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

  /* figure lightbox: research charts at a readable size (progressive: links and images work without it) */
  const figs = [...document.querySelectorAll('.plate img, .paper-fig img, .paper-img')];
  if (figs.length && typeof HTMLDialogElement === 'function') {
    const dlg = document.createElement('dialog');
    dlg.className = 'lightbox';
    dlg.setAttribute('aria-label', 'Figure');
    dlg.innerHTML = '<div class="lb-bar"><p class="lb-cap"></p><button class="lb-close" type="button">Close<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></div>'
      + '<p class="lb-hint">Drag sideways to read the whole figure.</p><div class="lb-stage"></div>';
    document.body.appendChild(dlg);
    const big = document.createElement('img'), cap = dlg.querySelector('.lb-cap');
    let opener = null;
    const open = (img, btn) => {
      opener = btn; if (!big.isConnected) dlg.querySelector('.lb-stage').appendChild(big); big.src = img.currentSrc || img.src; big.alt = img.alt; cap.textContent = img.alt;
      dlg.showModal(); doc.classList.add('lightbox-open');
      dlg.querySelector('.lb-stage').scrollTo(0, 0);
      dlg.querySelector('.lb-close').focus();
    };
    dlg.addEventListener('close', () => { doc.classList.remove('lightbox-open'); opener && opener.focus({ preventScroll: true }); });
    dlg.querySelector('.lb-close').addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.classList.contains('lb-stage')) dlg.close(); });
    figs.forEach((img) => {
      const wrap = document.createElement('span'); wrap.className = 'fig-wrap';
      img.parentNode.insertBefore(wrap, img); wrap.appendChild(img);
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'zoom';
      btn.setAttribute('aria-label', 'Enlarge figure: ' + img.alt);
      btn.innerHTML = '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M7 3H3v4M9 13h4V9M3 3l4 4M13 13l-4-4"/></svg>Enlarge';
      wrap.appendChild(btn);
      img.classList.add('zoomable');
      btn.addEventListener('click', () => open(img, btn));
      img.addEventListener('click', () => open(img, btn));
    });
  }

  /* showcase video: muted autoplay only while on screen, never under reduced motion */
  const vid = document.querySelector('.showcase-video');
  if (vid && 'IntersectionObserver' in window && !reduce.matches) {
    new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { vid.preload = 'auto'; const p = vid.play(); p && p.catch(() => {}); }
      else vid.pause();
    }), { threshold: .5 }).observe(vid);
  }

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
