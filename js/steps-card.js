/* ─── "New to Lovegobuy?" card in the catalog (Men / Women) ───────────────────
   One card in the grid, in place of the 12th item, on the All tab without a search: how to
   order in 3 steps, the signup button (500€ coupons) and a link to the full guide. Seen by
   anyone who scrolls, without pushing the catalog down (sections under / above the catalog
   were ruled out: the catalog loads endlessly, and products must show on arrival).
   A trial: the user may remove it. Put back after every redraw of the grid (tab, search,
   sort, language). After js/main.js / js/women.js. */
(function () {
  const grid = document.getElementById('productsGrid');
  if (!grid) return;
  const t = s => (window.t ? window.t(s) : s);
  const POSITION = 11;   // 0-based: the 12th place
  const SIGNUP = 'https://www.lovegobuy.com/login/signup/?invite_code=';
  let card = null;
  // Same fade-in as the product cards (main.js / women.js): .is-visible once on screen
  const fade = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    const gr = grid.getBoundingClientRect(), r = e.boundingClientRect;
    e.target.style.transitionDelay = (r.width ? Math.max(0, Math.round((r.left - gr.left) / (r.width + 8))) * 60 : 0) + 'ms';
    e.target.classList.add('is-visible');
    fade.unobserve(e.target);
  }), { threshold: 0.08, rootMargin: '0px 0px -32px 0px' });

  function build() {
    const el = document.createElement('div');
    el.className = 'steps-card fade-in';   // fades in with the cards around it (else, on a fast scroll, it was the only thing showing)
    fade.observe(el);
    el.innerHTML =
      '<p class="steps-card__eyebrow"></p>' +
      '<p class="steps-card__title"></p>' +
      '<ol class="steps-card__list"><li></li><li></li><li></li></ol>' +
      '<a class="steps-card__cta btn btn--primary" target="_blank" rel="noopener noreferrer" data-track="Steps card signup"></a>' +
      '<a class="steps-card__more" href="/how-to-order" data-track="Steps card how it works"></a>';
    el.querySelector('.steps-card__cta').addEventListener('click', () => {
      if (typeof gtag === 'function') gtag('event', 'click_signup', { source: 'steps_card', transport_type: 'beacon' });
    });
    fill(el);
    return el;
  }

  function fill(el) {
    el.querySelector('.steps-card__eyebrow').textContent = t('New to Lovegobuy?');
    el.querySelector('.steps-card__title').textContent = t('Order in 3 steps');
    const li = el.querySelectorAll('.steps-card__list li');
    li[0].textContent = t('Sign up with our link');
    li[1].textContent = t('Pick your item and size');
    li[2].textContent = t('Check the QC photos, then ship');
    const cta = el.querySelector('.steps-card__cta');
    cta.textContent = t('Get 500€ in shipping coupons →');
    cta.href = SIGNUP + (window.PARTNER_CODE || '500EUROSOFFERED');
    el.querySelector('.steps-card__more').textContent = t('How it works →');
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
