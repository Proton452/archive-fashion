/* Men <-> Women on phones without Safari's page-change pictures (user, 2026-12-30): they left two white blocks, behind
   the time and behind the address bar. The page left hands over the HTML and photos of what is on screen; the new page
   draws it at the same place before its first paint, waits for its own first cards and photos (2 s at most), then fades
   it out. Only from the bottom bar (js/tabbar.js calls leave()); other page changes keep the View Transition.
   Loaded in the <head> of index.html / women.html; show() is called right after #productsGrid. */
(function () {
  const KEY = 'old-view', EXTRA = 200;   // px drawn under the screen: Safari shows them behind its address bar
  let saved = null, leaving = false;
  if (!matchMedia('(max-width: 839px), (max-width: 1023px) and (hover: none), (max-width: 1023px) and (pointer: coarse)').matches) return;
  const de = document.documentElement;
  const st = document.createElement('style');
  st.textContent = '@view-transition { navigation: none; }';
  try { saved = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch (e) {}
  if (!de.classList.contains('from-switch')) saved = null;
  if (saved) {   // for this arrival only: Women -> Guide keeps its fade
    document.head.append(st);
    addEventListener('load', () => { if (!leaving) st.remove(); });
  }
  addEventListener('pageshow', e => { if (e.persisted) { leaving = false; st.remove(); } });
  // Speed: the first photos of each catalogue are remembered, so the next change asks for them at once (as soon as the
  // finger touches the other button, then again in the new page's <head>), with the list of products
  const HERE = /^\/women/.test(location.pathname) ? 'women' : 'men', OTHER = HERE === 'men' ? 'women' : 'men';
  const warm = which => { try { window['__warm_' + which] = JSON.parse(localStorage.getItem('first-' + which) || '[]').map(src => { const i = new Image(); i.src = src; return i; }); } catch (e) {} };
  if (saved) {
    window.oldViewList = fetch('/data/' + HERE + '.json', { cache: 'force-cache' });   // checked by the page left, a moment ago
    warm(HERE);
  }
  document.addEventListener('pointerdown', e => {
    if (window['__warm_' + OTHER] || !e.target.closest || !e.target.closest('.tabbar__seg')) return;
    warm(OTHER); pack();
  }, { passive: true });
  function remember() {   // at the top of the page, once its first photos are there
    if (scrollY > 5) return;
    const l = ready();
    if (l && l.length) try { localStorage.setItem('first-' + HERE, JSON.stringify(l.map(i => i.currentSrc || i.src))); } catch (e) {}
  }
  addEventListener('load', () => setTimeout(remember, 1500));

  // The photos on screen, kept ready as text (data: addresses) for the next page: asked again there, even from the
  // browser's cache, they took ~0.5 s (measured in Safari's engine): slow, or cards without photos for one frame
  const data = new Map();
  function pack() {
    const list = [...document.body.querySelectorAll('#shelves img, #productsGrid img')].filter(i => { const q = i.getBoundingClientRect(); return i.complete && i.naturalWidth && q.width && q.bottom > 0 && q.top < innerHeight + EXTRA && q.left < innerWidth && q.right > 0; });
    const urls = new Set(list.map(i => i.currentSrc || i.src));
    for (const u of data.keys()) if (!urls.has(u)) data.delete(u);
    urls.forEach(u => {
      if (data.has(u) || !/^https?:/.test(u)) return;
      data.set(u, '');
      fetch(u, { cache: 'force-cache' }).then(q => q.ok ? q.blob() : Promise.reject()).then(b => new Promise((ok, no) => {
        if (b.size > 150000) return no();
        const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b);
      })).then(d => { if (data.has(u)) data.set(u, d); }).catch(() => data.delete(u));
    });
  }
  let pk = 0;
  const packSoon = () => { clearTimeout(pk); pk = setTimeout(pack, 350); };
  addEventListener('scroll', packSoon, { passive: true });
  addEventListener('load', () => setTimeout(pack, 1200));
  addEventListener('load', () => setTimeout(() => { fetch('/data/' + OTHER + '.json').then(q => q.text()).catch(() => {}); }, 1500));   // the other catalogue's list, ready in the cache

  // ─── Page left: only what is on screen (whole rows), and where its first piece is ───
  addEventListener('pagehide', () => {
    try {
      if (!leaving) return;
      const sec = document.querySelector('.collection'), grid = document.getElementById('productsGrid'), shelves = document.getElementById('shelves');
      if (!sec || !grid || !grid.querySelector('.product-card')) return;
      const low = innerHeight + EXTRA, box = document.createElement('div');
      let top = null;
      const seen = r => r.height && r.bottom > 0 && r.top < low;
      const keep = (el, r) => { if (top === null) top = r.top; return el.cloneNode(true); };
      const outer = sec.cloneNode(false);
      if (shelves) {
        const r = shelves.getBoundingClientRect();
        if (seen(r)) {
          const copy = keep(shelves, r);
          const from = shelves.querySelectorAll('.shelf__track');
          copy.querySelectorAll('.shelf__track').forEach((t, i) => {
            t.dataset.left = from[i].scrollLeft;
            [...from[i].children].forEach((c, k) => { if (Math.abs(c.getBoundingClientRect().left) > innerWidth * 2.5) t.children[k].dataset.out = ''; });
            t.querySelectorAll(':scope > [data-out]').forEach(c => { c.replaceChildren(); });
          });
          outer.append(copy);
        }
      }
      const g = grid.cloneNode(false), rects = [...grid.children].map(c => c.getBoundingClientRect());
      const rows = new Set(rects.filter(seen).map(r => Math.round(r.top)));
      [...grid.children].forEach((c, i) => { if (rects[i].height && rows.has(Math.round(rects[i].top))) g.append(keep(c, rects[i])); });
      outer.append(g);
      if (top === null) return;
      box.append(outer);
      // the bars too: the first paint may come before the page has built its own (they are dropped in show())
      for (const s of ['.nav', '#shopBar', '.tabbar', '.chat-bubble']) {
        const e = document.querySelector(s); if (!e) continue;
        const c = e.cloneNode(true); c.dataset.bar = '';
        if (s === '#shopBar') { c.classList.remove('is-fixed', 'is-stuck'); c.style.cssText = 'position:absolute;left:0;right:0;margin:0;transform:none;top:' + e.getBoundingClientRect().top + 'px'; }
        c.querySelectorAll('.profile-menu').forEach(m => m.remove());
        box.append(c);
      }
      box.querySelectorAll('script').forEach(e => e.remove());
      box.querySelectorAll('img').forEach(i => { i.loading = 'eager'; i.decoding = 'sync'; });
      const imgs = [...sec.querySelectorAll('img')].filter(i => { const q = i.getBoundingClientRect(); return i.complete && q.width && seen(q) && q.left < innerWidth && q.right > 0; }).map(i => i.currentSrc || i.src).map(u => data.get(u) || u);
      box.querySelectorAll('.collection img').forEach(i => { const d = data.get(i.currentSrc || i.src); if (d) { i.removeAttribute('srcset'); i.src = d; } });
      const b = getComputedStyle(document.body);
      sessionStorage.setItem(KEY, JSON.stringify({ imgs, html: box.innerHTML, top, lh: b.lineHeight, ls: b.letterSpacing }));
    } catch (e) {}
  });

  // ─── New page ───
  let view = null, chat = null;
  function ready() {
    const grid = document.getElementById('productsGrid'), sh = document.getElementById('shelves');
    if (!grid || !grid.querySelector('.product-card') || (sh && sh.querySelector('.shelf--wait'))) return null;
    const list = [], h = innerHeight + 60;
    const shown = e => { const r = e.getBoundingClientRect(); return r.width && r.top < h && r.bottom > 0 && r.left < innerWidth && r.right > 0; };
    for (const i of document.body.querySelectorAll('#shelves .product-card__image > img, #productsGrid > .product-card .product-card__image > img')) {
      if (!shown(i)) continue;
      if (!i.complete || i.classList.contains('is-wait')) return null;
      list.push(i);
    }
    ready.big = ready.big || performance.now();   // then the small model photos, 0.4 s more at most
    if (performance.now() - ready.big < 400) {
      for (const t of document.body.querySelectorAll('#shelves .card-style, #productsGrid .card-style')) {
        if (!shown(t)) continue;
        if (t.classList.contains('is-loaded')) list.push(t.firstElementChild);
        else if (!t.classList.contains('is-done')) return null;
      }
    }
    return list;
  }
  let over = false;
  function finish() {
    if (over) return; over = true;
    const end = () => { de.classList.remove('old-view-on'); view.remove(); if (chat) chat.remove(); de.classList.remove('vt-on'); };
    if (!view.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return end();
    const a = view.animate({ opacity: [1, 0] }, { duration: 130, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' });
    a.onfinish = a.oncancel = end;
  }
  // The old page is put back at once, hidden with the whole page (display: none) until its photos, in the browser's cache,
  // are loaded: with nothing to paint, Safari keeps the page left on screen. Painting sooner showed a page without its
  // cards, then without their photos, for ~0.06 s (filmed). 0.45 s at most, big photos only (0.2 s: they were missing for one frame, 3 films out of 6)
  let held = false;
  if (saved) {
    held = true;
    de.style.display = 'none';
    de.classList.add('has-tabbar');   // js/tabbar.js sets it a moment later: the chat button would move
    view = document.createElement('div');
    view.className = 'old-view';
    view.setAttribute('aria-hidden', 'true');
    view.inert = true;
    view.style.height = innerHeight + EXTRA + 'px';
    view.style.lineHeight = saved.lh; view.style.letterSpacing = saved.ls;
    view.innerHTML = saved.html;
    chat = view.querySelector('.chat-bubble');
    de.append(view);
    // always after <body>: the page's scripts must find its own parts first
    new MutationObserver((l, m) => { if (document.body) { m.disconnect(); de.append(view); } }).observe(de, { childList: true });
    const vis = new Set(saved.imgs);
    const wait = [...view.querySelectorAll('.collection img')].filter(i => vis.has(i.src) && !i.complete && !i.closest('.card-style'));
    const go = () => {
      if (!held) return; held = false;
      de.style.display = '';
      view.querySelectorAll('.shelf__track').forEach(t => { t.scrollLeft = +t.dataset.left; });
      const sec = view.firstElementChild, first = sec.querySelector('.shelves') || sec.querySelector('.collection__grid > *');
      sec.style.marginTop = saved.top - first.getBoundingClientRect().top - scrollY + (parseFloat(getComputedStyle(sec).marginTop) || 0) + 'px';
      if (shown) start();
      dispatchEvent(new Event('resize'));   // what was measured meanwhile (tabs, bars) is measured again
    };
    Promise.all(wait.map(i => new Promise(r => { i.onload = i.onerror = r; }))).then(go);
    setTimeout(go, 450);
  }
  let shown = false;
  function start() {   // the page's own bars and grid are there
    // The old bars stay over the new ones until the end (else « Rechercher… » and the bottom bar were seen being built,
    // two blinks, user 2026-12-30). Only the top bar is the real one: Safari takes the colour behind the time from it
    view.querySelectorAll('.nav[data-bar]').forEach(e => e.remove());
    de.classList.add('old-view-on');
    addEventListener('pagereveal', () => de.classList.add('vt-on'));   // js/card-styles.js: small photos on screen load at once
    de.classList.add('vt-on');
    setTimeout(finish, 2000);
    (function tick() {
      if (over) return;
      const list = ready();
      if (!list) return requestAnimationFrame(tick);
      Promise.all(list.map(i => i.decode ? i.decode().catch(() => {}) : 0)).then(finish);
    })();
  }
  window.oldView = { leave() { leaving = true; document.head.append(st); }, show() { shown = true; if (saved && !held) start(); } };
})();
