/* End of the Men / Women pages (Grok "pc" mock-up, user 2026-12-27): three real Trustpilot reviews from data/reviews.json
   (verbatim, never rewritten; translated like on /reviews), picked by name */
(function () {
  const box = document.getElementById('homeReviews');
  if (!box) return;
  // The three customer photos chosen by the user (2026-12-28: avis 10, avis 14, avis 3, in this order, on Bunny):
  // photo on top of each card; until the Trustpilot text of that review is pasted into data/reviews.json
  // (verbatim, "todo" removed), the text / name stay grey placeholders (stars shown: 5/5 for all three, user 2026-12-28) (never invented text)
  const PICK = ['avis-10.webp', 'avis-3.webp', 'avis-14b.webp'];   // Arthur B. (avis 3) 2nd, then Jonas L. (user 2026-12-28, after their photos were swapped)
  // Women page: its own three photos (user 2026-12-29: « avis fille 2 », then « avis fille 1 », then « avis 1 fille »),
  // grey text / name until their Trustpilot reviews are given; 5 stars each (user 2026-12-29)
  const PICK_W = ['avis-fille-2.webp', 'avis-fille-1.webp', 'avis-fille-3f.webp'];
  const pick = /women/.test(location.pathname) ? PICK_W : PICK;
  const t = s => (window.t ? window.t(s) : s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function draw(list) {
    box.innerHTML = list.map(r => {
      // Bunny serves it 1100 px wide (sharp on a phone's card), less for Safari to decode and shrink while scrolling
      const src = r.media.src + (r.media.src.includes('b-cdn.net') ? '?width=1100&quality=82' : '');
      const photo = '<div class="home-review__photo"><img src="' + esc(src) + '" alt="" loading="lazy" decoding="async" draggable="false"></div>';
      if (r.todo || !r.text) return '<article class="home-review home-review--photo is-pending">' + photo +
        '<div class="home-review__stars" aria-label="' + r.rating + '/5">' + '★'.repeat(r.rating) + '</div><p class="home-review__text" aria-hidden="true"><span class="home-review__bar"></span><span class="home-review__bar"></span><span class="home-review__bar home-review__bar--short"></span></p>' +
        '<footer class="home-review__foot" aria-hidden="true"><span class="home-review__bar home-review__bar--name"></span></footer></article>';
      let text = t(r.text).trim();   // the reviews carry their own quotes ("…" in English, « … » once translated)
      if (/^".*"$/.test(text)) text = '« ' + text.slice(1, -1) + ' »';
      text = text.replace(/^« /, '«\u00a0').replace(/ »$/, '\u00a0»');   // never a lone « » » on the last line
      return '<article class="home-review home-review--photo">' + photo + '<div class="home-review__stars" aria-label="' + r.rating + '/5">' + '★'.repeat(r.rating) +
        '</div><p class="home-review__text">' + esc(text) + '</p><footer class="home-review__foot"><strong>' + esc(r.name) + '</strong></footer></article>';   // name only (user 2026-12-28: no flag, no « Avis Trustpilot », no line above)
    }).join('');
  }
  let data = null;
  fetch('/data/reviews.json').then(r => r.json()).then(d => {
    data = pick.map(f => d.reviews.find(r => r.media && r.media.src && r.media.src.endsWith('/' + f))).filter(Boolean);
    draw(data);
    warm();
  }).catch(() => { box.closest('.home-reviews').hidden = true; });
  document.addEventListener('localechange', () => { if (data) draw(data); });
  // Fetch and decode the photos ahead, once the page is loaded and quiet, so arriving at the reviews costs nothing
  // (a very slight jolt was felt there in Safari, user 2026-12-29)
  function warm() {
    const go = () => box.querySelectorAll('img').forEach(img => { img.loading = 'eager'; if (img.decode) img.decode().catch(() => {}); });
    const idle = () => (window.requestIdleCallback ? requestIdleCallback(go, { timeout: 3000 }) : setTimeout(go, 1500));
    if (document.readyState === 'complete') idle(); else addEventListener('load', idle, { once: true });
  }
})();

/* E-mail sign-up (user 2026-12-28): sent to /api/newsletter (Brevo list). On success the button turns into a
   green tick and the field says « Inscription confirmée »; until Brevo is set up (503) it says « Bientôt disponible ».
   A hidden "website" field and the time on the page keep bots out (see api/newsletter.js) */
(function () {
  const form = document.getElementById('homeNews');
  if (!form) return;
  const t = s => (window.t ? window.t(s) : s);
  const input = form.querySelector('.home-news__input'), btn = form.querySelector('.home-news__btn');
  const note = form.querySelector('.home-news__note'), msg = form.querySelector('.home-news__msg');
  const born = Date.now();
  const say = (text, bad) => { msg.textContent = t(text); msg.hidden = false; msg.classList.toggle('is-bad', !!bad); if (note) note.hidden = true; };
  input.addEventListener('input', () => { if (!msg.hidden && msg.classList.contains('is-bad')) { msg.hidden = true; if (note) note.hidden = false; } });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (form.classList.contains('is-sending') || form.classList.contains('is-done')) return;
    const email = input.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { say('Enter a valid e-mail address', true); input.focus(); return; }
    form.classList.add('is-sending');
    let status = 0;
    try {
      const r = await fetch('/api/newsletter', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, website: form.website ? form.website.value : '', elapsed: Date.now() - born, lang: document.documentElement.lang || '' }) });
      status = r.status;
    } catch (err) {}
    form.classList.remove('is-sending');
    if (status === 200) {
      form.classList.add('is-done');
      btn.setAttribute('aria-label', t("Subscription confirmed"));
      input.disabled = true;
      say("Subscription confirmed");
      if (window.gtag) gtag('event', 'newsletter_signup');
    } else if (status === 503) say('Coming soon');
    else if (status === 400) say('Enter a valid e-mail address', true);
    else say('Something went wrong, try again', true);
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

/* Round buttons hidden at the very end of the page (user 2026-12-28): html.at-end once the sign-up box reaches
   the lower part of the screen (css/style.css); they come back when scrolling up */
(function () {
  const cta = document.querySelector('.home-cta');
  if (!cta) return;
  let ticking = false;
  const check = () => {
    ticking = false;
    const end = cta.getBoundingClientRect().top < window.innerHeight - 120;
    document.documentElement.classList.toggle('at-end', end);
    // footer on screen: the phone's bottom bar comes back (css/style.css html.at-foot), so the room kept for it
    // under « Conditions et confidentialité » isn't left as a blank band (user 2026-12-28)
    const foot = document.querySelector('.footer');
    document.documentElement.classList.toggle('at-foot', !!foot && foot.getBoundingClientRect().top < window.innerHeight - 60);
    // Reaching the sign-up box retires « Need help ordering? » for this visit (Grok / user 2026-12-28): back up
    // in the catalogue only the chat button returns. Same flag as its × (js/chat.js DISMISSED_KEY), no event sent
    if (end) {
      try { sessionStorage.setItem('lgf-chat-teaser-off', '1'); } catch (e) {}
      const tz = document.querySelector('.chat-teaser');
      if (tz) { tz.classList.remove('is-visible'); setTimeout(() => tz.remove(), 250); }
    }
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(check); } }, { passive: true });
  window.addEventListener('resize', check);
  check();
})();
