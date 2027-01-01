/* Scrolling down frees space for products, any scroll up brings things back.
   - Phones: the top nav and the sticky shop bar (tabs + search) both hide.
   - Larger screens: only the shop bar hides; the nav (with the sign-up
     button) always stays.
   Shared by every page. */

(function () {
  const root    = document.documentElement;
  const nav     = document.getElementById('nav');
  const shopBar = document.getElementById('shopBar');
  if (!nav) return;

  const phone = window.matchMedia('(max-width: 600px)');
  // Change a class only when it really changes: classList.add / remove write the class attribute
  // even when nothing changes, and a write on <html> makes the browser restyle the whole page
  // (hundreds of cards). This ran ~3 times per frame while scrolling: the stutter
  const setClass = (el, cls, on) => { if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on); };
  const MIN_DELTA = 6;   // ignore tiny finger jitters
  const SHOW_DELTA = 36;  // px up before the bars come back
  let lastY = window.scrollY;
  let ticking = false;

  // Nav and shop bar both slide up by this distance, so they move as one block
  function measureBar() {
    const h = nav.offsetHeight + (shopBar ? shopBar.offsetHeight : 0);
    root.style.setProperty('--header-h', h + 'px');
  }

  // Hiding is only allowed once the shop bar's own spot in the page has scrolled
  // off screen; hiding earlier would leave that spot as a blank strip above the
  // products. Pages without a shop bar just need to be past the nav.
  function canHide(y) {
    if (!shopBar) return y > nav.offsetHeight * 2;
    const above = shopBar.previousElementSibling;   // the hero
    if (!above) return false;
    return above.getBoundingClientRect().bottom + shopBar.offsetHeight <= 0;
  }

  function menuOpen() {
    const menu = document.getElementById('navMobile');
    return menu && menu.classList.contains('is-open');
  }

  // Blur under the bars follows the scroll (like iOS): 0 while the page's top is in place, growing
  // over VEIL_RAMP px as content goes under the bars. A fade set off at one point felt abrupt.
  // Written on the nav only (a variable on <html> would restyle the whole page each frame)
  const VEIL_RAMP = 180;
  let veil = -1;
  function markVeil() {
    let start;
    if (shopBar) {
      const above = shopBar.previousElementSibling;
      // the point where the tabs bar sticks under the nav
      start = above ? above.getBoundingClientRect().bottom + window.scrollY - (parseFloat(getComputedStyle(shopBar).top) || 0) : 0;
    } else {
      start = 0;
    }
    const v = Math.round(Math.min(1, Math.max(0, (window.scrollY - start) / VEIL_RAMP)) * 100) / 100;
    if (v !== veil) { veil = v; nav.style.setProperty('--veil', v); }
  }

  function update() {
    ticking = false;
    const y = window.scrollY;
    markStuck();
    markCompact();
    markVeil();

    // Phones hide everything; larger screens only the shop bar (and only where there is one)
    // window.NAV_HIDE_ALL (set by /mockup1): computers hide the nav too, like phones
    const all = phone.matches || window.NAV_HIDE_ALL;   // Reviews, Guide, FAQ… too since 2026-12-30: the nav stayed there and Safari's top went black (user)
    const hideClass  = all ? 'nav-hidden' : 'bar-hidden';
    const otherClass = all ? 'bar-hidden' : 'nav-hidden';
    setClass(root, otherClass, false);
    if (!all && !shopBar) { lastY = y; return; }

    // The page is frozen while the mobile chat sheet is open: ignore those jumps
    if (root.classList.contains('chat-open')) { lastY = y; return; }

    const delta = y - lastY;
    if (!canHide(y) || menuOpen()) {
      setClass(root, hideClass, false);
    } else if (delta > MIN_DELTA) {
      setClass(root, hideClass, true);
    } else if (delta < -SHOW_DELTA) {
      setClass(root, hideClass, false);
    }
    // Going down, every few px count; going up, the bar only comes back after a real move up
    // (SHOW_DELTA): between two trackpad swipes the page often moves back 1-20 px, which made the
    // bar slide in and out again on every swipe (a stutter on "swipe, swipe, swipe")
    if (delta > MIN_DELTA || delta < -SHOW_DELTA) lastY = y;   // small moves up add up until SHOW_DELTA
  }

  // Big logo while the visitor is still in the page's top section (title, buttons); the bar
  // shrinks once that section has scrolled away under it, i.e. where the catalog or the
  // page's content starts (Cinejoy does the same, ~525 px on a computer). It grows back
  // when the section comes back into view; 40 px of slack so it doesn't flicker.
  const heroEl = document.querySelector('.hero, .page-hero');
  function markCompact() {
    // the bar's resting bottom (its own shrink / hide transforms left out, so it can't feed back)
    const navBottom = (parseFloat(getComputedStyle(nav).top) || 0) + nav.offsetHeight;
    const edge = heroEl ? heroEl.getBoundingClientRect().bottom : 300 - window.scrollY;
    // Catalog (Men / Women): the logo shrinks at the very point where the tabs + search bar can
    // hide (canHide), so both move in one go instead of two moves 100-200 px apart. It stays
    // small until the top of the page is back. Other pages: when the top section is under the bar
    const at = shopBar ? -shopBar.offsetHeight : navBottom;
    if (edge < at) setClass(root, 'nav-compact', true);
    else if (edge > at + 40) setClass(root, 'nav-compact', false);
  }

  // Shop bar stuck under the nav (products scroll under it): it gets its frosted glass
  // (.is-stuck); at rest in the page it stays clear over the halo
  // Phones: once stuck, the bar switches from position: sticky to position: fixed, with an empty
  // spacer of its height keeping its place in the page. iPhone Safari treats a stuck sticky bar as
  // the page's header and paints its own top band from it, always a little late (user, 2026-12-05);
  // a fixed bar this far from the top edge isn't taken. Computers keep plain sticky.
  const PHONE_LAYOUT = window.matchMedia('(max-width: 839px), (max-width: 1023px) and (hover: none), (max-width: 1023px) and (pointer: coarse)');
  let spacer = null;
  let barGap = 0;   // the bar's own margin (-8 px), 0 once fixed (css .is-fixed)
  const readGap = () => { if (shopBar && !shopBar.classList.contains('is-fixed')) barGap = parseFloat(getComputedStyle(shopBar).marginTop) || 0; };
  readGap();
  if (shopBar) {
    spacer = document.createElement('div');
    spacer.className = 'shop-bar-spacer';
    spacer.setAttribute('aria-hidden', 'true');
    shopBar.after(spacer);   // after, not before: canHide() reads the element just before the bar (the hero)
    if (window.ResizeObserver) new ResizeObserver(() => {
      if (shopBar.classList.contains('is-fixed')) spacer.style.height = shopBar.offsetHeight + 'px';
    }).observe(shopBar);
  }
  function markStuck() {
    if (!shopBar) return;
    const fixed = shopBar.classList.contains('is-fixed');
    const stickTop = parseFloat(getComputedStyle(shopBar).top) || 0;
    // where the bar would be in the page: right under the block above it. Not read on the bar itself: while it slides
    // in or out its transform gave a wrong place, and back at the top it stayed marked as stuck (user 2026-12-29)
    const above = shopBar.previousElementSibling;
    const top = above ? above.getBoundingClientRect().bottom + barGap : (fixed ? spacer : shopBar).getBoundingClientRect().top;
    const stuck = top <= stickTop + 1;
    setClass(shopBar, 'is-stuck', stuck);
    const wantFixed = stuck && PHONE_LAYOUT.matches;
    if (wantFixed !== fixed) {
      spacer.style.height = wantFixed ? shopBar.offsetHeight + 'px' : '';
      spacer.style.marginTop = wantFixed ? barGap + 'px' : '';   // same gap as the bar: the catalogue jumped 8 px
      setClass(shopBar, 'is-fixed', wantFixed);
    }
  }

  let restTimer = 0;
  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
    clearTimeout(restTimer);
    restTimer = setTimeout(update, 160);   // once more when the page is still: the bars always end in the right state
  }, { passive: true });

  window.addEventListener('resize', () => { readGap(); measureBar(); update(); }, { passive: true });

  // Back to the top (↑ button, tap on the current page in the phone bar): from far down, straight to just under the
  // first screen, then a short glide. The whole catalogue rushed past before (user 2026-12-29)
  window.goTop = () => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const near = Math.round(window.innerHeight * 0.8);
    if (window.scrollY > near * 3) window.scrollTo({ top: near, behavior: 'instant' });
    window.scrollTo({ top: 0, behavior: calm ? 'instant' : 'smooth' });
  };

  // Men <-> Women from the top bar: the next page skips its full hero entrance (same flag
  // as the phone switch, js/gender-switch.js), so with the page cross-fade it feels like one page
  const onCatalog = !!document.getElementById('productsGrid');
  const DATA = { '/': '/data/men.json', '/women': '/data/women.json' };
  const fetched = new Set();
  const prefetch = url => {
    if (fetched.has(url)) return;
    fetched.add(url);
    const l = document.createElement('link');
    l.rel = 'prefetch';
    l.href = url;
    if (url.endsWith('.json')) l.as = 'fetch';
    document.head.appendChild(l);
  };
  document.querySelectorAll('.nav__link').forEach(a => {
    const page = () => a.dataset.page || a.getAttribute('href');   // page without the creator code (partner.js keeps it in data-page)
    // Hovering a link loads that page (and its catalog) in the background: the click then opens it at once
    const warm = () => {
      if (a.classList.contains('is-active-page')) return;
      prefetch(a.getAttribute('href'));
      if (DATA[page()]) prefetch(DATA[page()]);
    };
    const open = e => {
      if (a.classList.contains('is-active-page') || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      if (onCatalog && (page() === '/' || page() === '/women')) {
        try { sessionStorage.setItem('gender-switch', '1'); } catch (err) {}
      }
      // Like lovegofinds' Men / Women switch: the white pill finishes sliding here, then the next
      // page opens with it already in place. Sliding during the page change stuttered (the new
      // page loading at the same time)
      if (!thumb) return;
      e.preventDefault();
      const cur = document.querySelector('.nav__link.is-active-page');
      const line = slideLine(cur, a);   // computers: the line under the current link slides to the clicked one
      if (cur) cur.classList.remove('is-active-page');
      a.classList.add('is-active-page');
      placeThumb(true);
      // no visible pill (new design: the link is underlined, the line moves at once): open the page now,
      // waiting 0.3 s for nothing made Men <-> Women feel slow (user 2026-12-28)
      const wait = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : thumb.offsetWidth ? 300 : line ? 230 : 0;
      setTimeout(() => { location.href = a.getAttribute('href'); }, wait);   // with the creator code (/women/<code>), read now
    };
    a.addEventListener('pointerenter', warm);
    a.addEventListener('click', open);
    // The logo opens Men too: same slide of the line (user 2027-01-01). Phones: the links are hidden, plain link
    const logo = page() === '/' && document.querySelector('.nav__brand');
    if (logo) {
      logo.addEventListener('pointerenter', () => { if (a.offsetWidth) warm(); });
      logo.addEventListener('click', e => { if (a.offsetWidth && !e.defaultPrevented) open(e); });
    }
  });

  // Men | Women switch of the category row (computers, css .cat-gender): the white pill slides to
  // the other side, then the page changes (same as the top bar); hover preloads the page
  document.querySelectorAll('.cat-gender__opt').forEach(a => {
    const page = () => a.dataset.page || a.getAttribute('href');
    a.addEventListener('pointerenter', () => {
      if (a.classList.contains('is-active')) return;
      prefetch(a.getAttribute('href'));
      if (DATA[page()]) prefetch(DATA[page()]);
    });
    a.addEventListener('click', e => {
      if (a.classList.contains('is-active') || e.metaKey || e.ctrlKey || e.shiftKey || e.button) { if (a.classList.contains('is-active')) e.preventDefault(); return; }
      e.preventDefault();
      try { sessionStorage.setItem('gender-switch', '1'); } catch (err) {}
      const seg = a.parentElement;
      seg.querySelectorAll('.cat-gender__opt').forEach(o => o.classList.toggle('is-active', o === a));
      seg.classList.toggle('is-second', a === seg.querySelectorAll('.cat-gender__opt')[1]);
      const wait = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300;
      setTimeout(() => { location.href = a.getAttribute('href'); }, wait);   // with the creator code if any (partner.js), read now
    });
  });

  // White pill under the current link: one element that slides from link to link (on click
  // here, then the page cross-fade carries it to its place on the next page, view-transition-name)
  const pill = document.querySelector('.nav__pill');
  let thumb = null;
  // Computers (new design): the active link is underlined (css ::after). On click the line slides from the current
  // link to the clicked one (0.22 s), then the page opens with the line already there (user 2026-12-28). A separate
  // line in the bar does the slide (the links have no common box: .nav__pill is display: contents); the css line is hidden
  // meanwhile (.nav.is-line-moving), the moved one stays until the page changes (same place as the new page's)
  function slideLine(from, to) {
    if (!from || !to || from === to || thumb.offsetWidth || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    const st = getComputedStyle(from, '::after');
    if (st.content === 'none' || !parseFloat(st.height)) return null;
    const inL = parseFloat(st.left) || 0, inR = parseFloat(st.right) || 0, h = parseFloat(st.height), b = parseFloat(st.bottom) || 0;
    const nav = document.getElementById('nav');
    if (!nav) return null;
    const box = el => { const r = el.getBoundingClientRect(), n = nav.getBoundingClientRect(); return { x: r.left - n.left + inL, w: r.width - inL - inR, y: r.bottom - n.top - b - h }; };
    const f = box(from);
    const ln = document.createElement('span');
    ln.className = 'nav__line';
    ln.setAttribute('aria-hidden', 'true');
    Object.assign(ln.style, { left: f.x + 'px', top: f.y + 'px', width: f.w + 'px', height: h + 'px', background: st.backgroundColor, borderRadius: st.borderRadius });
    nav.appendChild(ln);   // inside the bar: it is in the bar's picture at the page change
    nav.classList.add('is-line-moving');
    requestAnimationFrame(() => {   // measured once the clicked link is the active one (its weight may change its width)
      const t = box(to);
      ln.animate([{ transform: 'none', width: f.w + 'px' }, { transform: 'translateX(' + (t.x - f.x) + 'px)', width: t.w + 'px' }],
        { duration: 220, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' });
    });
    addEventListener('pageshow', e => { if (e.persisted) { ln.remove(); nav.classList.remove('is-line-moving'); } }, { once: true });
    return ln;
  }
  function placeThumb(animate) {
    const on = pill && pill.querySelector('.nav__link.is-active-page');
    if (!thumb || !on || !on.offsetWidth) { if (thumb) thumb.style.opacity = on ? '' : '0'; return; }
    thumb.classList.toggle('is-still', !animate);
    thumb.style.opacity = '';
    thumb.style.width = on.offsetWidth + 'px';
    thumb.style.transform = 'translateX(' + on.offsetLeft + 'px)';
  }
  if (pill) {
    thumb = document.createElement('span');
    thumb.className = 'nav__pill-thumb';
    thumb.setAttribute('aria-hidden', 'true');
    pill.prepend(thumb);
    pill.classList.add('has-thumb');
    placeThumb(false);
    window.addEventListener('resize', () => placeThumb(false), { passive: true });
    document.addEventListener('localechange', () => requestAnimationFrame(() => placeThumb(false)));
    if (document.fonts) document.fonts.ready.then(() => placeThumb(false));
  }

  // Page change: the hero parts stay put (css html.vt-keep) only on Men <-> Women and only if the top
  // of the page is on screen; else they were off screen here and slid in over the new page's title
  window.addEventListener('pageswap', () => {
    let sw = false;
    try { sw = !!sessionStorage.getItem('gender-switch'); } catch (e) {}
    const hero = document.querySelector('.hero');
    const top = hero && hero.getBoundingClientRect().bottom > 0;
    document.documentElement.classList.toggle('vt-keep', sw && !!top);
    // any page change inside the site: the top bar keeps still if it's on screen (css html.vt-nav .nav)
    const nav = document.getElementById('nav');
    const nr = nav && nav.getBoundingClientRect();
    document.documentElement.classList.toggle('vt-nav', !!nr && nr.bottom > 0 && !document.documentElement.classList.contains('nav-hidden'));
  });

  measureBar();
  markStuck();
  markCompact();
  markVeil();
})();
