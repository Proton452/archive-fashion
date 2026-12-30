/* ─── Bottom tab bar (phones and tablets < 1024 px; computer windows under 840 px) ───
   Replaces the burger menu: a floating glass bar under the thumb with the Men | Women
   switch (the two most important buttons), then How to order and Reviews as direct icons,
   and the profile icon (js/profile.js moves itself here; its menu holds the FAQ on phones).
   Hides while scrolling down and comes back on the slightest scroll up, with the top bar
   (.nav-hidden, js/scroll-nav.js). Every page; built before i18n translates the page. */
(function () {
  const t = s => (window.t ? window.t(s) : s);
  const path = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/') || '/';
  // Any other address (/football, /best-sellers…) is the Men catalog (vercel.json serves index.html)
  const OTHER = ['women', 'reviews', 'faq', 'how-to-order', 'legal', 'collab', 'go', '404'];
  const first = path.split('/')[1];
  const page = OTHER.includes(first) ? first : 'men';
  const svg = d => '<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const ICON = {
    star: svg('<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9Z"/>'),
    help: svg('<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4M12 16.6v.2"/>'),
    steps: svg('<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>'),   // Lucide list-checks: How to order (steps; works with or without the video)
    chat: svg('<path d="M8 6.5c2.6-.8 5.4-.8 8 0 1.8 2.6 2.7 5.6 2.5 9-1.4 1.1-3 1.9-4.6 2.3l-.9-1.6M8 6.5c-1.8 2.6-2.7 5.6-2.5 9 1.4 1.1 3 1.9 4.6 2.3l.9-1.6M8.5 15c2.3.9 4.7.9 7 0"/>'),
    chev: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
  };

  const bar = document.createElement('nav');
  bar.className = 'tabbar';
  bar.setAttribute('aria-label', 'Lovio');
  const onCatalog = page === 'men' || page === 'women';

  // Men | Women: iOS segmented control; the white thumb sits on the current catalog
  const seg = document.createElement('div');
  seg.className = 'tabbar__seg' + (page === 'women' ? ' is-second' : '') + (onCatalog ? '' : ' is-none');
  seg.innerHTML = '<span class="tabbar__thumb" aria-hidden="true"></span>';
  [['/', 'Men', 'men'], ['/women', 'Women', 'women']].forEach(([href, label, key]) => {
    const a = document.createElement('a');
    a.href = href;
    a.className = 'tabbar__opt' + (page === key ? ' is-active' : '');
    a.textContent = t(label);
    if (page === key) a.setAttribute('aria-current', 'page');
    // Touching the button already loads the page in the background (it opens 300 ms later)
    a.addEventListener('pointerdown', () => {
      if (page === key || a.dataset.pre) return;
      a.dataset.pre = '1';
      const l = document.createElement('link');
      l.rel = 'prefetch';
      l.href = a.getAttribute('href');
      document.head.appendChild(l);
    }, { passive: true });
    a.addEventListener('click', e => {
      if (page === key) { e.preventDefault(); if (window.goTop) goTop(); else window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      // the next catalog page skips its full hero entrance (same flag as the hero switch)
      if (onCatalog) { try { sessionStorage.setItem('gender-switch', '1'); } catch (err) {} }
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      // Like lovegofinds' switch: the thumb finishes sliding, then the next page opens with it in place
      e.preventDefault();
      if (seg.classList.contains('is-none')) {
        // From Guide / Reviews / FAQ (no thumb shown): the thumb was hidden on Men, so it slid across
        // while fading in and the Guide icon stayed red (user: "pas fluide"). Now it is put on the
        // tapped side at once, then grows in, and the page icon goes grey at the same moment
        seg.classList.add('is-appearing');
        seg.classList.toggle('is-second', key === 'women');
        void seg.offsetWidth;
        seg.classList.remove('is-none');
        bar.querySelectorAll('.tabbar__icon.is-active').forEach(i => i.classList.remove('is-active'));
      } else {
        seg.classList.toggle('is-second', key === 'women');
      }
      seg.querySelectorAll('.tabbar__opt').forEach(o => o.classList.toggle('is-active', o === a));
      const wait = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : window.oldView ? 110 : 220;   // the pill's slide (0.24 s, css) nearly done (was 0.3 s: felt slow, user 2026-12-28)
      if (onCatalog && window.oldView) oldView.leave();   // js/old-view.js
      setTimeout(() => { location.href = a.getAttribute('href'); }, wait);   // read now: partner.js may have added the creator code (/women/<code>)
    });
    seg.append(a);
  });

  // Men / Women: the white pill also follows the finger, like the old switch at the top of the page (user, 2026-12-29).
  // Past half way, or with a quick flick, the other catalog opens; otherwise the pill slides back. A tap stays a tap,
  // up / down still scrolls the page (touch-action: pan-y, css)
  if (onCatalog) {
    const thumb = seg.querySelector('.tabbar__thumb');
    const opts = [...seg.querySelectorAll('.tabbar__opt')];
    const cur = page === 'women' ? 1 : 0;
    const span = () => opts[1].offsetLeft - opts[0].offsetLeft;   // negative in Arabic (Men on the right)
    const mark = i => opts.forEach((o, k) => o.classList.toggle('is-active', k === i));
    // Soft pill (« trop droit », user): a bit smaller while held, longer half way, and pressed flat against an end
    // (its outer edge stays inside the grey track)
    const shape = () => {
      const at = Math.min(1, Math.max(0, p)), over = p - at;
      const flat = 0.16 * (1 - Math.exp(-Math.abs(over) / 0.28));
      const mid = Math.sin(Math.PI * at);
      thumb.style.translate = (at + Math.sign(over) * flat / 2) * span() + 'px 0';
      thumb.style.scale = (0.97 + 0.13 * mid - flat) + ' ' + (0.96 - 0.05 * mid + flat * 0.35);
      opts.forEach((o, k) => { o.style.translate = over && k === at ? Math.sign(over) * flat / 2 * span() + 'px 0' : ''; });   // the word stays centred in the pill
    };
    let pid = null, x0 = 0, y0 = 0, trail = [], p = cur, drag = false, block = false, leaving = false;
    const drop = () => { pid = null; drag = false; seg.classList.remove('is-dragging'); thumb.style.translate = thumb.style.scale = ''; opts.forEach(o => { o.style.translate = ''; }); };
    seg.addEventListener('pointerdown', e => {
      if (pid !== null || leaving || (e.pointerType === 'mouse' && e.button)) return;
      pid = e.pointerId; x0 = e.clientX; y0 = e.clientY; trail = [[e.timeStamp, e.clientX]]; p = cur; drag = block = false;
    });
    seg.addEventListener('pointermove', e => {
      if (e.pointerId !== pid) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      if (!drag) {
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) return;
        drag = block = true;
        try { seg.setPointerCapture(pid); } catch (err) {}
        seg.classList.add('is-dragging');
        const other = opts[1 - cur];   // load the other page now (same as a touch on its button)
        if (!other.dataset.pre) {
          other.dataset.pre = '1';
          const l = document.createElement('link');
          l.rel = 'prefetch'; l.href = other.getAttribute('href');
          document.head.appendChild(l);
        }
      }
      p = cur + dx / span();
      trail.push([e.timeStamp, e.clientX]);
      while (trail.length > 2 && e.timeStamp - trail[0][0] > 100) trail.shift();   // the last 0.1 s: the finger's speed
      shape();
      mark(p > 0.5 ? 1 : 0);
    });
    seg.addEventListener('pointerup', e => {
      if (e.pointerId !== pid) return;
      if (!drag) { pid = null; return; }
      const moved = (p - cur) * (cur ? -1 : 1);   // share of the way to the other side
      const speed = (e.clientX - trail[0][1]) / Math.max(1, e.timeStamp - trail[0][0]) / span() * (cur ? -1 : 1) * Math.abs(span());   // px per ms towards the other side
      const to = speed > 0.45 && moved > 0.3 ? 1 - cur : moved > 0.5 && speed > -0.3 ? 1 - cur : cur;   // a flick back cancels; a flick needs a third of the way (15 % changed page too easily, user)
      drop();
      seg.classList.add('is-landing');   // small bounce (css)
      setTimeout(() => seg.classList.remove('is-landing'), 420);
      seg.classList.toggle('is-second', to === 1);
      mark(to);
      if (to === cur) return;
      leaving = true;
      if (typeof gaEvent === 'function') gaEvent('click_gender_switch', { to: to ? 'women' : 'men', from: 'swipe' });
      try { sessionStorage.setItem('gender-switch', '1'); } catch (err) {}
      if (window.oldView) oldView.leave();
      setTimeout(() => { location.href = opts[to].getAttribute('href'); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : window.oldView ? 220 : 300);   // the bounce is seen before the page changes
    });
    seg.addEventListener('pointercancel', e => {
      if (e.pointerId !== pid) return;
      if (drag) mark(cur);
      drop();
    });
    // a click right after a slide isn't a tap
    seg.addEventListener('click', e => { if (block) { block = false; e.preventDefault(); e.stopPropagation(); } }, true);
    // back button (page restored from memory): the pill shows this page again
    window.addEventListener('pageshow', e => {
      if (!e.persisted) return;
      leaving = false; drop();
      seg.classList.toggle('is-second', cur === 1); mark(cur);
    });
  }

  const icon = (cls, label, html) => {
    const el = document.createElement(cls === 'link' ? 'a' : 'button');
    el.className = 'tabbar__icon';
    if (cls !== 'link') el.type = 'button';
    el.innerHTML = html;
    el.setAttribute('aria-label', t(label));
    el.dataset.track = label;
    return el;
  };
  // How to order and Reviews as direct icons (user, 2026-12-04): one tap opens the page. Was a "?" menu
  // with How to order, FAQ and Discord; the FAQ is now in the profile menu, Discord is gone from the bar
  // Each icon has a small word under it, like an iPhone tab bar (user): "Guide", "Reviews" (and
  // "Profile" under the profile button, js/profile.js)
  const link = (href, label, ic, word, pages) => {
    const a = icon('link', label, ic);
    a.href = href;
    a.insertAdjacentHTML('beforeend', '<span class="tabbar__label"></span>');
    a.querySelector('.tabbar__label').textContent = t(word);
    a.dataset.word = word;
    if (pages.includes(page)) a.classList.add('is-active');
    return a;
  };
  const howto = link('/how-to-order', 'How to order', ICON.steps, 'Guide', ['how-to-order']);
  const reviews = link('/reviews', 'Reviews', ICON.star, 'Reviews', ['reviews']);

  // The profile button (js/profile.js) moves into this slot on phones / tablets
  const slot = document.createElement('div');
  slot.className = 'tabbar__profile';

  bar.append(seg, howto, reviews, slot);   // the FAQ is in the profile menu on phones (js/profile.js)
  bar.addEventListener('dragstart', e => e.preventDefault());   // its links can't be dragged out
  document.body.append(bar);
  document.documentElement.classList.add('has-tabbar');

  document.addEventListener('localechange', () => {
    seg.querySelectorAll('.tabbar__opt').forEach((a, i) => { a.textContent = t(i ? 'Women' : 'Men'); });
    howto.setAttribute('aria-label', t('How to order'));
    reviews.setAttribute('aria-label', t('Reviews'));
    [howto, reviews].forEach(a => { a.querySelector('.tabbar__label').textContent = t(a.dataset.word); });
  });
})();
