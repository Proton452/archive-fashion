/* ==============================================
   Rows above the catalogue, "All" tab only (no search, filter or price sort): 16 pieces each, swiped sideways:
   Best sellers (the sheet's order; no arrow to the tab since 2026-12-18, user: the tab is right above), then New in. Same for everyone (a "Recently viewed"
   row for visitors coming back was weighed and left out for now: a small gain, kept simple to judge). Decided with the
   user, 2026-12-18; clicks tracked as click_product click_source shelf_best / shelf_new, to review after 2 weeks.
   New in = the newest photos of the catalogue (photo ids grow with time), without the pieces sent to the end
   (Season.dated, 👎 of the sort mode); ❤️ first among them.
============================================== */
(function () {
  const box = document.getElementById('shelves');
  if (!box || !window.makeCard) return;
  const COUNT = 16, FIRST = 6;
  // Left out of New in by the owner (user, 2026-12-18): Mertra set 7930082184
  const NOT_NEW = new Set(['7930082184']);
  const later = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 300));

  const disliked = p => window.Tri && Tri.choice && Tri.choice(p.id) === 'dislike';

  // Logical order (user, 2026-12-18: « un ordre logique »): the cards follow a rhythm of families, coat → shoes → top →
  // bag → bottom / set → accessory, then again, so the first cards on screen are 4 different kinds of pieces and two
  // of the same brand never follow each other. Within a family the input order is kept (best-seller rank / newest).
  const FAMILY = {
    outer: ['Coats & Puffers', 'Jackets'],
    shoes: ['Sneakers', 'Running', 'Boots', 'Dress Shoes', 'Slides & Sandals'],
    top: ['Hoodies & Sweats', 'Sweater', 'Long Sleeves', 'T-shirts', 'Shirts', 'Polo', 'Jersey', 'Dresses'],
    bag: ['Handbags', 'Crossbody & Shoulder', 'Duffels', 'Backpacks', 'Wallets'],
    bottom: ['Pants', 'Jeans', 'Shorts', 'Sweatpants', 'Skirts', 'Denim shorts', 'Tracksuits & Sets'],
  };
  const RHYTHM = ['outer', 'shoes', 'top', 'bag', 'bottom', 'acc'];
  const family = p => Object.keys(FAMILY).find(f => FAMILY[f].includes(p.article)) || 'acc';
  const WEAK = ['Socks', 'Underwear', 'Phone Cases', 'Household appliances', 'Decor', 'Books', 'Toys & Collectibles'];   // not a showcase piece
  function arrange(list) {
    const left = list.slice(), out = [];
    let r = 0;
    while (left.length) {
      let pick = -1;
      for (let k = 0; k < RHYTHM.length && pick < 0; k++) {
        const f = RHYTHM[(r + k) % RHYTHM.length];
        pick = left.findIndex(p => family(p) === f && !out.slice(-2).some(q => q.brand === p.brand));
        if (pick >= 0) r = (r + k + 1) % RHYTHM.length;
      }
      if (pick < 0) pick = 0;   // only same-brand pieces left
      out.push(left.splice(pick, 1)[0]);
    }
    return out;
  }
  // New in: from the newest, at most 2 per brand and 4 per family (else 4 Coach bags in a row, seen on Women)
  function pickVaried(pool, n) {
    const out = [], brands = {}, fams = {};
    for (const p of pool) {
      if (out.length >= n) break;
      const b = (p.brand || '').toLowerCase(), f = family(p);
      if (WEAK.includes(p.article) || (brands[b] || 0) >= 2 || (fams[f] || 0) >= (f === 'acc' ? 2 : 4)) continue;
      brands[b] = (brands[b] || 0) + 1; fams[f] = (fams[f] || 0) + 1; out.push(p);
    }
    return out.length >= n ? out : out.concat(pool.filter(p => !out.includes(p) && !WEAK.includes(p.article)).slice(0, n - out.length));
  }

  let catalog = [];
  const NEAR = 60;   // first 60 cards of the catalogue = what a visitor sees without scrolling far
  // Start of the Men best sellers row chosen by the owner (user, 2026-12-18): Maison Margiela sweater, Chanel Hat,
  // Stone Island quilted jacket, On Running Cloudtilt, Louis Vuitton beanie, Louis Vuitton jacket (120 €: 6th, out of the
  // first screen on phone and computer), Goyard crossbody bag (replaced the green Goyard bag 7892032314: real photos,
  // 27 styles); the others follow in their order
  // window.SHELF_HEAD (set by /mockup1) replaces this list
  const HEAD = window.SHELF_HEAD || ['7806049003', '7809042066', '7839574267', '7805909525', '7924649761', '7872627482', '7808983116',
    // Women (user, 2026-12-18): UGG Low Snow Boots, Alo set, Moncler down jacket (winter piece, a Moncler at 72 € reads
    // as a deal), Alo bag (not next to the Alo set), Miu Miu top (summer piece: 5th), Chanel beanie, Zara zip hoodie, Dior
    // bag. Each page only finds its own ids
    '7833908685', '7833947785', '7843994144', '7836881034', '7917732546', '7833922289', '7836865240', '7846154765'];
  // Earlier ask, kept for the rest of the row: Nike Phenom Pants where the Chanel Hat was (further down)
  const SWAPS = [['7808969152', '7809042066']];
  function swap(list) {
    list = list.slice();
    const at = id => list.findIndex(p => String(p.id) === id);
    SWAPS.forEach(([a, b]) => { const i = at(a), j = at(b); if (i >= 0 && j >= 0) [list[i], list[j]] = [list[j], list[i]]; });
    const head = HEAD.map(id => list.find(p => String(p.id) === id)).filter(Boolean);
    return head.concat(list.filter(p => !head.includes(p)));
  }
  function rows() {
    const items = (typeof allProducts !== 'undefined' ? allProducts : []);
    // Best sellers far down the catalogue first (user, 2026-12-18: the catalogue's first cards are nearly the same
    // pieces, so the row would repeat them): those beyond its 60 first cards in sales order, then the others, farthest first
    const best = () => {
      const pos = new Map(catalog.map((p, i) => [p.id, i]));
      const at = p => (pos.has(p.id) ? pos.get(p.id) : Infinity);
      const all = BestSellers.order(items.filter(p => p.isBestSeller && !disliked(p)));
      const far = all.filter(p => at(p) >= NEAR), near = all.filter(p => at(p) < NEAR).sort((a, b) => at(b) - at(a));
      const f = far.slice(0, COUNT);
      return swap(arrange(f).concat(arrange(near.slice(0, COUNT - f.length))));   // the far ones stay all at the start
    };
    const fresh = () => {
      const pool = items.filter(p => !p.fromSheet && p.imageId && !disliked(p) && !NOT_NEW.has(String(p.id)) && !(window.Season && Season.dated && Season.dated(p)))
        .sort((a, b) => Number(b.imageId) - Number(a.imageId)).slice(0, COUNT * 6);
      const liked = p => window.Tri && Tri.choice && Tri.choice(p.id) === 'like';
      return arrange(pickVaried(pool.filter(liked).concat(pool.filter(p => !liked(p))), COUNT));
    };
    // New in removed (user, 2026-12-18: visitors stay a few seconds, the 2nd row pushed the catalogue a screen lower
    // for unproven pieces); fresh() kept to bring it back: add { id: 'new', title: 'New in', tab: null, list: fresh() }
    return [{ id: 'best', title: 'Best Sellers', tab: null, list: best() }];
  }

  const tr = s => (window.t ? t(s) : s);
  // Phone: the first row slides ~70 px and back once per visit when it comes into view (« on sait pas qu'on peut scroll »)
  // "Phone" = the site's phone layout (bottom bar), same query as css/style.css
  const touch = window.matchMedia('(max-width: 839px), (max-width: 1023px) and (hover: none), (max-width: 1023px) and (pointer: coarse)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let nudged = false;
  try { nudged = sessionStorage.getItem('shelf-nudge') === '1'; } catch (e) {}
  // window.SHELF_NO_NUDGE (/mockup1, user 2026-12-28): no nudge, the peeking 3rd card already says it slides
  const nudge = touch && !nudged && !window.SHELF_NO_NUDGE && 'IntersectionObserver' in window ? new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting || nudged) return;
    nudged = true;
    try { sessionStorage.setItem('shelf-nudge', '1'); } catch (err) {}
    nudge.disconnect();
    const track = e.target;
    setTimeout(() => {
      if (track.scrollLeft > 4) return;   // already swiped
      track.style.scrollSnapType = 'none';
      track.scrollTo({ left: 72, behavior: 'smooth' });
      setTimeout(() => { track.scrollTo({ left: 0, behavior: 'smooth' }); setTimeout(() => { track.style.scrollSnapType = ''; }, 500); }, 650);
    }, 1300);   // after the page's arrival animation
  }), { threshold: 0.7 }) : null;
  let shown = false;
  function render(show) {
    if (!show) { if (shown) { box.hidden = true; box.textContent = ''; shown = false; } return; }
    box.textContent = '';
    rows().filter(r => r.list.length >= 4).forEach(r => {
      const sec = document.createElement('section');
      sec.className = 'shelf';
      sec.dataset.shelf = r.id;
      sec.innerHTML = `<div class="shelf__head"><h2 class="shelf__title">${tr(r.title)}</h2>${r.tab ? `<button class="shelf__all" type="button" data-tab="${r.tab}" aria-label="${tr('See all')}" title="${tr('See all')}"><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M3 8h9.5M8.5 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>` : ''}</div><div class="shelf__track"></div>`;
      const track = sec.querySelector('.shelf__track');
      // Only the cards on screen are built with the page (6: 4 + a bit of the next on a computer); the other 10 when the
      // browser is idle: building all 32 at once made the first display ~0.1 s later on a slow phone (measured)
      const add = (from, to) => r.list.slice(from, to).forEach((p, k) => {
        const i = from + k;
        const c = makeCard(p, i < 3 ? i : 99);   // first ones loaded at once, the others when swiped to (loading=lazy)
        c.classList.remove('fade-in');
        c.classList.add('is-visible');
        c.style.transitionDelay = '';
        c.dataset.shelf = r.id;
        track.appendChild(c);
        if (window.CardStyles) CardStyles.observe(c);   // style thumbnails, as in the catalogue
        // Phone rows show 2 thumbnails, not 3: a "+N" that counts the 3rd too (css hides the usual phone "+N")
        const thumbs = c.querySelectorAll('.card-style').length, more = c.querySelector('.card-styles__more--phone');
        const left = more ? parseInt(more.textContent.replace(/\D/g, ''), 10) + 1 : thumbs >= 3 ? thumbs - 2 : 0;
        if (left > 0 && thumbs >= 3) {
          const m = document.createElement('span');
          m.className = 'card-styles__more card-styles__more--shelf';
          m.setAttribute('role', 'button'); m.tabIndex = 0; m.dataset.style = '2';
          m.setAttribute('aria-label', tr('See the styles'));
          m.textContent = '+' + left;
          c.querySelector('.card-styles').appendChild(m);
        }
      });
      add(0, FIRST);
      const arrow = (dir) => `<button class="shelf__nav shelf__nav--${dir}" type="button" aria-label="${tr(dir === 'prev' ? 'Previous' : 'Next')}"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="${dir === 'prev' ? 'M12.5 8H3M7.5 4l-4 4 4 4' : 'M3.5 8H13M8.5 4l4 4-4 4'}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
      sec.insertAdjacentHTML('beforeend', arrow('prev') + arrow('next'));
      const prev = sec.querySelector('.shelf__nav--prev'), next = sec.querySelector('.shelf__nav--next');
      const ends = () => { prev.hidden = track.scrollLeft < 8; next.hidden = track.scrollLeft > track.scrollWidth - track.clientWidth - 8; };
      // One arrow = as many whole cards as fit, so a card always lands right on the edge (80 % of the row
      // left the first card cut, user 2026-12-18)
      const step = dir => {
        const cards = track.children, w = cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : track.clientWidth;
        const fit = Math.max(1, Math.floor((track.clientWidth - 32 + 16) / w));
        const at = Math.round(track.scrollLeft / w);
        const max = track.scrollWidth - track.clientWidth;
        let left = Math.max(0, (at + dir * fit) * w);
        if (left > max - w / 2) left = max;   // last cards: go right to the end (the arrow then hides)
        track.scrollTo({ left, behavior: 'smooth' });
      };
      prev.addEventListener('click', () => step(-1));
      next.addEventListener('click', () => step(1));
      track.addEventListener('scroll', ends, { passive: true });
      requestAnimationFrame(ends);
      if (nudge) nudge.observe(track);
      later(() => { if (track.isConnected) add(FIRST, COUNT); });
      box.appendChild(sec);
    });
    // Title over the full catalogue, same style as the rows (user, 2026-12-18), only when there are rows above it
    if (box.children.length) box.insertAdjacentHTML('beforeend', `<div class="shelf__head shelf__head--all"><h2 class="shelf__title">${tr('Catalog')}</h2></div>`);
    box.hidden = !box.children.length;
    shown = true;
  }

  box.addEventListener('click', e => {
    const b = e.target.closest('.shelf__all');
    if (!b) return;
    const tab = document.querySelector(`.cat-tab[data-cat="${b.dataset.tab}"]`);
    if (tab) { tab.hidden = false; tab.click(); }
  });
  document.addEventListener('localechange', () => { if (shown) render(true); });

  // Cards exactly as wide as the catalogue's (user, 2026-12-18: « encore trop petit »): the grid's column width
  const grid = document.getElementById('productsGrid');
  function size() {
    const col = parseFloat(getComputedStyle(grid).gridTemplateColumns);
    if (col > 0) box.style.setProperty('--shelf-w', col + 'px');
  }
  let sizeTimer;
  window.addEventListener('resize', () => { clearTimeout(sizeTimer); sizeTimer = setTimeout(size, 100); });

  // Room kept for the rows while the catalogue loads (user 2026-12-28: on Men <-> Women « les trucs bougent »): the
  // Best sellers row arrived after the first paint and pushed the whole catalogue ~460 px down (310 on a phone).
  // Grey cards of the same size hold its place from the start, the real row replaces them in place. Only when the
  // page opens on « All » (the only tab with rows); titles hidden until the real ones (else English for a moment)
  (function hold() {
    const tab = document.querySelector('.cat-tab.is-active');
    if (!tab || tab.dataset.cat !== 'all' || /[?&]show=/.test(location.search) || /^#p=/.test(location.hash)) return;
    size();
    const card = '<div class="skeleton-card"><div class="skeleton-card__image"></div><div class="skeleton-card__info"><span class="skeleton-card__line"></span><span class="skeleton-card__line skeleton-card__line--short"></span></div></div>';
    box.innerHTML = '<section class="shelf shelf--wait" aria-hidden="true"><div class="shelf__head"><h2 class="shelf__title">&nbsp;</h2></div><div class="shelf__track">' + card.repeat(6) + '</div></section>' +
      '<div class="shelf__head shelf__head--all shelf--wait" aria-hidden="true"><h2 class="shelf__title">&nbsp;</h2></div>';
    box.hidden = false;
    shown = true;
  })();

  // `list` = the catalogue in its order on screen, to know which pieces it already shows near the top
  window.Shelves = { render: (show, list) => { if (list) catalog = list; if (show) size(); render(show); } };
})();
