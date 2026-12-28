/* Search bar (Men / Women): while it's empty and not in use, example searches are "typed" in place of
   the placeholder, letter by letter, then erased like a held backspace, then the next one (user,
   2026-12-09). Starts on "Search…" for 1.5 s (first glance says what the field is; it's also what
   shows before this script runs), then brands that give plenty of results in the site's own search.
   - Phones: the brand alone ("Stone Island": "Search Stone Island" doesn't fit, 14 letters or so),
     "Search…" again every 3 brands.
   - Computers: "Search" stays still, only what follows is typed: " Stone Island", " Nike TN"… and every
     3 brands " a brand…" / " an item…" (translated below; the prefix is the site's own "Search…").
   No blinking caret (it would look like the field is really being typed in); grey placeholder colour.
   Runs only while the field is on screen, stops as soon as it's focused or holds text; plain swaps
   every 4 s with "reduce motion". The real placeholder stays in the field (translated by js/i18n.js),
   made transparent while the hint shows. Examples: brand / model names only, nothing to translate. */
(function () {
  const input = document.getElementById('searchInput');
  const wrap = input && input.closest('.toolbar__search-wrapper');
  if (!wrap) return;

  const WOMEN = /^\/women/.test(location.pathname);
  const BRANDS = WOMEN
    ? ['Prada', 'Louis Vuitton', 'Ralph Lauren', 'Moncler', 'Alo', 'Chanel']
    : ['Stone Island', 'Chanel Runner', 'Moncler', 'Jordan 4', 'Acne Studios', 'Canada Goose', 'Prada Cup', 'Dior B22', 'Margiela'];
  // Page options (set in index.html / women.html): MEN replaces the Men list; DOTS types / erases "…" as ".", "..", "…" (one
  // character, it popped in at once, user 2026-12-28)
  const OPT = window.SEARCH_HINT || {};
  if (!WOMEN && OPT.men) BRANDS.splice(0, BRANDS.length, ...OPT.men);
  // Computers, after "Search" in each language
  const GENERIC = {
    en: ['a brand…', 'an item…'],        fr: ['une marque…', 'un article…'],
    es: ['una marca…', 'un artículo…'],  pt: ['uma marca…', 'um artigo…'],
    it: ['un marchio…', 'un articolo…'], de: ['nach einer Marke…', 'nach einem Artikel…'],
    nl: ['een merk…', 'een artikel…'],   ar: ['عن ماركة…', 'عن منتج…'],
    ja: ['ブランド…', 'アイテム…'],       ko: ['브랜드…', '상품…'],
  };
  const TYPE_MS = 75, ERASE_MS = 38, HOLD_MS = 2200, GAP_MS = 350, FIRST_MS = 1500, STILL_MS = 4000;
  const phone = window.matchMedia('(max-width: 839px), (max-width: 1023px) and (hover: none), (max-width: 1023px) and (pointer: coarse)');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const t = s => (window.t ? window.t(s) : s);

  const hint = document.createElement('span');
  hint.className = 'search-hint';
  hint.setAttribute('aria-hidden', 'true');
  // One text node for "Search" + what is typed (two spans broke the kerning before "…": the dots
  // moved by 1 px when the field was clicked and the real placeholder came back, user 2026-12-24)
  hint.innerHTML = '<span class="search-hint__text"></span>';
  wrap.appendChild(hint);
  const box = hint.firstChild;
  let prefix = '', cur = '';
  const set = s => { cur = s; box.textContent = prefix + s; };

  const searchWord = () => t('Search…').replace(/\s*(…|\.\.\.)\s*$/, '');
  const lang = () => (document.documentElement.lang || 'en').slice(0, 2);

  // The loop of texts typed after the fixed part. Phones: no fixed part, "Search…" is typed too.
  function items() {
    const list = [];
    const gen = GENERIC[lang()] || GENERIC.en;
    BRANDS.forEach((b, i) => {
      if (i % 3 === 0) list.push(phone.matches ? t('Search…') : (i === 0 ? '…' : ' ' + gen[(i / 3 - 1) % gen.length]));
      list.push(phone.matches ? b : ' ' + b);
    });
    return list;
  }

  // Same font and edges as the field's own placeholder
  function fit() {
    const cs = getComputedStyle(input);
    hint.style.fontSize = cs.fontSize;
    hint.style.paddingLeft = cs.paddingLeft;
    hint.style.paddingRight = cs.paddingRight;
    prefix = phone.matches ? '' : searchWord();
  }

  let run = 0, onScreen = false;
  const wait = (ms, id) => new Promise(res => setTimeout(() => res(id === run), ms));

  async function loop(id) {
    let list = items(), i = 0;
    set(list[0]);
    if (!(await wait(FIRST_MS, id))) return;
    for (;;) {
      const next = list[(i + 1) % list.length];
      if (still.matches) {
        if (!(await wait(STILL_MS - FIRST_MS, id))) return;
        set(next);
      } else {
        // erase like a held backspace, then type the next one
        while (cur.length) {
          if (OPT.dots && cur.endsWith('…')) {
            for (const d of ['..', '.']) { set(cur.slice(0, -1) + d); if (!(await wait(ERASE_MS, id))) return; }
          }
          set(cur.slice(0, -1));
          if (!(await wait(ERASE_MS, id))) return;
        }
        if (!(await wait(GAP_MS, id))) return;
        for (let k = 1; k <= next.length; k++) {
          if (OPT.dots && next[k - 1] === '…') {
            for (const d of ['.', '..']) { set(next.slice(0, k - 1) + d); if (!(await wait(TYPE_MS, id))) return; }
          }
          set(next.slice(0, k));
          if (!(await wait(TYPE_MS, id))) return;
        }
        if (!(await wait(HOLD_MS, id))) return;
      }
      i = (i + 1) % list.length;
      if (i === 0) list = items();
      if (still.matches && !(await wait(FIRST_MS, id))) return;
    }
  }

  const active = () => onScreen && !input.value && document.activeElement !== input;

  function update() {
    run++;
    const on = active();
    hint.classList.toggle('is-on', on);
    input.classList.toggle('has-hint', on);
    if (on) { fit(); loop(run); }
  }

  new IntersectionObserver(es => { onScreen = es[0].isIntersecting; update(); }).observe(wrap);
  input.addEventListener('focus', update);
  input.addEventListener('blur', update);
  input.addEventListener('input', update);
  document.addEventListener('localechange', update);
  let rz;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(update, 200); }, { passive: true });
})();
