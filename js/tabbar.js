/* ─── Bottom tab bar (phones and tablets, < 1024 px) ─────────────────────────
   Replaces the burger menu: a floating glass bar under the thumb with the Men | Women
   switch (the two most important buttons), then Reviews, Help (How to order, FAQ,
   Discord in a small menu) and the profile icon (js/profile.js moves itself here).
   Hides while scrolling down and comes back on the slightest scroll up, with the top bar
   (.nav-hidden, js/scroll-nav.js). Every page; built before i18n translates the page. */
(function () {
  const t = s => (window.t ? window.t(s) : s);
  const path = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/') || '/';
  const page = path === '/' ? 'men' : path.split('/')[1];
  const svg = d => '<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const ICON = {
    star: svg('<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9Z"/>'),
    help: svg('<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4M12 16.6v.2"/>'),
    box:  svg('<path d="M4 8 12 4l8 4v8l-8 4-8-4Z"/><path d="m4 8 8 4 8-4M12 12v8"/>'),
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
    a.addEventListener('click', e => {
      if (page === key) { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      // the next catalog page skips its full hero entrance (same flag as the hero switch)
      if (onCatalog) { try { sessionStorage.setItem('gender-switch', '1'); } catch (err) {} }
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      // Like lovegofinds' switch: the thumb finishes sliding, then the next page opens with it in place
      e.preventDefault();
      seg.classList.toggle('is-second', key === 'women');
      seg.classList.remove('is-none');
      seg.querySelectorAll('.tabbar__opt').forEach(o => o.classList.toggle('is-active', o === a));
      const wait = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300;
      setTimeout(() => { location.href = href; }, wait);
    });
    seg.append(a);
  });

  const icon = (cls, label, html) => {
    const el = document.createElement(cls === 'link' ? 'a' : 'button');
    el.className = 'tabbar__icon';
    if (cls !== 'link') el.type = 'button';
    el.innerHTML = html;
    el.setAttribute('aria-label', t(label));
    el.dataset.track = label;
    return el;
  };
  const reviews = icon('link', 'Reviews', ICON.star);
  reviews.href = '/reviews';
  if (page === 'reviews') reviews.classList.add('is-active');

  // Help: small menu with How to order, FAQ, Discord (same look as the profile menu)
  const helpWrap = document.createElement('div');
  helpWrap.className = 'tabbar__help';
  const help = icon('button', 'Help', ICON.help);
  help.setAttribute('aria-haspopup', 'menu');
  if (page === 'faq' || page === 'how-to-order') help.classList.add('is-active');
  const menu = document.createElement('div');
  menu.className = 'profile-menu tabbar__menu';
  menu.hidden = true;
  const row = (href, title, ic, ext) => {
    const a = document.createElement('a');
    a.className = 'profile-menu__row';
    a.href = href;
    if (ext) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    a.innerHTML = '<span class="profile-menu__icon">' + ic + '</span><span class="profile-menu__text"><span class="profile-menu__title"></span></span>' + ICON.chev;
    a.querySelector('.profile-menu__title').textContent = t(title);
    return a;
  };
  menu.append(row('/how-to-order', 'How to order', ICON.box), row('/faq', 'FAQ', ICON.help),
              row('https://discord.gg/rkfmXMBkYd', 'Discord', ICON.chat, true));
  menu.addEventListener('click', e => e.stopPropagation());
  help.addEventListener('click', e => {
    e.stopPropagation();
    menu.hidden = !menu.hidden;
    help.setAttribute('aria-expanded', String(!menu.hidden));
    document.documentElement.classList.toggle('help-open', !menu.hidden);
  });
  const closeHelp = () => { if (!menu.hidden) { menu.hidden = true; help.setAttribute('aria-expanded', 'false'); document.documentElement.classList.remove('help-open'); } };
  document.addEventListener('click', closeHelp);
  window.addEventListener('scroll', closeHelp, { passive: true });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeHelp(); });
  helpWrap.append(help, menu);

  // The profile button (js/profile.js) moves into this slot on phones / tablets
  const slot = document.createElement('div');
  slot.className = 'tabbar__profile';

  bar.append(seg, reviews, helpWrap, slot);
  bar.addEventListener('dragstart', e => e.preventDefault());   // its links can't be dragged out
  document.body.append(bar);
  document.documentElement.classList.add('has-tabbar');

  document.addEventListener('localechange', () => {
    seg.querySelectorAll('.tabbar__opt').forEach((a, i) => { a.textContent = t(i ? 'Women' : 'Men'); });
    reviews.setAttribute('aria-label', t('Reviews'));
    help.setAttribute('aria-label', t('Help'));
    menu.querySelectorAll('.profile-menu__title').forEach((el, i) => { el.textContent = t(['How to order', 'FAQ', 'Discord'][i]); });
  });
})();
