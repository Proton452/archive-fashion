/* ─── Product views (GA4 e-commerce: view_item_list / select_item) ───────────
   Counts how often each product card is really seen (at least half of it on
   screen for 1 second), once per item per page load, so clicks can be compared
   with views: an item seen 50 times and clicked 10 times is trendier than a
   best seller seen 2,000 times and clicked 60 times.
   Views are sent in batches (20 items, or 3 s after the first one, or when the
   page is left). Clicks: ItemViews.select(p) next to click_product in
   main.js / women.js.
   In GA4: Explore → Free form, dimension "Item name" (or "Item ID"), metrics
   "Items viewed in list", "Items clicked in list", "Item list click-through rate". */
(function () {
  const grid = document.getElementById('productsGrid');
  if (!grid || !('IntersectionObserver' in window)) return;

  const PAGE = /women/.test(location.pathname) ? 'women' : 'men';
  const SEEN_MS = 1000, BATCH = 20, FLUSH_MS = 3000;

  const listName = () => PAGE + ' / ' + (typeof currentCategoryTab !== 'undefined' ? currentCategoryTab : 'all');

  function toItem(p) {
    return {
      item_id: window.Favs ? Favs.key(p) : String(p.id || p.lien || ''),
      item_name: p.name || '',
      item_brand: p.brand || '',
      item_category: p.article || '',
    };
  }

  function send(name, items) {
    if (typeof gtag === 'function' && items.length) {
      gtag('event', name, { item_list_name: listName(), items, transport_type: 'beacon' });
    }
  }

  // ─── Views ───
  const counted = new Set();   // item ids already sent on this page load
  const timers = new Map();    // card → pending 1 s timer
  let queue = [], flushTimer = null;

  function flush() {
    clearTimeout(flushTimer); flushTimer = null;
    const items = queue; queue = [];
    send('view_item_list', items);
  }

  function seen(card) {
    timers.delete(card);
    io.unobserve(card);
    const p = card._product;
    if (!p) return;
    const item = toItem(p);
    if (!item.item_id || counted.has(item.item_id)) return;
    counted.add(item.item_id);
    queue.push(item);
    if (queue.length >= BATCH) flush();
    else if (!flushTimer) flushTimer = setTimeout(flush, FLUSH_MS);
  }

  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      const card = e.target;
      if (e.isIntersecting) {
        if (!timers.has(card)) timers.set(card, setTimeout(seen, SEEN_MS, card));
      } else if (timers.has(card)) {
        clearTimeout(timers.get(card));
        timers.delete(card);
      }
    });
  }, { threshold: 0.5 });

  function watch(node) {
    if (node.nodeType === 1 && node.classList.contains('product-card')) io.observe(node);
  }
  grid.querySelectorAll('.product-card').forEach(watch);
  new MutationObserver(records => records.forEach(r => {
    r.addedNodes.forEach(watch);
    r.removedNodes.forEach(n => {
      if (timers.has(n)) { clearTimeout(timers.get(n)); timers.delete(n); }
      if (n.nodeType === 1) io.unobserve(n);
    });
  })).observe(grid, { childList: true });

  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  window.addEventListener('pagehide', flush);

  window.ItemViews = {
    // A far card emptied by main.js / women.js (parkCard): not watched while far (thousands of cards passed quickly
    // stayed watched and slowed every frame of the scroll); watched again when put back, unless already counted
    park(card) {
      if (timers.has(card)) { clearTimeout(timers.get(card)); timers.delete(card); }
      io.unobserve(card);
    },
    unpark(card) {
      const id = card._product && toItem(card._product).item_id;
      if (!id || !counted.has(id)) io.observe(card);
    },
    // Click on a product card. A card clicked before its 1 s is up still counts as seen
    // (no item with more clicks than views); pending views go first.
    select(p) {
      const item = toItem(p);
      if (item.item_id && !counted.has(item.item_id)) { counted.add(item.item_id); queue.push(item); }
      flush();
      send('select_item', [item]);
    },
  };
})();
