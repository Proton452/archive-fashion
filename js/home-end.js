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


/* End-of-page FAQ: opens exactly like /faq (user: « dans /faq ça marche bien »). Just before main.js flips the
   classes (capture phase runs first), give the answer its real height in --faq-h, as js/nav.js does on /faq;
   the CSS (max-height + fade, same as /faq) does the rest */
(function () {
  const faq = document.querySelector('.home-faq');
  if (!faq) return;
  faq.addEventListener('click', e => {
    const q = e.target.closest('.faq-item__q');
    if (!q) return;
    const a = q.parentElement.querySelector('.faq-item__a');
    if (a) a.style.setProperty('--faq-h', a.scrollHeight + 'px');
  }, true);
})();
