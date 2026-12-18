/* ==============================================
   Rows above the catalogue, "All" tab only (no search, filter or price sort): 16 pieces each, swiped sideways:
   Best sellers (the sheet's order; no arrow to the tab since 2026-12-18, user: the tab is right above), then New in. Same for everyone (a "Recently viewed"
   row for visitors coming back was weighed and left out for now: a small gain, kept simple to judge). Decided with the
   user, 2026-12-18; clicks tracked as click_product source shelf_best / shelf_new, to review after 2 weeks.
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

  function rows() {
    const items = (typeof allProducts !== 'undefined' ? allProducts : []);
    const best = () => BestSellers.order(items.filter(p => p.isBestSeller && !disliked(p))).slice(0, COUNT);
    const fresh = () => {
      const pool = items.filter(p => !p.fromSheet && p.imageId && !disliked(p) && !NOT_NEW.has(String(p.id)) && !(window.Season && Season.dated && Season.dated(p)))
        .sort((a, b) => Number(b.imageId) - Number(a.imageId)).slice(0, COUNT * 3);
      const liked = p => window.Tri && Tri.choice && Tri.choice(p.id) === 'like';
      return pool.filter(liked).concat(pool.filter(p => !liked(p))).slice(0, COUNT);
    };
    return [{ id: 'best', title: 'Best Sellers', tab: null, list: best() }, { id: 'new', title: 'New in', tab: null, list: fresh() }];
  }

  const tr = s => (window.t ? t(s) : s);
  // Phone: the first row slides ~70 px and back once per visit when it comes into view (« on sait pas qu'on peut scroll »)
  // "Phone" = the site's phone layout (bottom bar), same query as css/style.css
  const touch = window.matchMedia('(max-width: 839px), (max-width: 1023px) and (hover: none), (max-width: 1023px) and (pointer: coarse)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let nudged = false;
  try { nudged = sessionStorage.getItem('shelf-nudge') === '1'; } catch (e) {}
  const nudge = touch && !nudged && 'IntersectionObserver' in window ? new IntersectionObserver(entries => entries.forEach(e => {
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

  window.Shelves = { render: show => { if (show) size(); render(show); } };
})();
