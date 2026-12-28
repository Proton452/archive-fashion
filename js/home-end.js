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
        flag + '</footer></article>';   // name + flag only (user: the flag already says the country; no « Avis Trustpilot »)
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
    const note = form.querySelector('.home-news__note');
    if (note) note.hidden = true;   // the message takes its place
  });
})();


/* End-of-page FAQ: smooth in Safari too (user: still jerky there, even with no blur and no floating buttons).
   Animating a height makes the browser lay the page out again on every frame; Safari does it badly on this
   long page. Here the answer takes its final size at once, and only things the graphics card moves cheaply
   are animated: what sits below slides from its old place to its new one (transform), and the opening answer
   unrolls with it (clip-path). Nothing is laid out again during the animation */
(function () {
  const faq = document.querySelector('.home-faq');
  if (!faq) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const EASE = 'cubic-bezier(0.4, 0, 0.2, 1)', MS = 280;
  const movers = () => [...faq.querySelectorAll('.faq-item'), document.querySelector('.collab-strip'), document.querySelector('footer.footer')].filter(Boolean);
  let before = null, wasOpen = null;
  faq.addEventListener('click', e => {
    if (!e.target.closest('.faq-item__q') || reduce.matches) return;
    movers().forEach(el => el.getAnimations().forEach(x => x.finish()));
    before = new Map(movers().map(el => [el, el.getBoundingClientRect().top]));
    wasOpen = new Set(faq.querySelectorAll('.faq-item.is-open'));
  }, true);
  faq.addEventListener('click', e => {
    if (!e.target.closest('.faq-item__q') || !before) return;
    movers().forEach(el => {
      const dy = before.get(el) - el.getBoundingClientRect().top;
      if (Math.abs(dy) > 0.5) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: MS, easing: EASE });
    });
    faq.querySelectorAll('.faq-item.is-open').forEach(item => {
      if (wasOpen.has(item)) return;
      const a = item.querySelector('.faq-item__a');
      a.animate([{ clipPath: 'inset(0 0 100% 0)', opacity: 0 }, { clipPath: 'inset(0 0 0 0)', opacity: 1 }], { duration: MS, easing: EASE });
    });
    before = null;
  });
})();
