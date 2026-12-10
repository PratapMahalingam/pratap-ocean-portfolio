// Case-study and recruiter pages: menu only. No animation.
(function () {
  var b = document.querySelector('.menu-btn'), h = document.querySelector('.site-header');
  if (!b || !h) return;
  function close() { h.classList.remove('menu-open'); b.setAttribute('aria-expanded', 'false'); }
  b.addEventListener('click', function () { var o = h.classList.toggle('menu-open'); b.setAttribute('aria-expanded', String(o)); });
  document.querySelectorAll('#nav a').forEach(function (a) { a.addEventListener('click', close); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && h.classList.contains('menu-open')) { close(); b.focus(); } });
})();
