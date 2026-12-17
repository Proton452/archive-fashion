/* Android phones / tablets: hold a product card ~0.5 s to copy its Lovegobuy link instead of opening it
   (user: visitors who order in the Lovegobuy app copy the link to paste it there; on a computer the
   right click already does it). The copied link is the card's own href, so it keeps the partner
   invite code (js/partner.js). The phone's own long-press menu stays off on cards (no "Save image",
   css/style.css): the copy is done here, then a small "Link copied" note shows above the tab bar.
   The copy happens when the finger lifts (touchend lets the page write to the clipboard; a timer
   alone doesn't, Safari refuses it). Heart, Photos badge and style thumbnails keep their own taps. */
(function () {
  // iPhone / iPad: Safari never lets a page write to the clipboard after a long press (only right after
  // a tap), and on the user's iPhone even "Tap to copy" was refused. There the cards get Apple's own link
  // menu instead ("Copy Link"…, css/style.css, same @supports test), so this script stays out of the way.
  if (window.CSS && CSS.supports && CSS.supports('-webkit-touch-callout', 'none')) return;
  const HOLD_MS = 500, MOVE_PX = 10;
  const SKIP = '.product-card__fav, .product-card__photos, .card-styles, .tri-btns';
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

  // Copy right inside the finger's gesture: the old way first (synchronous, works in Safari and the
  // in-app browsers that block the Clipboard API), then the Clipboard API. If the phone still refuses,
  // the note becomes a "Tap to copy" button: a plain tap always counts as the visitor's own gesture.
  function copy(text, c) {
    const done = () => {
      note(t('Link copied'));
      if (typeof gtag === 'function') {
        const p = c._product || {};
        gtag('event', 'copy_link', { transport_type: 'beacon', item_name: p.name || '', item_brand: p.brand || '' });
      }
    };
    if (legacyCopy(text)) return done();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, () => offerTap(text, done));
    } else offerTap(text, done);
  }

  // execCommand('copy') with a real selection (Safari refuses an empty one) on a selectable span:
  // the site makes fields and the page frame unselectable, so the span says so itself
  function legacyCopy(text) {
    const span = document.createElement('span');
    span.textContent = text;
    span.style.cssText = 'position:fixed;top:0;left:0;white-space:pre;opacity:0;pointer-events:none;' +
      '-webkit-user-select:text;user-select:text;';
    const onCopy = e => { if (e.clipboardData) { e.clipboardData.setData('text/plain', text); e.preventDefault(); } };
    document.body.appendChild(span);
    document.addEventListener('copy', onCopy, true);
    const sel = window.getSelection(), range = document.createRange();
    let ok = false;
    try {
      sel.removeAllRanges(); range.selectNodeContents(span); sel.addRange(range);
      ok = document.execCommand('copy');
    } catch (err) {}
    document.removeEventListener('copy', onCopy, true);
    try { sel.removeAllRanges(); } catch (err) {}
    span.remove();
    return ok;
  }

  function offerTap(text, done) {
    note(t('Tap to copy the link'), true);
    el.onclick = () => {
      el.onclick = null;
      if (legacyCopy(text)) return done();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, () => note(t("Couldn't copy the link")));
      } else note(t("Couldn't copy the link"));
    };
  }

  let el = null, hideTimer = 0;
  const CHECK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  const LINK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>';
  function note(msg, tap) {
    if (!el) {
      el = document.createElement('button');
      el.type = 'button';
      el.className = 'copy-note';
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    if (!tap) el.onclick = null;
    el.classList.toggle('is-tap', !!tap);
    el.innerHTML = (tap ? LINK : CHECK) + '<span></span>';
    el.lastChild.textContent = msg;
    void el.offsetWidth;
    el.classList.add('is-visible');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { el.classList.remove('is-visible'); el.onclick = null; }, tap ? 5000 : 1800);
  }
})();
