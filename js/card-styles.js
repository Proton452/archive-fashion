/* ==============================================
   Style thumbnails on the catalog cards (Men / Women), in the price row on the right (the
   Photos pill sits on the image, top right): the first styles (colours / designs) — 4 on
   computers, 3 on phones — then "+N" as text, with a big invisible click area.
   - A tap opens the photos window on that style (js/photos.js); "+N" on the next one.
   - Computers: hovering a thumbnail shows that style in the card's image.
   - The photos come from Bunny (copied by scripts/styles_to_bunny.py: the first 4 of each
     item), thumbnails resized by Bunny. One not there yet (new CSV) falls back once to
     img.theqcbook.com, which refuses bursts (HTTP 429): that's why a card's thumbnails load
     only once it's on screen and its own image is there, a few at a time, and one that's
     refused stays an empty grey square.
============================================== */

(function () {
  const SHOWN = 4;          // computers; phones hide the 4th (CSS) and show their own "+N"
  const MAX_AT_ONCE = 6;
  const narrow = window.matchMedia('(max-width: 480px)');

  const bunny  = (imageId, n) => `https://photostore.b-cdn.net/styles/${imageId}/${n}.webp`;
  const source = (imageId, n) => `https://img.theqcbook.com/products/${imageId}/${n}.webp?v5`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // Numbers of the first styles: 0, 1, 2, 3 unless the catalog says otherwise (9th field)
  // A page can set its own order for an item (window.STYLE_ORDER = { imageId: [3, 1, 2, 0] }, /mockup1 only)
  const override = p => window.STYLE_ORDER && window.STYLE_ORDER[p.imageId];
  const firstStyles = p => (override(p) || p.firstStyles || [0, 1, 2, 3]).slice(0, Math.min(SHOWN, p.styles));

  // Thumbnails already loaded on this page: address asked for -> address that worked. When the grid is redrawn (each
  // letter typed in the search bar, tab, sort...) they show at once, no grey square nor fade (user 2026-12-29)
  const loaded = new Map();

  function html(p) {
    if (!p.styles || !p.imageId) return '';
    const nums = firstStyles(p);
    const thumbs = nums.map((n, i) => {
      const src = `${bunny(p.imageId, n)}?width=102`, known = loaded.get(src);
      return `<span class="card-style${known ? ' is-loaded is-done' : ''}" role="button" tabindex="0" data-style="${i}"${override(p) ? ` data-open="${n}"` : ''} aria-label="${esc(t('Style'))} ${i + 1}">` +
        (known
          ? `<img alt="" decoding="sync" data-noretry src="${esc(known.src)}" data-full="${esc(known.full)}"></span>`
          : `<img alt="" decoding="async" data-noretry data-src="${src}" data-full="${bunny(p.imageId, n)}?width=600" data-fallback="${source(p.imageId, n)}"></span>`);
    }).join('');
    // "+N" counts what isn't shown: one more on phones (3 thumbnails)
    const more = (shown, cls) => p.styles > shown
      ? `<span class="card-styles__more ${cls}" role="button" tabindex="0" data-style="${shown}" aria-label="${esc(t('See the styles'))}">+${p.styles - shown}</span>`
      : '';
    return `<div class="card-styles">${thumbs}${more(nums.length, 'card-styles__more--wide')}${more(Math.min(3, nums.length), 'card-styles__more--phone')}</div>`;
  }

  // ─── Loading: on screen, after the card's image, 2 at a time ───
  const queue = [];
  let active = 0;

  function pump() {
    while (active < MAX_AT_ONCE && queue.length) load(queue.shift());
  }

  function load(img) {
    if (!img.isConnected) return;   // the grid was redrawn (filter, tab...)
    if (narrow.matches && img.parentElement.dataset.style === '3') return;  // hidden 4th thumbnail on phones (css ≤ 480 px). Was img.offsetParent: it made the browser lay out the whole page (1,000+ cards after a long scroll) for every thumbnail, a big part of the jerky scrolling (2026-12-15)
    active++;
    const done = ok => {
      img.onload = img.onerror = null;
      active--;
      if (ok) loaded.set(img.dataset.src, { src: img.src, full: img.dataset.full });
      img.parentElement.classList.toggle('is-loaded', ok);
      img.parentElement.classList.add('is-done');   // loaded or refused: the Men <-> Women fade stops waiting for it
      pump();
    };
    img.onload = () => { if (img.decode) img.decode().catch(() => {}); done(true); };
    img.onerror = () => {
      if (!img.dataset.fallback) return done(false);
      img.dataset.full = img.dataset.fallback;   // not on Bunny yet: the partner's photo, once
      delete img.dataset.fallback;
      img.src = img.dataset.full;
    };
    img.src = img.dataset.src;
  }

  const seen = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    const card = entry.target;
    seen.unobserve(card);
    const main = card.querySelector('.product-card__image > img');
    const start = () => {
      card.querySelectorAll('.card-style img[data-src]:not([src])').forEach(img => queue.push(img));
      pump();
    };
    // Men <-> Women (html.vt-on): thumbnails on screen load at once, with the big photos: the page change waits for
    // them (index.html / women.html). After it, they filled in one by one: a second blink (user 2026-12-29)
    if (document.documentElement.classList.contains('vt-on') && entry.boundingClientRect.top < innerHeight && entry.boundingClientRect.bottom > 0) {
      card.querySelectorAll('.card-style img[data-src]:not([src])').forEach(load);
    } else if (!main || main.complete) start();
    else {
      main.addEventListener('load', start, { once: true });
      main.addEventListener('error', start, { once: true });
    }
  }), { rootMargin: '1200px 0px' });   // thumbnails load before the card is reached, not while scrolling past it

  function observe(card) {
    if (card.querySelector('.card-style')) seen.observe(card);
  }

  // ─── Computers: hovering a thumbnail shows that style in the card's image ───
  if (window.matchMedia('(hover: hover)').matches) {
    document.addEventListener('mouseover', e => {
      const thumb = e.target.closest && e.target.closest('.card-style');
      if (!thumb || !thumb.classList.contains('is-loaded')) return;
      const box = thumb.closest('.product-card').querySelector('.product-card__image');
      let preview = box.querySelector('.card-style-preview');
      if (!preview) {
        preview = document.createElement('img');
        preview.className = 'card-style-preview';
        preview.alt = '';
        preview.dataset.noretry = '';
        box.append(preview);
      }
      const img = thumb.querySelector('img');
      preview.src = img.dataset.full || img.src;
      box.classList.add('is-previewing');
    });
    document.addEventListener('mouseout', e => {
      const thumb = e.target.closest && e.target.closest('.card-style');
      if (!thumb || (e.relatedTarget && thumb.contains(e.relatedTarget))) return;
      thumb.closest('.product-card').querySelector('.product-card__image').classList.remove('is-previewing');
    });
  }

  // the grid is redrawn: forget the old cards and their waiting thumbnails
  function reset() { seen.disconnect(); queue.length = 0; }

  window.CardStyles = { html, observe, reset };
})();
