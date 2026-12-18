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
  const later = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 300));

  const disliked = p => window.Tri && Tri.choice && Tri.choice(p.id) === 'dislike';

  function rows() {
    const items = (typeof allProducts !== 'undefined' ? allProducts : []);
    const best = () => BestSellers.order(items.filter(p => p.isBestSeller && !disliked(p))).slice(0, COUNT);
    const fresh = () => {
      const pool = items.filter(p => !p.fromSheet && p.imageId && !disliked(p) && !(window.Season && Season.dated && Season.dated(p)))
        .sort((a, b) => Number(b.imageId) - Number(a.imageId)).slice(0, COUNT * 3);
      const liked = p => window.Tri && Tri.choice && Tri.choice(p.id) === 'like';
      return pool.filter(liked).concat(pool.filter(p => !liked(p))).slice(0, COUNT);
    };
    return [{ id: 'best', title: 'Best Sellers', tab: null, list: best() }, { id: 'new', title: 'New in', tab: null, list: fresh() }];
  }

  const tr = s => (window.t ? t(s) : s);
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
      });
      add(0, FIRST);
      later(() => { if (track.isConnected) add(FIRST, COUNT); });
      box.appendChild(sec);
    });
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
