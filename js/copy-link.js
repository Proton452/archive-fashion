/* Phones / tablets: hold a product card ~0.5 s to copy its Lovegobuy link instead of opening it
   (user: visitors who order in the Lovegobuy app copy the link to paste it there; on a computer the
   right click already does it). The copied link is the card's own href, so it keeps the partner
   invite code (js/partner.js). The phone's own long-press menu stays off on cards (no "Save image",
   css/style.css): the copy is done here, then a small "Link copied" note shows above the tab bar.
   The copy happens when the finger lifts (touchend lets the page write to the clipboard; a timer
   alone doesn't, Safari refuses it). Heart, Photos badge and style thumbnails keep their own taps. */
(function () {
  const HOLD_MS = 500, MOVE_PX = 10;
  const SKIP = '.product-card__fav, .product-card__photos, .card-styles';
  let card = null, timer = 0, ready = false, x = 0, y = 0, blockClickUntil = 0;

  const t = s => (window.t ? window.t(s) : s);

  function reset() {
    clearTimeout(timer);
    if (card) card.classList.remove('is-copy-ready');
    card = null; ready = false;
  }

  document.addEventListener('touchstart', e => {
    reset();
    if (e.touches.length !== 1) return;
    const c = e.target.closest && e.target.closest('a.product-card[href]');
    if (!c || e.target.closest(SKIP)) return;
    card = c; x = e.touches[0].clientX; y = e.touches[0].clientY;
    timer = setTimeout(() => {
      ready = true;
      card.classList.add('is-copy-ready');
      if (navigator.vibrate) navigator.vibrate(12);
    }, HOLD_MS);
  }, { passive: true });

  document.addEventListener('touchmove', e => {
    if (!card) return;
    const p = e.touches[0];
    if (Math.abs(p.clientX - x) > MOVE_PX || Math.abs(p.clientY - y) > MOVE_PX) reset();
  }, { passive: true });

  document.addEventListener('touchend', e => {
    if (!card) return;
    const c = card, wasReady = ready;
    reset();
    if (!wasReady) return;
    e.preventDefault();                       // no click → Lovegobuy doesn't open
    blockClickUntil = Date.now() + 800;
    copy(c.href, c);
  }, { passive: false });

  document.addEventListener('touchcancel', reset, { passive: true });

  // Android: no native link menu on cards (iOS: -webkit-touch-callout: none already)
  document.addEventListener('contextmenu', e => {
    if (e.target.closest && e.target.closest('a.product-card[href]') && (card || Date.now() < blockClickUntil)) e.preventDefault();
  });

  // Safety net: a click that still follows the long press doesn't open the item
  document.addEventListener('click', e => {
    if (Date.now() < blockClickUntil && e.target.closest && e.target.closest('a.product-card')) {
      e.preventDefault(); e.stopPropagation();
    }
  }, true);

  function copy(text, c) {
    const done = ok => {
      note(ok ? t('Link copied') : t("Couldn't copy the link"));
      if (ok && typeof gtag === 'function') {
        const p = c._product || {};
        gtag('event', 'copy_link', { transport_type: 'beacon', item_name: p.name || '', item_brand: p.brand || '' });
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => done(true), () => done(fallback(text)));
    } else done(fallback(text));
  }

  // Older in-app browsers without the Clipboard API
  function fallback(text) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none;';
    document.body.appendChild(ta);
    ta.select(); ta.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (err) {}
    ta.remove();
    return ok;
  }

  let el = null, hideTimer = 0;
  function note(msg) {
    if (!el) {
      el = document.createElement('div');
      el.className = 'copy-note';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg><span></span>';
    el.lastChild.textContent = msg;
    void el.offsetWidth;
    el.classList.add('is-visible');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => el.classList.remove('is-visible'), 1800);
  }
})();
