/* ─── "First order?" card in the catalog (Men / Women) ───────────────────
   One card in the grid, in place of the 8th item (12th until 2026-12-18: the Best sellers row above pushed it half a screen lower), on the All tab without a search: how to
   order in 3 steps, the signup button (500€ coupons) and a link to the full guide. Seen by
   anyone who scrolls, without pushing the catalog down (sections under / above the catalog
   were ruled out: the catalog loads endlessly, and products must show on arrival).
   A trial: the user may remove it. Put back after every redraw of the grid (tab, search,
   sort, language). After js/main.js / js/women.js. */
(function () {
  const ARROW_SVG = '<svg class="btn-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9.5M8.5 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';   // drawn arrow after a button's text (was a → character in the text)
  const grid = document.getElementById('productsGrid');
  if (!grid) return;
  const t = s => (window.t ? window.t(s) : s);
  const POSITION = 7;   // 0-based: the 8th place
  const SIGNUP = 'https://www.lovegobuy.com/login/signup/?invite_code=';
  let card = null;
  // Same fade-in as the product cards (main.js / women.js): .is-visible once on screen
  // Comes in with its row (revealRow in main.js / women.js), the same way as the cards around it
  const fade = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    fade.unobserve(e.target);
    if (typeof revealRow === 'function') revealRow(e.target); else e.target.classList.add('is-visible');
  }), { threshold: 0.08, rootMargin: '0px 0px -32px 0px' });

  function build() {
    const el = document.createElement('div');
    el.className = 'steps-card fade-in';   // fades in with the cards around it (else, on a fast scroll, it was the only thing showing)
    fade.observe(el);
    el.innerHTML =
      '<p class="steps-card__eyebrow"></p>' +
      '<p class="steps-card__title"></p>' +
      '<ol class="steps-card__list"><li></li><li></li><li></li></ol>' +
      '<p class="steps-card__proof"><span class="steps-card__star" aria-hidden="true">★</span> <strong></strong> <span></span></p>' +
      '<a class="steps-card__cta btn btn--primary" target="_blank" rel="noopener noreferrer" data-track="Steps card signup"></a>' +
      '<a class="steps-card__more" href="/how-to-order" data-track="Steps card how it works"></a>';
    el.querySelector('.steps-card__cta').addEventListener('click', () => {
      if (typeof gtag === 'function') gtag('event', 'click_signup', { click_source: 'steps_card', transport_type: 'beacon' });
    });
    fill(el);
    return el;
  }

  function fill(el) {
    el.querySelector('.steps-card__eyebrow').textContent = t('First order?');
    el.querySelector('.steps-card__title').textContent = t('Your order in 3 steps');
    const li = el.querySelectorAll('.steps-card__list li');
    // window.STEPS_LOVEGOBUY (/mockup1): name the site where the account is made, once, early (user: Lovegobuy was
    // only named in the top bar, and the Sign up button led there unannounced)
    const lgb = window.STEPS_LOVEGOBUY;
    li[0].textContent = t(lgb ? 'Create your Lovegobuy account' : 'Create your account');
    li[1].textContent = t(window.STEPS_PLURAL ? 'Pick and pay for your items' : 'Pick and pay for your item');   // plural on /mockup1 (user 2026-12-28: people buy several)
    // « Colis d'essai » (Rehearsal) on computers only: on phones it made step 3 three lines (user, 2026-12-21)
    li[2].innerHTML = '<span class="steps-card__long"></span><span class="steps-card__short"></span>';
    li[2].firstChild.textContent = t('Check the photos, then pay shipping with the "Rehearsal" option');
    li[2].lastChild.textContent = t('Check the photos, then pay shipping');
    // Proof (web designer): written like the home page's Trustpilot line (no "·", user)
    // Steps 2 and 3 say there are two payments, item then shipping: what surprises new customers (user)
    el.querySelector('.steps-card__proof strong').textContent = t('4.3');
    el.querySelector('.steps-card__proof span:last-child').textContent = t('from 750+ reviews on Trustpilot');
    if (lgb) el.querySelector('.steps-card__proof').innerHTML = '<span class="steps-card__star" aria-hidden="true">★</span> ' + t('Lovegobuy: <strong>4.3</strong> on Trustpilot <span class="steps-card__count">(750+ reviews)</span>');
    const cta = el.querySelector('.steps-card__cta');
    // Two lines (user): the action, then what you get (« 500 € offerts » alone looked like a scam)
    cta.innerHTML = '<span class="btn-two"><span class="btn-two__main"></span><span class="btn-two__sub"></span></span>';
    cta.querySelector('.btn-two__main').textContent = t('Sign up');
    // Amount in bold (the translations carry <strong>; English adds it here)
    const sub = t('500€ in shipping coupons');
    cta.querySelector('.btn-two__sub').innerHTML = /<strong>/.test(sub) ? sub : sub.replace('500€', '<strong>500€</strong>');
    cta.insertAdjacentHTML('beforeend', ARROW_SVG);
    cta.href = SIGNUP + (window.PARTNER_CODE || '500EUROSOFFERED');
    if (window.Shine) Shine.observe(cta);   // light sheen across the button (js/shine.js)
    const more = el.querySelector('.steps-card__more');
    more.textContent = t('How it works');
    more.insertAdjacentHTML('beforeend', ARROW_SVG);
  }

  // Only on the plain catalog: All tab, no search (the card isn't an item to find)
  function wanted() {
    const tab = document.querySelector('.cat-tab.is-active');
    const search = document.getElementById('searchInput');
    return (!tab || tab.dataset.cat === 'all') && !(search && search.value.trim());
  }

  function place() {
    const cards = grid.querySelectorAll(':scope > .product-card');
    if (!wanted() || cards.length <= POSITION) { if (card && card.parentNode) card.remove(); return; }
    if (!card) card = build();
    if (card.parentNode === grid && card.nextElementSibling === cards[POSITION]) return;
    grid.insertBefore(card, cards[POSITION]);
  }

  new MutationObserver(place).observe(grid, { childList: true });
  document.addEventListener('localechange', () => { if (card) fill(card); });
  document.addEventListener('partnercode', () => { if (card) fill(card); });
  place();
})();
