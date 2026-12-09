/* Search bar (Men / Women): while it's empty and not in use, its placeholder cycles through real
   searches that give plenty of results ("Search…", then "Search Stone Island", "Search Nike TN"…),
   so visitors see what the catalog holds and get an idea to type (user, 2026-12-09). "Search" stays
   still, only the brand after it changes (user). Computers only: on phones "Search" + a brand doesn't
   fit (French, iPhone 14: 2 examples out of 13), and the user preferred a plain "Search…" there.
   Examples were checked in the site's own search (30+ results each, "Nike TN" via the tn alias).
   Brand / model names only: nothing to translate. The new text slides up into place, iOS-like.
   Runs only while the field is on screen, stops as soon as it's focused or holds text; plain swap
   with "reduce motion". The real placeholder stays in the field (translated by js/i18n.js), only made
   transparent while the hint shows. */
(function () {
  const input = document.getElementById('searchInput');
  const wrap = input && input.closest('.toolbar__search-wrapper');
  if (!wrap) return;

  const WOMEN = /^\/women/.test(location.pathname);
  const EXAMPLES = WOMEN
    ? ['Prada', 'Louis Vuitton', 'Ralph Lauren', 'Moncler', 'Alo', 'Chanel']
    : ['Stone Island', 'Nike TN', 'Moncler', 'Jordan 4', 'Corteiz', 'Canada Goose', 'Dior B30'];
  const STEP_MS = 4000;   // 2.6 s was too fast (user)
  const phone = window.matchMedia('(max-width: 839px), (max-width: 1023px) and (hover: none), (max-width: 1023px) and (pointer: coarse)');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const t = s => (window.t ? window.t(s) : s);

  const hint = document.createElement('span');
  hint.className = 'search-hint';
  hint.setAttribute('aria-hidden', 'true');
  hint.innerHTML = '<span class="search-hint__base"></span><span class="search-hint__text"></span>';
  wrap.appendChild(hint);
  const base = hint.firstChild, text = hint.lastChild;

  let step = 0, timer = 0, onScreen = false;

  // Same font and left edge as the field's own placeholder
  function fit() {
    const cs = getComputedStyle(input);
    hint.style.fontSize = cs.fontSize;
    hint.style.paddingLeft = cs.paddingLeft;
    hint.style.paddingRight = cs.paddingRight;
  }

  // "Search" (still) + "…" or "\u00a0Stone Island" (the part that changes)
  function label(i) {
    return i === 0 ? '…' : '\u00a0' + EXAMPLES[(i - 1) % EXAMPLES.length];
  }
  function setBase() { base.textContent = t('Search…').replace(/\s*(…|\.\.\.)\s*$/, ''); }

  const active = () => !phone.matches && onScreen && !input.value && document.activeElement !== input;

  function render(animate) {
    const next = label(step);
    if (!animate || still.matches) { text.textContent = next; return; }
    text.classList.add('is-out');
    setTimeout(() => {
      text.textContent = next;
      text.classList.remove('is-out');
      text.classList.add('is-in');
      void text.offsetWidth;            // start below, then slide up into place
      text.classList.remove('is-in');
    }, 300);
  }

  function tick() {
    if (!active()) return;
    step = (step + 1) % (EXAMPLES.length + 1);
    render(true);
    timer = setTimeout(tick, STEP_MS);
  }

  function update() {
    clearTimeout(timer);
    const on = active();
    hint.classList.toggle('is-on', on);
    input.classList.toggle('has-hint', on);
    if (on) { render(false); timer = setTimeout(tick, STEP_MS); }
  }

  new IntersectionObserver(es => { onScreen = es[0].isIntersecting; update(); }).observe(wrap);
  input.addEventListener('focus', update);
  input.addEventListener('blur', update);
  input.addEventListener('input', update);
  document.addEventListener('localechange', () => { fit(); setBase(); render(false); });
  window.addEventListener('resize', () => { fit(); update(); }, { passive: true });
  fit(); setBase();
})();
