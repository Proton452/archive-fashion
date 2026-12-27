/* End of /mockup1 (Grok "pc" mock-up, user 2026-12-27): three real Trustpilot reviews from data/reviews.json
   (verbatim, never rewritten; translated like on /reviews), picked by name */
(function () {
  const box = document.getElementById('homeReviews');
  if (!box) return;
  const PICK = ['Kari H.', 'Lydia C.', 'Leon P.'];
  const t = s => (window.t ? window.t(s) : s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function draw(list) {
    box.innerHTML = list.map(r => {
      const flag = window.ReviewKit ? ReviewKit.flagOf(r.country) : '';
      let text = t(r.text).trim();   // the reviews carry their own quotes ("…" in English, « … » once translated)
      if (/^".*"$/.test(text)) text = '« ' + text.slice(1, -1) + ' »';
      return '<article class="home-review"><div class="home-review__stars" aria-label="' + r.rating + '/5">' + '★'.repeat(r.rating) +
        '</div><p class="home-review__text">' + esc(text) + '</p><footer class="home-review__foot"><strong>' + esc(r.name) + '</strong>' +
        flag + '<span class="home-review__country">' + esc(t(r.country)) + '</span><span class="home-review__src">' + esc(t('Trustpilot review')) + '</span></footer></article>';
    }).join('');
  }
  let data = null;
  fetch('/data/reviews.json').then(r => r.json()).then(d => {
    data = PICK.map(n => d.reviews.find(r => r.name === n && !r.todo)).filter(Boolean);
    draw(data);
  }).catch(() => { box.closest('.home-reviews').hidden = true; });
  document.addEventListener('localechange', () => { if (data) draw(data); });
})();

/* Weekly e-mail form: not connected yet, nothing is sent or stored; says « Coming soon » (user) */
(function () {
  const form = document.getElementById('homeNews');
  if (!form) return;
  form.addEventListener('submit', e => {
    e.preventDefault();
    form.querySelector('.home-news__msg').hidden = false;
  });
})();


/* End-of-page FAQ: smooth open/close. main.js toggles .is-open on click (its listener is on the button, so it
   runs before this one on the list); here each answer whose state changed animates its height in pixels from
   where it is now, so a fast second click reverses smoothly instead of jumping */
(function () {
  const faq = document.querySelector('.home-faq');
  if (!faq) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const before = new Map();   // heights just before main.js flips the classes (capture phase runs first)
  faq.addEventListener('click', e => {
    if (!e.target.closest('.faq-item__q')) return;
    faq.querySelectorAll('.faq-item__a').forEach(a => before.set(a, a.getBoundingClientRect().height));
  }, true);
  faq.addEventListener('click', e => {
    if (!e.target.closest('.faq-item__q') || reduce.matches) return;
    faq.querySelectorAll('.faq-item__a').forEach(a => {
      const open = a.parentElement.classList.contains('is-open');
      if ((a.dataset.open === '1') === open) return;
      a.dataset.open = open ? '1' : '0';
      const from = before.has(a) ? before.get(a) : 0;   // where it was, a running animation included
      a.getAnimations().forEach(x => x.cancel());
      const to = open ? a.scrollHeight : 0;
      a.animate([{ height: from + 'px' }, { height: to + 'px' }],
        { duration: open ? 260 : 220, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
      const kid = a.firstElementChild;
      if (kid) kid.animate([{ opacity: open ? 0 : 1 }, { opacity: open ? 1 : 0 }],
        { duration: open ? 240 : 140, delay: open ? 40 : 0, easing: 'ease', fill: 'backwards' });
    });
  });
})();
