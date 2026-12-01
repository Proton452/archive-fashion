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
  const MIN_DELTA = 6;   // ignore tiny finger jitters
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

  function update() {
    ticking = false;
    const y = window.scrollY;
    markStuck();
    markCompact();

    // Phones hide everything; larger screens only the shop bar (and only where there is one)
    const hideClass  = phone.matches ? 'nav-hidden' : 'bar-hidden';
    const otherClass = phone.matches ? 'bar-hidden' : 'nav-hidden';
    root.classList.remove(otherClass);
    if (!phone.matches && !shopBar) { lastY = y; return; }

    // The page is frozen while the mobile chat sheet is open: ignore those jumps
    if (root.classList.contains('chat-open')) { lastY = y; return; }

    const delta = y - lastY;
    if (!canHide(y) || menuOpen()) {
      root.classList.remove(hideClass);
    } else if (delta > MIN_DELTA) {
      root.classList.add(hideClass);
    } else if (delta < -MIN_DELTA) {
      root.classList.remove(hideClass);
    }
    if (Math.abs(delta) > MIN_DELTA) lastY = y;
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
    if (edge < navBottom) root.classList.add('nav-compact');
    else if (edge > navBottom + 40) root.classList.remove('nav-compact');
  }

  // Shop bar stuck under the nav (products scroll under it): it gets its frosted glass
  // (.is-stuck); at rest in the page it stays clear over the halo
  function markStuck() {
    if (!shopBar) return;
    const top = shopBar.getBoundingClientRect().top;
    shopBar.classList.toggle('is-stuck', top <= parseFloat(getComputedStyle(shopBar).top) + 1);
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  }, { passive: true });

  window.addEventListener('resize', () => { measureBar(); update(); }, { passive: true });
  // Links pill on narrower computers (1024-1279 px, or Mac Safari windows) in long languages
  // (French, German, Portuguese…): if logo, links and the right side don't all fit, the
  // top bar's Sign up button steps aside (.nav-tight). The red one in the page, the menu
  // and every item link still carry the invite code.
  function fitNav() {
    const pill = document.querySelector('.nav__pill'), brand = document.querySelector('.nav__brand'),
          right = document.querySelector('.nav__right');
    root.classList.remove('nav-tight');
    if (!pill || !brand || !right || !pill.offsetWidth) return;
    const p = pill.getBoundingClientRect(), b = brand.getBoundingClientRect(), r = right.getBoundingClientRect();
    if (p.left < b.right + 12 || p.right + 8 > r.left || r.right > document.documentElement.clientWidth) root.classList.add('nav-tight');
  }
  fitNav();
  window.addEventListener('resize', fitNav, { passive: true });
  document.addEventListener('localechange', fitNav);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitNav);

  measureBar();
  markStuck();
  markCompact();
})();
