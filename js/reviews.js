/* ─── Customer reviews, one source for /reviews and /how-to-order ───────────────────
   Data: data/reviews.json. To add a review, paste it VERBATIM from Trustpilot into an empty slot
   (name, country, rating 1-5, text between "quotes" like the others) and remove its "todo": true.
   Never invent or rewrite a review. "strip": true also shows its text in the moving band of How to
   order (aim for 10 to 15): text reviews go first there, photo / video ones only fill it while
   there aren't enough text ones. Until they are filled, empty slots show as grey skeleton cards ("…").
   A new text needs a line in each i18n/<lang>.js to be translated, else it shows in English.

   /reviews (#reviewsWall): the photo and video cards, then the text reviews, then skeletons. A photo
   opens bigger in a lightbox; a video loads YouTube only when its play button is clicked.
   /how-to-order (#reviewsStrip): text-only cards (stars, excerpt, name, flag) moving slowly, two rows
   in opposite directions on computers, one row on phones, looping forever; paused on hover, focus or
   touch; still under "reduce motion". */
(function () {
  const wall = document.getElementById('reviewsWall');
  const strip = document.getElementById('reviewsStrip');
  const textsBox = document.getElementById('reviewsTexts');   // text reviews on /reviews (columns)
  const t = s => (window.t ? window.t(s) : s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PLAY = '<div class="review-card__play"><svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="rgba(0,0,0,0.45)"/><polygon points="19,14 38,24 19,34" fill="#fff"/></svg></div>';
  const SKELETON_WALL = 4;    // text skeletons on /reviews until real text reviews are pasted
  const STRIP_TOTAL = 12;     // cards in the How to order band (real ones first, skeletons after)

  const said = r => t(r.text).replace(/^« /, '«\u00a0').replace(/ »$/, '\u00a0»');   // never a lone « » » on the last line (as in home-end.js)
  const isReal = r => r && !r.todo && r.name && r.text;
  const stars = n => {
    n = Math.max(0, Math.min(5, n | 0));
    return '★'.repeat(n) + (n < 5 ? '<span class="review-card__star-empty">' + '★'.repeat(5 - n) + '</span>' : '');
  };
  // Round country flags drawn for the site (same on every device: Apple's emoji flags can't be copied, and
  // Windows has no emoji flags), next to the country name for a touch of colour (user)
  const F = (body) => '<svg class="cflag" viewBox="0 0 20 20" aria-hidden="true"><clipPath id="cf"><circle cx="10" cy="10" r="10"/></clipPath><g clip-path="url(#cf)">' + body + '</g><circle cx="10" cy="10" r="9.6" fill="none" stroke="rgba(0,0,0,.12)" stroke-width=".8"/></svg>';
  const V3 = (a, b, c) => F('<rect width="7" height="20" fill="' + a + '"/><rect x="6.67" width="6.67" height="20" fill="' + b + '"/><rect x="13.33" width="6.67" height="20" fill="' + c + '"/>');
  const H3 = (a, b, c) => F('<rect width="20" height="7" fill="' + a + '"/><rect y="6.67" width="20" height="6.67" fill="' + b + '"/><rect y="13.33" width="20" height="6.67" fill="' + c + '"/>');
  const FLAG_SVG = {
    France: V3('#002395', '#fff', '#ED2939'),
    Italy: V3('#009246', '#fff', '#CE2B37'),
    Belgium: V3('#000', '#FDDA24', '#EF3340'),
    Netherlands: H3('#AE1C28', '#fff', '#21468B'),
    Germany: H3('#000', '#DD0000', '#FFCE00'),
    Spain: F('<rect width="20" height="20" fill="#AA151B"/><rect y="5" width="20" height="10" fill="#F1BF00"/>'),
    Poland: F('<rect width="20" height="10" fill="#fff"/><rect y="10" width="20" height="10" fill="#DC143C"/>'),
    'United States': F('<rect width="20" height="20" fill="#fff"/>' + [0, 2, 4, 6, 8, 10, 12].map(i => '<rect y="' + (i * 20 / 13).toFixed(2) + '" width="20" height="' + (20 / 13).toFixed(2) + '" fill="#B22234"/>').join('') + '<rect width="10" height="10.77" fill="#3C3B6E"/><g fill="#fff"><circle cx="3" cy="3" r=".7"/><circle cx="6" cy="3" r=".7"/><circle cx="4.5" cy="5.4" r=".7"/><circle cx="3" cy="7.8" r=".7"/><circle cx="6" cy="7.8" r=".7"/></g>'),
    'United Kingdom': F('<rect width="20" height="20" fill="#012169"/><path d="M0 0L20 20M20 0L0 20" stroke="#fff" stroke-width="4"/><path d="M0 0L20 20M20 0L0 20" stroke="#C8102E" stroke-width="1.4"/><path d="M10 0v20M0 10h20" stroke="#fff" stroke-width="6"/><path d="M10 0v20M0 10h20" stroke="#C8102E" stroke-width="3.4"/>'),
    Japan: F('<rect width="20" height="20" fill="#fff"/><circle cx="10" cy="10" r="5" fill="#BC002D"/>'),
    'South Korea': F('<rect width="20" height="20" fill="#fff"/><g transform="rotate(33.7 10 10)"><circle cx="10" cy="10" r="4.2" fill="#0F64CD"/><path d="M5.8 10a4.2 4.2 0 0 1 8.4 0a2.1 2.1 0 0 0-4.2 0a2.1 2.1 0 0 1-4.2 0z" fill="#CD2E3A"/></g><g fill="#111"><g transform="translate(4.9 4.9) rotate(-45)"><rect x="-1.9" y="-1.50" width="3.8" height=".7"/><rect x="-1.9" y="-0.35" width="3.8" height=".7"/><rect x="-1.9" y="0.80" width="3.8" height=".7"/></g><g transform="translate(15.1 4.9) rotate(45)"><rect x="-1.9" y="-1.50" width="1.65" height=".7"/><rect x=".25" y="-1.50" width="1.65" height=".7"/><rect x="-1.9" y="-0.35" width="3.8" height=".7"/><rect x="-1.9" y="0.80" width="1.65" height=".7"/><rect x=".25" y="0.80" width="1.65" height=".7"/></g><g transform="translate(4.9 15.1) rotate(45)"><rect x="-1.9" y="-1.50" width="3.8" height=".7"/><rect x="-1.9" y="-0.35" width="1.65" height=".7"/><rect x=".25" y="-0.35" width="1.65" height=".7"/><rect x="-1.9" y="0.80" width="3.8" height=".7"/></g><g transform="translate(15.1 15.1) rotate(-45)"><rect x="-1.9" y="-1.50" width="1.65" height=".7"/><rect x=".25" y="-1.50" width="1.65" height=".7"/><rect x="-1.9" y="-0.35" width="1.65" height=".7"/><rect x=".25" y="-0.35" width="1.65" height=".7"/><rect x="-1.9" y="0.80" width="1.65" height=".7"/><rect x=".25" y="0.80" width="1.65" height=".7"/></g></g>'),
    Portugal: F('<rect width="20" height="20" fill="#DA291C"/><rect width="8" height="20" fill="#046A38"/><circle cx="8" cy="10" r="3.6" fill="#FFE900"/><path d="M5.9 7.8h4.2v2.5a2.1 2.1 0 0 1-4.2 0z" fill="#DA291C" stroke="#fff" stroke-width=".5"/><path d="M7.1 8.8h1.8v1.5a.9.9 0 0 1-1.8 0z" fill="#fff"/>'),
    // Saudi Arabia: the white inscription in Arabic script (real text, unreadable at this size but it
    // looks like the flag's calligraphy) above a sabre, on green
    'Saudi Arabia': F('<rect width="20" height="20" fill="#006C35"/><text x="10" y="10.4" fill="#fff" font-size="3.9" text-anchor="middle" font-family="Geeza Pro, Noto Naskh Arabic, Traditional Arabic, Arial, sans-serif" direction="rtl">لا إله إلا الله</text><path d="M5.2 13.4h8.6" stroke="#fff" stroke-width=".9" stroke-linecap="round"/><path d="M13.8 12.5v1.8" stroke="#fff" stroke-width=".8" stroke-linecap="round"/>'),
  };
  // Flag alone (everyone knows them, user); the country's name is kept for screen readers and on hover
  // Mac / iPhone / iPad: Apple's own flags, as emoji text drawn by the device (no Apple image copied). Everywhere else the
  // drawings above (user 2026-12-30). A new country needs its line here too, else its drawing shows on Apple as well
  const APPLE = /Mac|iPhone|iPad|iPod/.test((navigator.platform || '') + ' ' + navigator.userAgent);   // an iPad says « Mac »
  const ISO = { France: 'FR', Italy: 'IT', Belgium: 'BE', Netherlands: 'NL', Germany: 'DE', Spain: 'ES', Poland: 'PL', 'United States': 'US',
    'United Kingdom': 'GB', Japan: 'JP', 'South Korea': 'KR', Portugal: 'PT', 'Saudi Arabia': 'SA' };
  const drawn = c => APPLE && ISO[c]
    ? '<span class="cflag-emoji" aria-hidden="true">' + [...ISO[c]].map(l => String.fromCodePoint(0x1F1A5 + l.charCodeAt(0))).join('') + '</span>'
    : FLAG_SVG[c];
  const flagOf = c => FLAG_SVG[c] ? '<span class="cflag-wrap" role="img" aria-label="' + esc(t(c)) + '" title="' + esc(t(c)) + '">' + drawn(c) + '</span>' : (c ? esc(t(c)) : '');
  const country = r => (r.country ? ' ' + flagOf(r.country) : '');
  window.ReviewKit = { flagOf };   // used by the end of /mockup1 (js/home-end.js)
  if (!wall && !strip) return;
  // Name in bold + flag, like the How to order band. No "Verified buyer" / tick (the reviews come from
  // Trustpilot: Lovio can't claim each one bought through it), no initials avatar (added nothing), user
  const author = r => '<div class="review-card__author"><strong>' + esc(r.name) + '</strong>' + country(r) + '</div>';

  function wallCard(r) {
    let media = '';
    if (r.type === 'video' && r.media && r.media.ytid) {
      media = '<div class="review-card__photo review-card__photo--yt" data-ytid="' + esc(r.media.ytid) + '" style="background-image:url(\'' + esc(r.media.thumb) + '\')">' +
        '<iframe frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>' + PLAY + '</div>';
    } else if (r.type === 'photo' && r.media && r.media.src) {
      media = '<button type="button" class="review-card__photo review-card__photo--zoom" data-src="' + esc(r.media.src) + '" aria-label="' + esc(t('Enlarge photo')) + '">' +
        '<img src="' + esc(r.media.src) + '" alt="' + esc(r.media.alt || '') + '" loading="lazy"></button>';
    }
    return '<div class="review-card' + (media ? '' : ' review-card--text') + (r.not3 ? ' review-card--not3' : '') + '">' + media +
      '<div class="review-card__stars">' + stars(r.rating) + '</div>' +
      '<p class="review-card__text">' + esc(said(r)) + '</p>' + (media ? '' : '<button type="button" class="review-card__more" hidden>' + esc(t('Read more')) + '</button>') + author(r) + '</div>';
  }
  const wallSkeleton = () => '<div class="review-card review-card--text review-card--skeleton" aria-hidden="true">' +
    '<div class="review-card__stars">★★★★★</div><p class="review-card__text">…</p>' +
    '<div class="review-card__author"><strong>…</strong></div></div>';

  function stripCard(r) {
    if (!r) return '<figure class="rstrip__card rstrip__card--skeleton" aria-hidden="true"><div class="rstrip__stars">★★★★★</div><p class="rstrip__text">…</p><figcaption><strong>…</strong></figcaption></figure>';
    return '<figure class="rstrip__card"><div class="rstrip__stars">' + stars(r.rating) + '</div>' +
      '<p class="rstrip__text">' + esc(said(r)) + '</p><figcaption><strong>' + esc(r.name) + '</strong>' +
      (r.country ? '<span class="rstrip__country">' + flagOf(r.country) + '</span>' : '') + '</figcaption></figure>';   // no dot before the country: bold black name, grey country already tell them apart (user)
  }

  let data = [];
  function render() {
    if (wall) {
      const media = data.filter(r => isReal(r) && r.type !== 'text');
      const texts = data.filter(r => isReal(r) && r.type === 'text');
      const empty = Math.min(SKELETON_WALL, data.filter(r => !isReal(r) && r.type === 'text').length);
      const cell = html => html;   // plain grid now (cards in rows)
      const textHtml = texts.map(r => (textsBox ? cell(wallCard(r)) : wallCard(r))).join('') + Array.from({ length: texts.length ? 0 : empty }, () => (textsBox ? cell(wallSkeleton()) : wallSkeleton())).join('');
      wall.innerHTML = media.map(wallCard).join('') + (textsBox ? '' : textHtml);
      wallCount(media.length);
      document.querySelectorAll('.reviews__more').forEach(b => { b.hidden = !document.getElementById(b.dataset.more).classList.contains('is-short'); });
      if (textsBox) {
        textsBox.innerHTML = textHtml;
        requestAnimationFrame(fitTexts);
      }
      markPeek();
    }
    if (strip) {
      // Text reviews first (short, about ordering worries); photo / video reviews only fill the band
      // while there aren't enough text ones yet, their strength being the picture on /reviews
      const items = data.filter(r => isReal(r) && r.strip && r.type === 'text');
      data.filter(r => isReal(r) && r.strip && r.type !== 'text').forEach(r => { if (items.length < STRIP_TOTAL) items.push(r); });
      while (items.length < STRIP_TOTAL) items.push(null);   // skeletons until the band is filled
      const rows = [items.filter((_, i) => i % 2 === 0), items.filter((_, i) => i % 2 === 1)];
      // Each row loops forever without a gap: its cards are repeated until one copy is wider than the
      // widest screens (card 300 px + 12 px gap), then that copy is doubled and moved by half
      const minCards = Math.ceil(Math.max(window.innerWidth, 1920) * 1.2 / 312);
      strip.innerHTML = rows.map((row, i) => {
        let cards = row.slice();
        while (cards.length && cards.length < minCards) cards = cards.concat(row);
        const group = cards.map(stripCard).join('');
        return '<div class="rstrip__row rstrip__row--' + (i + 1) + '"><div class="rstrip__track">' +
          '<div class="rstrip__group">' + group + '</div><div class="rstrip__group" aria-hidden="true">' + group + '</div></div></div>';
      }).join('');
      startBand();
    }
  }

  // "Read more" only on the reviews cut at 5 lines; a click opens / closes the full text
  function fitTexts() {
    textsBox.querySelectorAll('.review-card:not(.is-expanded)').forEach(c => {
      const p = c.querySelector('.review-card__text'), btn = c.querySelector('.review-card__more');
      if (p && btn) btn.hidden = p.scrollHeight <= p.clientHeight + 2;
    });
  }

  // The cut row under « See more reviews » (css/style.css): its cards can't be clicked or focused while they peek
  function markPeek() {
    document.querySelectorAll('#reviewsWall > .review-card, #reviewsTexts > .review-card').forEach(c => { c.inert = getComputedStyle(c).pointerEvents === 'none'; });
  }
  window.addEventListener('resize', () => requestAnimationFrame(markPeek));

  // « See more reviews »: only part of the cards shows at first (.is-short, how many per screen size: end of css/style.css);
  // the button shows them all and goes away (user 2026-12-30)
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.reviews__more');
    if (!b) return;
    const list = document.getElementById(b.dataset.more);
    const first = [...list.children].find(c => c.inert || !c.offsetWidth);
    list.classList.remove('is-short');
    markPeek();
    b.hidden = true;
    if (textsBox) fitTexts();
    if (first) { first.tabIndex = -1; first.focus({ preventScroll: true }); }   // keyboard / screen reader go on from there
    if (typeof gtag === 'function') gtag('event', 'reviews_more', { list: b.dataset.more === 'reviewsWall' ? 'photos' : 'texts' });
  });
  // Which button of the page is used, middle or end (Google Analytics)
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('.reviews__cta a');
    if (a && typeof gtag === 'function') gtag('event', 'reviews_cta', { place: a.closest('.reviews__cta').dataset.place || '', target: /lovegobuy/.test(a.href) ? 'signup' : /how-to-order/.test(a.href) ? 'how_to_order' : 'catalogue' });
  });

  // Phones: the photo / video cards slide sideways; « 3 / 20 » under them (20 dots before, user 2026-12-30). Hidden on
  // computers (grid, css)
  let countBox = null, countN = 0;
  function wallCount(n) {
    countN = n;
    if (!countBox) {
      countBox = document.createElement('div');
      countBox.className = 'reviews__count';
      countBox.setAttribute('aria-hidden', 'true');   // the cards themselves can be scrolled / tabbed
      countBox.dir = 'ltr';
      wall.after(countBox);
      let tick = 0;
      wall.addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(() => { tick = 0; markCount(); }); }, { passive: true });
    }
    markCount();
  }
  function markCount() {
    const mid = wall.getBoundingClientRect().left + wall.clientWidth / 2;
    let best = 0, bestD = Infinity;
    [...wall.children].forEach((c, i) => { const r = c.getBoundingClientRect(); const d = Math.abs(r.left + r.width / 2 - mid); if (d < bestD) { bestD = d; best = i; } });
    const text = countN > 1 ? (best + 1) + ' / ' + countN : '';
    if (countBox.textContent !== text) countBox.textContent = text;
  }

  // ─── Band motion ───
  // Web Animations, run by the graphics card: the cards keep gliding even while the page scrolls or the
  // phone is busy (moved by script frame by frame, they stuttered on iPhones, user). Not a CSS animation:
  // Safari's drifted and snapped back when paused on hover (user). Hover / touch / keyboard focus eases
  // the speed down to a stop and back up (playback rate); rows pause off screen; nothing moves under
  // "reduce motion" (the CSS makes them scrollable instead)
  const SPEED = 35;                 // px per second: slow, readable
  const rowsState = [];
  let held = false, visible = true, rate = 1, raf = 0, last = 0;
  function startBand() {
    // During a page change (html.vt-on, set in the <head>) Safari ran the band too fast in the cross-fade picture,
    // then it jumped back ~5 px when the page showed (« les avis reculent puis avancent », user video 2026-12-28):
    // the band waits, still, until the change is over
    const de = document.documentElement;
    if (de.classList.contains('vt-on')) {
      const mo = new MutationObserver(() => { if (!de.classList.contains('vt-on')) { mo.disconnect(); startBand(); } });
      mo.observe(de, { attributes: true, attributeFilter: ['class'] });
      return;
    }
    rowsState.forEach(s => s.anim && s.anim.cancel());
    rowsState.length = 0;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) return;
    strip.querySelectorAll('.rstrip__row').forEach((row, i) => {
      const track = row.querySelector('.rstrip__track');
      rowsState.push({ row, track, group: track.querySelector('.rstrip__group'), dir: i % 2 ? 1 : -1, mult: i % 2 ? 1.1 : 1, anim: null, w: 0 });
    });
    measure();
  }
  // One copy of the cards is w wide (the track holds two): a loop moves the track by w, then starts over
  // seamlessly. Rebuilt only when that width changes (window resized, fonts loaded), keeping its place
  function measure() {
    rowsState.forEach(s => {
      const w = s.row.offsetWidth ? s.group.offsetWidth : 0;       // the 2nd row is hidden on phones
      if (!w) { if (s.anim) s.anim.cancel(); s.anim = null; s.w = 0; return; }
      if (s.anim && Math.abs(w - s.w) < 1) return;
      let prog = 0;
      if (s.anim) { const d = s.anim.effect.getTiming().duration; prog = ((s.anim.currentTime || 0) % d) / d; s.anim.cancel(); }
      s.w = w;
      const from = s.dir < 0 ? 0 : -w, to = s.dir < 0 ? -w : 0;   // row 1 goes left, row 2 right
      const dur = w / (SPEED * s.mult) * 1000;
      s.anim = s.track.animate([{ transform: 'translate3d(' + from + 'px,0,0)' }, { transform: 'translate3d(' + to + 'px,0,0)' }],
        { duration: dur, iterations: Infinity, easing: 'linear' });
      s.anim.currentTime = prog * dur;
      s.anim.playbackRate = rate;
      if (!visible) s.anim.pause();
    });
  }
  addEventListener('resize', () => { if (rowsState.length) measure(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (rowsState.length) measure(); });
  function setHeld(v) {
    held = v;
    if (!raf) { last = 0; raf = requestAnimationFrame(ease); }
  }
  function ease(now) {                                             // ~0.5 s to a stop / back up
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    const target = held ? 0 : 1;
    rate += (target - rate) * Math.min(1, dt * 6);
    if (Math.abs(target - rate) < 0.01) rate = target;
    rowsState.forEach(s => { if (s.anim) s.anim.playbackRate = rate; });
    raf = rate === target ? 0 : requestAnimationFrame(ease);
  }
  function setVisible(v) {
    visible = v;
    rowsState.forEach(s => { if (s.anim) v ? s.anim.play() : s.anim.pause(); });
  }
  if (strip) {
    // The band only stops for someone who wants to read it; every other braking looked like a stutter (user 2026-12-30)
    const hold = on => () => setHeld(on);
    let scrolledAt = 0, rest = 0;
    addEventListener('scroll', () => { scrolledAt = performance.now(); clearTimeout(rest); }, { passive: true });
    // Mouse: stops when the mouse itself moves over it, not when the page scrolls under a still mouse
    strip.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !held && performance.now() - scrolledAt > 150) setHeld(true); });
    strip.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') setHeld(false); });
    // Touch: stops once a finger has rested 0.2 s on it; a finger that swipes the page never slows it (it braked to half
    // speed, then sped up again, at every swipe)
    let tx0 = 0, ty0 = 0;
    const release = () => { clearTimeout(rest); if (held) setHeld(false); };
    strip.addEventListener('touchstart', e => {
      tx0 = e.touches[0].clientX; ty0 = e.touches[0].clientY;
      clearTimeout(rest);
      rest = setTimeout(() => setHeld(true), 200);
    }, { passive: true });
    strip.addEventListener('touchmove', e => { const t0 = e.touches[0]; if (Math.hypot(t0.clientX - tx0, t0.clientY - ty0) > 8) release(); }, { passive: true });
    strip.addEventListener('touchend', release, { passive: true });
    strip.addEventListener('touchcancel', release, { passive: true });
    strip.addEventListener('focusin', hold(true));
    strip.addEventListener('focusout', hold(false));
    // Moving again well before it's back on screen (300 px), so the start is never seen
    if ('IntersectionObserver' in window) new IntersectionObserver(es => setVisible(es[es.length - 1].isIntersecting), { rootMargin: '300px 0px' }).observe(strip);
  }

  fetch('/data/reviews.json')
    .then(r => r.json())
    .then(d => { data = (d && d.reviews) || []; render(); })
    .catch(() => {});
  document.addEventListener('localechange', render);

  document.addEventListener('click', e => {
    const btn = e.target.closest && e.target.closest('.review-card__more');
    if (!btn) return;
    const card = btn.closest('.review-card');
    const open = card.classList.toggle('is-expanded');
    btn.textContent = t(open ? 'Show less' : 'Read more');
  });

  // Videos: YouTube is loaded only when the play button is clicked (one plays at a time)
  document.addEventListener('click', e => {
    const wrapper = e.target.closest && e.target.closest('.review-card__photo--yt');
    if (!wrapper || wrapper.classList.contains('is-playing')) return;
    document.querySelectorAll('.review-card__photo--yt.is-playing').forEach(w => {
      w.querySelector('iframe').src = '';
      w.classList.remove('is-playing');
    });
    wrapper.querySelector('iframe').src = 'https://www.youtube.com/embed/' + encodeURIComponent(wrapper.dataset.ytid) +
      '?controls=0&rel=0&modestbranding=1&autoplay=1&playsinline=1&mute=1&disablekb=1';
    wrapper.classList.add('is-playing');
  });

  // Photos: a click opens it bigger; ✕, Escape or a click beside it closes (focus comes back)
  let box = null, lastFocus = null;
  function openPhoto(src, alt) {
    if (!box) {
      box = document.createElement('div');
      box.className = 'review-lightbox';
      box.hidden = true;
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.innerHTML = '<div class="review-lightbox__frame"><img class="review-lightbox__img" alt=""><button type="button" class="review-lightbox__close"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>';
      document.body.append(box);
      box.addEventListener('click', e => { if (!e.target.closest('.review-lightbox__img')) closePhoto(); });
      box.addEventListener('wheel', e => e.preventDefault(), { passive: false });
      box.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    }
    box.querySelector('.review-lightbox__close').setAttribute('aria-label', t('Close'));
    const img = box.querySelector('.review-lightbox__img');
    img.src = src;
    img.alt = alt || '';
    lastFocus = document.activeElement;
    box.hidden = false;
    requestAnimationFrame(() => box.classList.add('is-open'));
    box.querySelector('.review-lightbox__close').focus();
  }
  function closePhoto() {
    if (!box || box.hidden) return;
    box.classList.remove('is-open');
    setTimeout(() => { box.hidden = true; }, 200);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.review-card__photo--zoom');
    if (b) openPhoto(b.dataset.src, b.querySelector('img') && b.querySelector('img').alt);
  });
  document.addEventListener('keydown', e => {
    if (!box || box.hidden) return;
    if (e.key === 'Escape') closePhoto();
    if (e.key === 'Tab') { e.preventDefault(); box.querySelector('.review-lightbox__close').focus(); }   // only one control: focus stays on it
  });
})();
