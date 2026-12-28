/* ==============================================
   Real photos (QC) — window opened from the camera badge on product cards
   (Men / Women pages). Photos taken in agents' warehouses on previous orders
   (some carry a Hipobuy watermark), from data/qc/<last 2 digits of the item id>.json.
   - Opens above the catalog, so closing it leaves the page exactly as it was.
   - Shared links /#p=<item id> open it (also on /women and creator links). Opening it from
     a card doesn't change the address (iPhone Safari would expand its bar), but Back closes it.
   - Photos slide under the finger (native scroll-snap). They are heavy
     (400-800 KB): only the one shown and its neighbours are loaded.
   - Phones: full screen, slides up from the bottom, drag it down to close.
   - Styles (official photos of each colour / design, `m` in the data): two buttons
     "Styles (16) | Real photos (10)" choose what the photo strip shows. With styles, a grid
     of all of them sits under the buttons: a tap shows that style big in the strip.
     Items with only one of the two show just that button (same look, no title).
============================================== */

(function () {
  const ARROW_SVG = '<svg class="btn-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9.5M8.5 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';   // drawn arrow after a button's text (was a → character in the text)
  // window.BUY_EXT_ICON (set by /mockup1): a diagonal « opens another site » arrow instead
  const EXT_SVG = '<svg class="btn-arrow btn-arrow--ext" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11l6.5-6.5M6 4.5h5.5V10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const LINK_TPL  = 'https://www.lovegobuy.com/product?id={id}&shop_type=weidian&invite_code=500EUROSOFFERED';
  const IMAGE_TPL = 'https://photostore.b-cdn.net/products/{id}.webp?width=400&quality=75&format=auto';   // = the card's (js/main.js)
  // Card photo replaced by a style (COVERS in build_catalog.py): same address as the card's
  const COVER_TPL = 'https://photostore.b-cdn.net/styles/{id}/{n}.webp?v=2&width=400&quality=75&format=auto';
  const cardImage = it => it.cv != null ? COVER_TPL.replace('{id}', it.i).replace('{n}', it.cv) : IMAGE_TPL.replace('{id}', it.i);
  const SOURCE_TPL = 'https://img.theqcbook.com/products/{id}.webp?v5';
  const STYLE_TPL = 'https://photostore.b-cdn.net/styles/{id}/{n}.webp';   // scripts/styles_to_bunny.py
  const STYLE_SOURCE_TPL = 'https://img.theqcbook.com/products/{id}/{n}.webp?v5';
  // A style not on Bunny yet (new CSV, copy not run): the partner's photo instead
  const styleSource = url => {
    const m = url.match(/^https:\/\/photostore\.b-cdn\.net\/styles\/(\d+)\/(\d+)\.webp/);
    return m ? STYLE_SOURCE_TPL.replace('{id}', m[1]).replace('{n}', m[2]) : null;
  };
  const HASH_RE = /^#p=(\d+)$/;
  const phone = window.matchMedia('(max-width: 700px)');

  const ICON_CLOSE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const ICON_PREV  = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
  const ICON_NEXT  = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

  const shards = {};
  let modal = null, sheet = null, track = null;
  let item = null, itemId = null, index = 0, pushedHash = false, lastFocus = null;
  let photos = [], styles = [], showing = 'qc';   // photo strip, style photos, 'qc' | 'styles' in the strip

  function el(tag, cls, html) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  function gaEvent(name, params) {
    if (typeof gtag === 'function') gtag('event', name, { transport_type: 'beacon', ...(params || {}) });
  }

  const isRTL = () => document.documentElement.dir === 'rtl';
  const escapeText = str => String(str).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function loadItem(id) {
    const key = id.slice(-2);
    if (!shards[key]) {
      shards[key] = fetch('/data/qc/' + key + '.json')
        .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .catch(err => { delete shards[key]; throw err; });
    }
    return shards[key].then(entries => entries[id] || null);
  }

  function buyLink(id) {
    let href = LINK_TPL.replace('{id}', id);
    if (window.PARTNER_CODE) href = href.replace(/invite_code=[^&\s]+/, 'invite_code=' + window.PARTNER_CODE);
    return href;
  }

  const niceName = s => (typeof formatName === 'function' ? formatName(s) : s);
  const catLabel = c => t(c.charAt(0).toUpperCase() + c.slice(1).toLowerCase());

  // ─── Window ───────────────────────────────────
  // window.QC_GRID (set by /mockup1, user 2026-12-28): on the Real photos side too, the right column shows a grid
  // of all the photos (like the styles); a tap shows that one big
  const QC_GRID = !!window.QC_GRID;
  const gridSet = set => set === 'styles' ? styles.length > 0 : (QC_GRID && item && item.q.length > 1);

  function build() {
    modal = el('div', 'photos-modal');
    modal.hidden = true;
    modal.innerHTML = `
      <div class="photos-sheet" role="dialog" aria-modal="true" aria-labelledby="photosTitle" tabindex="-1">
        <button type="button" class="photos-sheet__close">${ICON_CLOSE}</button>
        <div class="photos-gallery">
          <div class="photos-track"></div>
          <span class="photos-grip" aria-hidden="true"></span>
          <button type="button" class="photos-nav photos-nav--prev">${ICON_PREV}</button>
          <button type="button" class="photos-nav photos-nav--next">${ICON_NEXT}</button>
          <span class="photos-counter" aria-live="polite"></span>
        </div>
        <div class="photos-info">
          <div class="photos-tabs" role="tablist">
            <button type="button" class="photos-tab" role="tab" data-set="styles"></button>
            <button type="button" class="photos-tab" role="tab" data-set="qc"></button>
          </div>
          <p class="photos-label" id="photosTitle" hidden><span class="photos-label__main"></span> <span class="photos-label__qc">(QC)</span></p>
          <p class="photos-caption"></p>
          <div class="photos-styles" hidden></div>
          <div class="photos-product">
            <img class="photos-product__img" alt="" decoding="async">
            <div class="photos-product__text">
              <p class="photos-product__name"></p>
              <p class="photos-product__meta"></p>
              <p class="photos-product__price"></p>
            </div>
            <button type="button" class="photos-fav"></button>
          </div>
          <p class="photos-jersey" hidden></p>
          <a class="btn btn--primary photos-buy" target="_blank" rel="noopener noreferrer"></a>
          <p class="photos-note"></p>
        </div>
      </div>`;
    sheet = modal.querySelector('.photos-sheet');
    track = modal.querySelector('.photos-track');

    modal.addEventListener('click', e => { if (e.target === modal) close(); });
    modal.querySelector('.photos-sheet__close').addEventListener('click', close);
    // Arrows follow the screen direction (reversed in Arabic)
    modal.querySelector('.photos-nav--prev').addEventListener('click', () => goTo(index + (isRTL() ? 1 : -1)));
    modal.querySelector('.photos-nav--next').addEventListener('click', () => goTo(index + (isRTL() ? -1 : 1)));
    modal.querySelector('.photos-fav').addEventListener('click', () => { if (window.Favs) Favs.toggle(itemId); });
    // Switching: the white pill slides to the button at once, the content fades out, changes,
    // and fades back in (instant when the visitor asks for less motion)
    let switching = false;
    modal.querySelectorAll('.photos-tab').forEach(tab => tab.addEventListener('click', () => {
      const set = tab.dataset.set;
      if (set === showing || switching) return;
      gaEvent('photos_tab', { item_name: item && item.n, tab: set });
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { showSet(set); return; }
      switching = true;
      markTabs(set);
      // The old photo stays until the new one is ready (no white frame while it downloads)
      const opened = item;
      preloadFirst(set).then(() => {
        if (item !== opened) { switching = false; return; }
        sheet.classList.add('is-switching');
        setTimeout(() => {
          switching = false;
          if (item !== opened) return;
          showSet(set);
          requestAnimationFrame(() => requestAnimationFrame(() => sheet.classList.remove('is-switching')));
        }, 80);
      });
    }));
    modal.querySelector('.photos-buy').addEventListener('click', () => {
      gaEvent('click_product', { item_name: item && item.n, item_id: itemId, click_source: 'real_photos' });
    });

    // The photo under the finger becomes the current one
    let ticking = false;
    track.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const i = Math.round(Math.abs(track.scrollLeft) / (track.clientWidth || 1));
        if (i !== index) setIndex(i);
      });
    }, { passive: true });

    enableDragToClose();
    blockTouchScroll(modal, ['.photos-track', '.photos-sheet', '.photos-info', '.photos-styles']);   // .photos-info scrolls alone on computers
    modal.querySelector('.photos-info').addEventListener('scroll', markBuyEdge, { passive: true });
    document.body.append(modal);
  }

  const RETRY_MS = [800, 2000, 4000];   // waits before each new try of a photo that didn't load

  // Tries an image again a little later when the server refuses it (see buildSlides)
  function loadWithRetry(img, url, onFail) {
    let tries = 0;
    img.addEventListener('error', () => {
      const source = styleSource(url);
      if (source) { url = source; img.src = url; return; }
      if (tries < RETRY_MS.length) {
        const wait = RETRY_MS[tries++];
        setTimeout(() => { img.src = url + (url.includes('?') ? '&' : '?') + 'retry=' + tries; }, wait);
      } else if (onFail) onFail();
    });
    img.src = url;
  }

  function buildSlides() {
    const placeholder = cardImage(item);   // already cached by the catalog
    track.replaceChildren(...photos.map((url, i) => {
      const slide = el('div', 'photos-slide is-loading');
      const bg = el('img', 'photos-slide__bg');
      bg.alt = '';
      bg.setAttribute('aria-hidden', 'true');
      bg.src = placeholder;
      const img = el('img', 'photos-slide__img');
      img.decoding = 'async';
      img.dataset.src = url;
      if (showing === 'styles') img.crossOrigin = 'anonymous';   // to find the item in it (fitStyle)
      img.addEventListener('load', () => {
        slide.classList.remove('is-loading');
        fitPhoto(slide, img);
        bg.src = img.src;   // for photos too different from the frame: blurred copy around them
      });
      let tries = 0;
      img.addEventListener('error', () => {
        const source = styleSource(url);
        if (source) { url = source; img.src = url; return; }
        // The photo server refuses bursts (HTTP 429, often after browsing the catalogue, same
        // server): try again a little later before giving up
        if (tries < RETRY_MS.length) {
          const wait = RETRY_MS[tries++];
          setTimeout(() => { img.src = url + (url.includes('?') ? '&' : '?') + 'retry=' + tries; }, wait);
          return;
        }
        slide.classList.remove('is-loading');
        slide.append(el('span', 'photos-slide__error', t("This photo couldn't be loaded.")));
      });
      slide.append(bg, img, el('span', 'photos-slide__spinner'));
      slide.dataset.i = i;
      return slide;
    }));
  }

  // Fill the frame (zoom) when the photo's shape is close to it, so there are no bands;
  // a very different shape keeps the whole photo (with the blurred copy around it)
  const MAX_ZOOM = 1.3;
  function fitPhoto(slide, img) {
    if (showing === 'styles') return fitStyle(slide, img);
    if (!img.naturalWidth || !slide.clientHeight) return;
    const photo = img.naturalWidth / img.naturalHeight;
    const frame = slide.clientWidth / slide.clientHeight;
    slide.classList.toggle('is-cover', Math.max(photo / frame, frame / photo) <= MAX_ZOOM);
  }

  // Style photos are 1200×1200 squares with the item in the middle: a wide item (shoes, shorts)
  // looked small in the wider frame. Find the item (non-transparent pixels, on a small copy) and
  // zoom so it fills the frame with a margin.
  const STYLE_MARGIN = 32, STYLE_MAX_ZOOM = 2.5;   // margin: room for the counter and arrows
  function itemBox(img) {
    if (img._box !== undefined) return img._box;
    img._box = null;
    try {
      const n = 64, c = document.createElement('canvas');
      c.width = c.height = n;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, n, n);
      const a = ctx.getImageData(0, 0, n, n).data;
      let x0 = n, y0 = n, x1 = -1, y1 = -1;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        if (a[(y * n + x) * 4 + 3] > 20) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      }
      if (x1 >= 0) img._box = { x0: x0 / n, y0: y0 / n, x1: (x1 + 1) / n, y1: (y1 + 1) / n };
    } catch (e) { /* no CORS: the photo stays whole */ }
    return img._box;
  }

  function fitStyle(slide, img) {
    img.style.transform = '';
    const W = slide.clientWidth, H = slide.clientHeight;
    const box = img.naturalWidth && W && H && itemBox(img);
    if (!box) return;
    // Size and place of the photo inside the frame (object-fit: contain)
    const r = img.naturalWidth / img.naturalHeight;
    const pw = Math.min(W, H * r), ph = pw / r;
    const bw = (box.x1 - box.x0) * pw, bh = (box.y1 - box.y0) * ph;
    const k = Math.min(STYLE_MAX_ZOOM, (W - 2 * STYLE_MARGIN) / bw, (H - 2 * STYLE_MARGIN) / bh);
    const cx = ((box.x0 + box.x1) / 2 - 0.5) * pw, cy = ((box.y0 + box.y1) / 2 - 0.5) * ph;
    img.style.transform = `translate(${-cx * k}px, ${-cy * k}px) scale(${k})`;
  }

  // Load the photo shown and, at the same time, the next two and the previous one, so a
  // swipe finds them ready (all on Bunny, which takes many requests at once)
  function ensureLoaded(i) {
    const imgAt = j => track.children[j] && track.children[j].querySelector('.photos-slide__img');
    const load = img => { if (img && !img.getAttribute('src')) img.src = img.dataset.src; };
    [i, i + 1, i - 1, i + 2].forEach(j => load(imgAt(j)));
  }

  function setIndex(i) {
    const n = photos.length;
    index = Math.max(0, Math.min(n - 1, i));
    ensureLoaded(index);
    const label = showing === 'styles' ? t('Style') : t('Real photos');
    [...track.children].forEach((s, j) => {
      s.querySelector('.photos-slide__img').alt = j === index ? label + ' ' + (j + 1) + '/' + n : '';
    });
    if (showing === 'styles' || QC_GRID) {   // the style (or real photo) shown big is outlined in the grid
      modal.querySelectorAll('.photos-style').forEach((b, j) => {
        b.classList.toggle('is-active', j === index);
        b.setAttribute('aria-pressed', j === index);
      });
    }
    modal.querySelector('.photos-counter').textContent = (index + 1) + ' / ' + n;
    const atStart = index === 0, atEnd = index === n - 1;
    modal.querySelector('.photos-nav--prev').hidden = n < 2 || (isRTL() ? atEnd : atStart);
    modal.querySelector('.photos-nav--next').hidden = n < 2 || (isRTL() ? atStart : atEnd);
  }

  function goTo(i, smooth = true) {
    const n = photos.length;
    i = Math.max(0, Math.min(n - 1, i));
    const left = i * track.clientWidth * (isRTL() ? -1 : 1);
    track.scrollTo({ left, behavior: smooth ? 'smooth' : 'auto' });
    setIndex(i);
  }

  function renderTexts() {
    if (!modal || !item) return;
    const q = s => modal.querySelector(s);
    q('.photos-sheet__close').setAttribute('aria-label', t('Close'));
    q('.photos-nav--prev').setAttribute('aria-label', t('Previous photo'));
    q('.photos-nav--next').setAttribute('aria-label', t('Next photo'));
    const onStyles = showing === 'styles';
    // The buttons always replace the title (same look for every item); only the sets it has
    q('.photos-tab[data-set="qc"]').hidden = !item.q.length;
    q('.photos-tab[data-set="styles"]').hidden = !styles.length;
    q('.photos-tab[data-set="qc"]').innerHTML = `${escapeText(t('Real photos'))} <span>${item.q.length}</span>`;
    q('.photos-tab[data-set="styles"]').innerHTML = `${escapeText(t('Styles'))} <span>${styles.length}</span>`;
    markTabs(showing);
    q('.photos-label__main').textContent = onStyles ? t('Available styles') : t('Real photos');
    q('.photos-label__qc').hidden = onStyles;
    // No agent name: some photos come from other agents' warehouses (Hipobuy watermark)
    q('.photos-caption').textContent = onStyles
      ? t('Every colour and design you can order')
      : t('Real photos of this item, taken at the warehouse');
    modal.querySelectorAll('.photos-style').forEach((b, i) => b.setAttribute('aria-label', t('Style') + ' ' + (i + 1)));
    const productImg = q('.photos-product__img');
    productImg.onerror = () => { productImg.onerror = null; productImg.src = SOURCE_TPL.replace('{id}', item.i); };   // not on Bunny yet
    productImg.src = cardImage(item);
    q('.photos-product__name').textContent = niceName(item.n);
    q('.photos-product__meta').textContent = [item.b, catLabel(item.c)].filter(Boolean).join(' · ');
    q('.photos-product__price').textContent = Prices.format(item.p);
    renderFav();
    const jersey = q('.photos-jersey');
    jersey.hidden = item.c.toLowerCase() !== 'jersey';
    jersey.innerHTML = t('Football items: <strong>{amount} minimum</strong> per order.')
      .replace('{amount}', `<bdi>${Prices.formatMinimum(Prices.FOOTBALL_MIN_EUR)}</bdi>`);
    const buy = q('.photos-buy');
    buy.textContent = t('Buy on Lovegobuy');
    buy.insertAdjacentHTML('beforeend', window.BUY_EXT_ICON ? EXT_SVG : ARROW_SVG);
    buy.href = buyLink(itemId);
    q('.photos-note').textContent = t('You pick your size and colour on Lovegobuy');
  }

  // ─── Styles: grid of all of them; a tap shows that one big in the photo strip ───
  function buildGrid(set = 'styles') {
    const list = set === 'styles' ? styles : item.q;
    const grid = modal.querySelector('.photos-styles');
    grid.classList.toggle('is-qc', set === 'qc');
    const thumbs = list.map((url, i) => {
      const btn = el('button', 'photos-style is-loading');
      btn.type = 'button';
      const img = el('img', 'photos-style__img');
      img.alt = '';
      img.decoding = 'async';
      btn.append(img);
      btn.addEventListener('click', () => {
        goTo(i, false);   // straight to it: sliding past the others would load them all
        // Phones: the big photo may have scrolled out of sight above the grid
        const top = modal.querySelector('.photos-gallery').getBoundingClientRect();
        if (top.bottom < sheet.getBoundingClientRect().top + top.height / 2) sheet.scrollTo({ top: 0, behavior: 'smooth' });
      });
      return btn;
    });
    grid.replaceChildren(...thumbs);
    // A few at a time, in order (the first ones are seen first): Bunny takes many requests at
    // once; a style not copied there yet falls back to theqcbook, which refuses bursts.
    // A thumbnail that still fails stays an empty grey square (a tap still shows the style).
    const AT_ONCE = 8;
    let next = 0;
    const loadThumb = () => {
      const i = next++;
      const btn = thumbs[i];
      if (!btn || !btn.isConnected) return;   // all started, or another item was opened since
      const img = btn.querySelector('img');
      const done = failed => {
        btn.classList.remove('is-loading');
        btn.classList.toggle('is-failed', failed);
        loadThumb();
      };
      img.addEventListener('load', () => done(false), { once: true });
      const u = list[i];
      const small = set === 'styles' ? !!styleSource(u) : /b-cdn\.net\//.test(u);   // Bunny serves a small copy
      loadWithRetry(img, u + (small ? (u.includes('?') ? '&' : '?') + 'width=300' : ''), () => done(true));
    };
    for (let k = 0; k < AT_ONCE; k++) loadThumb();
  }

  // Computers, Styles side: the Buy button stays pinned at the bottom with a white fade above it so the
  // grid scrolls away under it. Once the column is scrolled to its end (or everything fits), the fade
  // would lie on the item card right above the button: .at-end removes it (css/style.css)
  function markBuyEdge() {
    const info = modal && modal.querySelector('.photos-info');
    if (info) info.classList.toggle('at-end', info.scrollTop + info.clientHeight >= info.scrollHeight - 4);
  }

  // Items with styles: the window's height is the one it has without the styles grid (measured
  // again after a resize, e.g. rotation), so the grid scrolls inside instead of growing it
  function fitSize() {
    sheet.style.height = '';
    if (!(styles.length || (QC_GRID && item && item.q.length > 1)) || modal.hidden) return;
    const grid = modal.querySelector('.photos-styles');
    const shown = !grid.hidden;
    grid.hidden = true;
    const h = sheet.offsetHeight;
    grid.hidden = !shown;
    sheet.style.height = h + 'px';
    requestAnimationFrame(markBuyEdge);
  }

  // What the photo strip shows: 'qc' (real photos) or 'styles'
  function showSet(set) {
    showing = set;
    photos = set === 'styles' ? styles : item.q;
    sheet.classList.toggle('is-styles', set === 'styles');
    if (QC_GRID) {
      sheet.classList.toggle('has-qc-grid', set === 'qc' && gridSet('qc'));
      if (gridSet(set)) buildGrid(set);
      modal.querySelector('.photos-styles').hidden = !gridSet(set);
    } else modal.querySelector('.photos-styles').hidden = set !== 'styles';
    renderTexts();
    buildSlides();
    if (!modal.hidden) goTo(0, false);
    requestAnimationFrame(markBuyEdge);
  }

  // First photo of a set, downloaded ahead (same request as the photo strip's, so it's cached).
  // Resolves when ready, or after 600 ms at most.
  const preloaded = new Map();
  function preloadFirst(set) {
    const url = (set === 'styles' ? styles : item.q)[0];
    if (!url) return Promise.resolve();
    if (!preloaded.has(url)) {
      preloaded.set(url, new Promise(done => {
        const img = new Image();
        if (set === 'styles') img.crossOrigin = 'anonymous';
        img.onload = img.onerror = () => done();
        img.src = url;
      }));
    }
    return Promise.race([preloaded.get(url), new Promise(done => setTimeout(done, 600))]);
  }

  // Active button + where the sliding white pill sits (one button: full width)
  function markTabs(set) {
    const both = !!(item.q.length && styles.length);
    const box = modal.querySelector('.photos-tabs');
    box.classList.toggle('is-single', !both);
    box.classList.toggle('is-second', both && set === 'qc');
    box.querySelectorAll('.photos-tab').forEach(tab => {
      const on = tab.dataset.set === set;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', on);
    });
  }

  // Heart next to the product: same favorites as the cards (js/favorites.js)
  function renderFav() {
    const fav = modal.querySelector('.photos-fav');
    fav.hidden = !window.Favs;
    if (!window.Favs) return;
    const on = Favs.has(itemId);
    fav.innerHTML = Favs.HEART;
    fav.classList.toggle('is-on', on);
    fav.setAttribute('aria-pressed', on);
    fav.setAttribute('aria-label', t('Favorites'));
  }

  document.addEventListener('favchange', e => {
    if (item && e.detail.key === itemId) renderFav();
  });

  // Phones: keep the page behind still without locking its scroll (iPhone Safari shows solid
  // bars when the page can't scroll). Swipes outside the window, or on parts of it that can't
  // scroll in that direction, are cancelled.
  function blockTouchScroll(overlay, scrollers) {
    let y0 = 0, x0 = 0;
    overlay.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; }, { passive: true });
    overlay.addEventListener('touchmove', e => {
      if (e.defaultPrevented) return;
      const dy = e.touches[0].clientY - y0, dx = e.touches[0].clientX - x0;
      for (let n = e.target; n && n !== overlay; n = n.parentElement) {
        if (!scrollers.some(sel => n.matches(sel))) continue;
        if (Math.abs(dx) > Math.abs(dy) ? n.scrollWidth > n.clientWidth
            : (dy < 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 1 : n.scrollTop > 0)) return;
      }
      e.preventDefault();
    }, { passive: false });
    // Computers: the mouse wheel / trackpad over the window must not scroll the page behind.
    // (The page used to be locked with overflow: hidden, but Safari then drops the scrollbar
    // and the whole page grows by its width, which looked like a zoom.)
    overlay.addEventListener('wheel', e => {
      const dy = e.deltaY, dx = e.deltaX;
      for (let n = e.target; n && n !== overlay; n = n.parentElement) {
        if (!scrollers.some(sel => n.matches(sel))) continue;
        if (Math.abs(dx) > Math.abs(dy) ? n.scrollWidth > n.clientWidth
            : (dy > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 1 : n.scrollTop > 0)) return;
      }
      e.preventDefault();
    }, { passive: false });
  }

  // ─── Phones: drag the window down to close it ──
  function enableDragToClose() {
    let y0 = 0, x0 = 0, dy = 0, t0 = 0, mode = null;   // mode: null | 'drag' | 'ignore'
    sheet.addEventListener('touchstart', e => {
      if (!phone.matches) return;
      y0 = e.touches[0].clientY;
      x0 = e.touches[0].clientX;
      t0 = Date.now();
      dy = 0;
      mode = null;
    }, { passive: true });

    sheet.addEventListener('touchmove', e => {
      if (!phone.matches || mode === 'ignore') return;
      const mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
      if (mode === null) {
        if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
        // Only a downward pull, from the top of the window, closes it (sideways = photos)
        mode = (my > 0 && Math.abs(my) > Math.abs(mx) && sheet.scrollTop <= 0) ? 'drag' : 'ignore';
        if (mode === 'drag') sheet.classList.add('is-dragging');
      }
      if (mode !== 'drag') return;
      e.preventDefault();
      dy = Math.max(0, my);
      sheet.style.transform = 'translateY(' + dy + 'px)';
    }, { passive: false });

    sheet.addEventListener('touchend', () => {
      if (mode !== 'drag') { mode = null; return; }
      mode = null;
      sheet.classList.remove('is-dragging');
      const fast = dy > 40 && dy / Math.max(1, Date.now() - t0) > 0.5;
      if (dy > 120 || fast) close();
      else sheet.style.transform = '';
    });
  }

  // ─── Open / close ─────────────────────────────
  // style: open on that style (card thumbnails). tab: 'qc' opens on Real photos (the card's
  // Photos pill), otherwise styles first
  async function open(id, { fromHash = false, style = 0, tab = '' } = {}) {
    let data;
    try { data = await loadItem(String(id)); } catch (e) { data = null; }
    if (!data) { if (fromHash) clearHash(); return; }
    styles = (data.m || []).map(n => STYLE_TPL.replace('{id}', data.i).replace('{n}', n));
    if (!data.q.length && !styles.length) { if (fromHash) clearHash(); return; }
    if (!modal) build();
    item = data;
    itemId = String(id);
    if (window.Recent) Recent.add(itemId);
    lastFocus = document.activeElement;
    modal.querySelector('.photos-styles').replaceChildren();
    if (styles.length && !QC_GRID) buildGrid();
    sheet.style.height = '';
    showSet(data.q.length ? 'qc' : 'styles');
    sheet.style.transform = '';
    sheet.scrollTop = 0;
    modal.hidden = false;
    document.documentElement.classList.add('photos-open');
    // With styles, the window takes the size it has without their grid (the Real photos size:
    // what's around the item matters there, styles are just white), so every item's window
    // looks alike; the long grid scrolls inside. Then styles first: pick one, then check the
    // real photos.
    const onStyles = styles.length && !(tab === 'qc' && data.q.length);
    if (onStyles) showSet('styles');
    fitSize();
    // The other button's first photo, fetched once the one shown is there (no burst)
    if (styles.length && data.q.length) {
      const first = track.querySelector('.photos-slide__img');
      const later = () => { if (item === data) preloadFirst(onStyles ? 'qc' : 'styles'); };
      if (first) first.addEventListener('load', later, { once: true });
    }
    goTo(showing === 'styles' ? style : 0, false);
    requestAnimationFrame(() => requestAnimationFrame(() => modal.classList.add('is-open')));
    // Computers: focus the window (keyboard users land inside it). Not on phones: like the
    // chat, so iPhone Safari doesn't expand its address bar
    if (window.matchMedia('(hover: hover)').matches) sheet.focus({ preventScroll: true });
    // A history entry so the phone's Back button closes the window, but the address stays
    // the same: a changing URL makes iPhone Safari expand its address bar (and a band under it)
    if (!fromHash) {
      history.pushState({ realPhotos: itemId }, '');
      pushedHash = true;
    }
    gaEvent('open_real_photos', { item_name: item.n, photos: item.q.length, styles: styles.length });
  }

  function hide() {
    if (!modal || modal.hidden) return;
    sheet.classList.remove('is-switching');
    document.querySelectorAll('.product-card.is-held').forEach(c => c.classList.remove('is-held'));   // back to normal: zoomed only if the mouse is still on it
    modal.classList.remove('is-open');
    sheet.style.transform = '';
    document.documentElement.classList.remove('photos-open');
    setTimeout(() => {
      if (modal.classList.contains('is-open')) return;
      modal.hidden = true;
      track.replaceChildren();   // stop loading photos nobody looks at any more
      modal.querySelector('.photos-styles').replaceChildren();
    }, 300);
    item = null;
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }

  function clearHash() {
    history.replaceState(history.state, '', location.pathname + location.search);
  }

  // Closing goes back in history when we added the #p= entry, so Back and ✕ behave the same
  function close() {
    if (pushedHash) { pushedHash = false; history.back(); }
    else { hide(); if (HASH_RE.test(location.hash)) clearHash(); }
  }

  window.addEventListener('popstate', e => {
    const again = e.state && e.state.realPhotos;   // Forward after closing
    const m = location.hash.match(HASH_RE);
    if (again) { pushedHash = true; open(again, { fromHash: true }); }
    else if (m) open(m[1], { fromHash: true });
    else { pushedHash = false; hide(); }
  });

  document.addEventListener('keydown', e => {
    if (!modal || modal.hidden || !item) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') goTo(index + (isRTL() ? -1 : 1));
    if (e.key === 'ArrowLeft') goTo(index + (isRTL() ? 1 : -1));
  });

  // Keep the current photo in place if the window is resized (phone rotation)
  window.addEventListener('resize', () => {
    if (!item) return;
    fitSize();
    goTo(index, false);
    [...track.children].forEach(sl => fitPhoto(sl, sl.querySelector('.photos-slide__img')));
  });

  document.addEventListener('localechange', () => {
    if (!item) return;
    renderTexts();
    goTo(index, false);   // Arabic flips the photo strip
  });

  // Shared link (/#p=123)
  document.addEventListener('DOMContentLoaded', () => {
    const m = location.hash.match(HASH_RE);
    if (m) open(m[1], { fromHash: true });
  });

  window.RealPhotos = { open };
})();
