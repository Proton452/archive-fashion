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
  if (!wall && !strip) return;

  const t = s => (window.t ? window.t(s) : s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PLAY = '<div class="review-card__play"><svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="rgba(0,0,0,0.45)"/><polygon points="19,14 38,24 19,34" fill="#fff"/></svg></div>';
  const SKELETON_WALL = 4;    // text skeletons on /reviews until real text reviews are pasted
  const STRIP_TOTAL = 12;     // cards in the How to order band (real ones first, skeletons after)

  const isReal = r => r && !r.todo && r.name && r.text;
  const stars = n => {
    n = Math.max(0, Math.min(5, n | 0));
    return '★'.repeat(n) + (n < 5 ? '<span class="review-card__star-empty">' + '★'.repeat(5 - n) + '</span>' : '');
  };
  const initials = name => name.replace(/\./g, '').split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase();
  // Country as a word in grey ("Verified buyer · France"), not a drawn flag (looked cheap) nor an emoji
  // flag (Windows shows "FR" in a box instead)
  const country = r => (r.country ? ' ' + esc(t(r.country)) : '');
  const author = r => '<div class="review-card__author"><div class="review-card__avatar">' + esc(initials(r.name)) + '</div>' +
    '<div><strong>' + esc(r.name) + '</strong><span><span class="review-card__check">✓</span> ' +
    esc(r.country ? t('Verified buyer ·') : t('Verified buyer')) + country(r) + '</span></div></div>';

  function wallCard(r) {
    let media = '';
    if (r.type === 'video' && r.media && r.media.ytid) {
      media = '<div class="review-card__photo review-card__photo--yt" data-ytid="' + esc(r.media.ytid) + '" style="background-image:url(\'' + esc(r.media.thumb) + '\')">' +
        '<iframe frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>' + PLAY + '</div>';
    } else if (r.type === 'photo' && r.media && r.media.src) {
      media = '<button type="button" class="review-card__photo review-card__photo--zoom" data-src="' + esc(r.media.src) + '" aria-label="' + esc(t('Enlarge photo')) + '">' +
        '<img src="' + esc(r.media.src) + '" alt="' + esc(r.media.alt || '') + '" loading="lazy"></button>';
    }
    return '<div class="review-card' + (media ? '' : ' review-card--text') + '">' + media +
      '<div class="review-card__stars">' + stars(r.rating) + '</div>' +
      '<p class="review-card__text">' + esc(t(r.text)) + '</p>' + author(r) + '</div>';
  }
  const wallSkeleton = () => '<div class="review-card review-card--text review-card--skeleton" aria-hidden="true">' +
    '<div class="review-card__stars">★★★★★</div><p class="review-card__text">…</p>' +
    '<div class="review-card__author"><div class="review-card__avatar"></div><div><strong>…</strong></div></div></div>';

  function stripCard(r) {
    if (!r) return '<figure class="rstrip__card rstrip__card--skeleton" aria-hidden="true"><div class="rstrip__stars">★★★★★</div><p class="rstrip__text">…</p><figcaption><strong>…</strong></figcaption></figure>';
    return '<figure class="rstrip__card"><div class="rstrip__stars">' + stars(r.rating) + '</div>' +
      '<p class="rstrip__text">' + esc(t(r.text)) + '</p><figcaption><strong>' + esc(r.name) + '</strong>' +
      (r.country ? '<span class="rstrip__country">' + esc(t(r.country)) + '</span>' : '') + '</figcaption></figure>';   // no dot before the country: bold black name, grey country already tell them apart (user)
  }

  let data = [];
  function render() {
    if (wall) {
      const media = data.filter(r => isReal(r) && r.type !== 'text');
      const texts = data.filter(r => isReal(r) && r.type === 'text');
      const empty = Math.min(SKELETON_WALL, data.filter(r => !isReal(r) && r.type === 'text').length);
      wall.innerHTML = media.map(wallCard).join('') + texts.map(wallCard).join('') + Array.from({ length: texts.length ? 0 : empty }, wallSkeleton).join('');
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
      strip.querySelectorAll('.rstrip__track').forEach((tr, i) => {   // same slow speed with 8 or 30 cards
        const n = tr.querySelector('.rstrip__group').children.length;
        tr.style.animationDuration = Math.round(n * (i ? 9.8 : 8.8)) + 's';   // about 35 px per second: slow, readable
      });
    }
  }

  fetch('/data/reviews.json')
    .then(r => r.json())
    .then(d => { data = (d && d.reviews) || []; render(); })
    .catch(() => {});
  document.addEventListener('localechange', render);

  // Videos: YouTube is loaded only when the play button is clicked (one plays at a time)
  document.addEventListener('click', e => {
    const wrapper = e.target.closest && e.target.closest('.review-card__photo--yt');
    if (!wrapper || wrapper.classList.contains('is-playing')) return;
    document.querySelectorAll('.review-card__photo--yt.is-playing').forEach(w => {
      w.querySelector('iframe').src = '';
      w.classList.remove('is-playing');
    });
    wrapper.querySelector('iframe').src = 'https://www.youtube.com/embed/' + encodeURIComponent(wrapper.dataset.ytid) +
      '?controls=0&rel=0&modestbranding=1&autoplay=1&playsinline=1&mute=1';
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
      box.innerHTML = '<button type="button" class="review-lightbox__close"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><img class="review-lightbox__img" alt="">';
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
