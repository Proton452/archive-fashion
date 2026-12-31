/* ─── Profile menu (top bar) ──────────────────────────────────────────────────
   One person icon instead of the "Sign up" button and the settings gear. Opens a small
   glass menu: Favorites, Recently viewed (the catalog tabs, kept in this browser),
   Sign up on Lovegobuy (invite code, 500€ coupons) and Language & currency (current
   values shown, each opens its list inside the menu). Lovio has no accounts: nothing to log in to.
   Looks like Cinejoy's settings menu: small glass list under the bar, fades in.
   Computers (≥ 1024 px): the icon sits inside the links pill after a thin divider, like
   Cinejoy's; phones / tablets: next to the burger. Every page; after js/i18n.js. */
(function () {
  const t = s => (window.t ? window.t(s) : s);
  const PAGE = /women/.test(location.pathname) ? 'women' : 'men';
  const isCatalog = () => !!document.getElementById('productsGrid');   // read late: this runs before the grid is parsed
  const DEFAULT_CODE = '500EUROSOFFERED';
  const SIGNUP = 'https://www.lovegobuy.com/login/signup/?invite_code=';
  // Computer layout (links pill at the top): wide screens, and computers (mouse) from 840 px: a narrow
  // window keeps the computer's links, not the phone's bottom bar (user). Same as css/style.css
  const DESK = '(min-width: 1024px), (min-width: 840px) and (hover: hover) and (pointer: fine)';

  const svg = (d, w) => '<svg viewBox="0 0 24 24" width="' + (w || 19) + '" height="' + (w || 19) + '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const ICON = {
    user:  svg('<circle cx="12" cy="8" r="4"/><path d="M4 20.5c1.6-3.8 4.6-5.5 8-5.5s6.4 1.7 8 5.5"/>', 21),
    heart: svg('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>'),
    clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    gift:  svg('<rect x="3.5" y="8" width="17" height="4.2" rx="1.2"/><path d="M5.3 12.2v6.5a1.8 1.8 0 0 0 1.8 1.8h9.8a1.8 1.8 0 0 0 1.8-1.8v-6.5M12 8v12.5"/><path d="M12 8C10.8 5 9.4 3.5 7.8 3.5a2.25 2.25 0 0 0 0 4.5h8.4a2.25 2.25 0 0 0 0-4.5C14.6 3.5 13.2 5 12 8Z"/>'),
    globe: svg('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5Z"/>'),
    coins: svg('<circle cx="9" cy="9" r="5.5"/><path d="M14.6 9.6A5.5 5.5 0 1 1 9.6 14.6"/>'),
    chev:  svg('<path d="m9 6 6 6-6 6"/>', 15),
    back:  svg('<path d="m15 6-6 6 6 6"/>', 17),
    cam:   svg('<rect x="3" y="7" width="13" height="11" rx="2.5"/><path d="m16 11 4.5-2.5v8L16 14"/>'),
    star:  svg('<path d="m12 3.8 2.5 5.1 5.6.8-4 3.9.9 5.6-5-2.6-5 2.6.9-5.6-4-3.9 5.6-.8Z"/>'),
    faq:   svg('<path d="M20 11.5a8 7.5 0 0 1-11.6 6.7L4 19.5l1.2-3.8A8 7.5 0 1 1 20 11.5Z"/><path d="M10 9.4a2.1 2.1 0 1 1 2.9 1.9c-.5.2-.9.7-.9 1.2v.3M12 15.2v.1"/>'),
    check: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  };
  const CURRENCY_NAMES = { EUR: 'Euro', USD: 'Dollar', GBP: 'Pound', PLN: 'Złoty', BRL: 'Real', CNY: 'Yuan' };   // as in js/i18n.js

  const count = key => { try { return (JSON.parse(localStorage.getItem(key + PAGE)) || []).length; } catch (e) { return 0; } };

  let btn, menu, sep, open = false;

  // cls: 'link' (Lovegobuy, red icon), 'more' (opens a list: chevron), else a plain row
  function row(icon, title, sub, value, cls) {
    const a = document.createElement(cls === 'link' ? 'a' : 'button');
    a.className = 'profile-menu__row';
    if (cls !== 'link') a.type = 'button';
    a.innerHTML = '<span class="profile-menu__icon' + (cls === 'link' ? ' profile-menu__icon--red' : '') + '">' + icon + '</span>' +
      '<span class="profile-menu__text"><span class="profile-menu__title"></span>' + (sub ? '<small></small>' : '') + '</span>' +
      (value != null && value !== '' ? '<span class="profile-menu__value"></span>' : '') + (cls === 'more' ? ICON.chev : '');
    a.querySelector('.profile-menu__title').textContent = title;
    if (sub) a.querySelector('small').textContent = sub;
    if (value) a.querySelector('.profile-menu__value').textContent = value;
    return a;
  }

  // Creator code of the visit (partner.js: /collab → /collab/<code>), so it isn't lost on the way
  function withCode(path) {
    let code = null; try { code = sessionStorage.getItem('partnerSlug'); } catch (e) {}
    return code ? path + '/' + code : path;
  }

  // Favorites / Recently viewed: on the catalog, show that tab and scroll to it; elsewhere, go there
  function showTab(cat) {
    close();
    if (!isCatalog()) {
      location.href = (withCode(PAGE === 'women' ? '/women' : '') || '/') + '?show=' + cat;   // keeps the creator code (/women/<code>)
      return;
    }
    const tab = document.querySelector('.cat-tab[data-cat="' + cat + '"]');
    if (!tab) return;
    tab.click();
    const bar = document.getElementById('shopBar');
    // the bar's place in the page (its spacer while it is position: fixed on phones, js/scroll-nav.js)
    const spot = bar && (bar.classList.contains('is-fixed') ? bar.nextElementSibling : bar);
    if (spot) window.scrollTo({ top: Math.max(0, spot.getBoundingClientRect().top + window.scrollY - 8), behavior: 'smooth' });
  }

  // Main list, or the list of languages / currencies in the same menu (like iOS / Cinejoy:
  // no second window). Language and currency are two separate rows.
  let view = 'main';
  const line = () => { const d = document.createElement('div'); d.className = 'profile-menu__sep'; return d; };

  // The menu is as wide as its longest line: keep that width in the language / currency lists
  const lockWidth = () => { menu.style.minWidth = menu.offsetWidth + 'px'; };

  function build() {
    menu.innerHTML = '';
    menu.dataset.view = view;
    if (view === 'lang' || view === 'cur') return buildChoice();
    const s = row(ICON.gift, t('Sign up on Lovegobuy'), t('500€ in shipping coupons').replace(/<[^>]+>/g, ''), null, 'link');
    s.href = SIGNUP + (window.PARTNER_CODE || DEFAULT_CODE);
    s.target = '_blank';
    s.rel = 'noopener noreferrer';
    s.addEventListener('click', () => {
      close();
      if (typeof gtag === 'function') gtag('event', 'click_signup', { click_source: 'profile_menu', transport_type: 'beacon' });
    });
    const fav = count('favs-'), rec = count('recent-');
    const f = row(ICON.heart, t('Favorites'), '', fav ? String(fav) : '');
    f.addEventListener('click', () => showTab('favorites'));
    const r = row(ICON.clock, t('Recently viewed'), '', rec ? String(rec) : '');
    r.addEventListener('click', () => showTab('recent'));
    menu.append(s, line(), f, r);
    if (window.I18N && window.Prices) {
      const l = (I18N.langs || []).find(x => x.code === I18N.lang);
      const g = row(ICON.globe, t('Language'), '', l ? l.name : I18N.lang.toUpperCase(), 'more');
      g.addEventListener('click', () => { lockWidth(); view = 'lang'; build(); });
      const cur = Prices.current();
      const c = row(ICON.coins, t('Currency'), '', Prices.CURRENCIES[cur].symbol + ' ' + cur, 'more');
      c.addEventListener('click', () => { lockWidth(); view = 'cur'; build(); });
      menu.append(line(), g, c);
    }
    // Collab, one line (user: before the FAQ, no second line), for the few creators who look for it
    // (user: only for those interested); the catalog's infinite scroll means almost nobody reaches
    // the "Apply to collab" button at the bottom
    const k = document.createElement('a');
    k.className = 'profile-menu__row';
    k.href = withCode('/collab');
    k.innerHTML = '<span class="profile-menu__icon">' + ICON.cam + '</span><span class="profile-menu__text"><span class="profile-menu__title"></span></span>' + ICON.chev;
    k.querySelector('.profile-menu__title').textContent = t('Collab');
    k.addEventListener('click', () => close());
    menu.append(line(), k);
    // Phones / tablets: the FAQ lives here (the bottom bar keeps How to order and Reviews; user). On
    // computers it's in the top bar already, except on a page that hides it there in narrow windows
    // (window.FAQ_IN_PROFILE, /mockup1): then it comes here while the bar's FAQ link is hidden
    // Reviews too: narrow computer windows (< 1000 px) hide it in the top bar for the logo, it was nowhere else
    // (user 2026-12-28: « on voit pas »); phones have it in the bottom bar
    const barRev = document.querySelector('.nav__link[href="/reviews"]');
    if (window.matchMedia(DESK).matches && barRev && !barRev.offsetParent) {
      const v = document.createElement('a');
      v.className = 'profile-menu__row';
      v.href = withCode('/reviews');
      v.innerHTML = '<span class="profile-menu__icon">' + ICON.star + '</span><span class="profile-menu__text"><span class="profile-menu__title"></span></span>' + ICON.chev;
      v.querySelector('.profile-menu__title').textContent = t('Reviews');
      v.addEventListener('click', () => close());
      menu.append(v);
    }
    const barFaq = window.FAQ_IN_PROFILE && document.querySelector('.nav__link[href="/faq"]');
    if (!window.matchMedia(DESK).matches || (barFaq && !barFaq.offsetParent)) {
      const q = document.createElement('a');
      q.className = 'profile-menu__row';
      q.href = withCode('/faq');
      q.innerHTML = '<span class="profile-menu__icon">' + ICON.faq + '</span><span class="profile-menu__text"><span class="profile-menu__title"></span></span>' + ICON.chev;
      q.querySelector('.profile-menu__title').textContent = t('FAQ');
      q.addEventListener('click', () => close());
      menu.append(q);
    }
  }

  function buildChoice() {
    const isLang = view === 'lang';
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'profile-menu__row profile-menu__back';
    back.innerHTML = ICON.back + '<span class="profile-menu__title"></span>';
    back.querySelector('.profile-menu__title').textContent = t(isLang ? 'Language' : 'Currency');
    back.addEventListener('click', () => { view = 'main'; build(); });
    menu.append(back, line());
    const items = isLang
      ? (I18N.langs || []).map(l => [l.code, l.name, '', l.code === I18N.lang])
      : Object.keys(Prices.CURRENCIES).map(c => [c, t(CURRENCY_NAMES[c] || c), Prices.CURRENCIES[c].symbol + ' ' + c, c === Prices.current()]);
    items.forEach(([code, name, value, on]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'profile-menu__row profile-menu__choice' + (on ? ' is-on' : '');
      b.innerHTML = '<span class="profile-menu__check">' + (on ? ICON.check : '') + '</span><span class="profile-menu__title"></span>' +
        (value ? '<span class="profile-menu__value"></span>' : '');
      b.querySelector('.profile-menu__title').textContent = name;
      if (value) b.querySelector('.profile-menu__value').textContent = value;
      if (isLang) {
        const l = I18N.langs.find(x => x.code === code);
        if (l && l.rtl) b.querySelector('.profile-menu__title').dir = 'rtl';
      }
      b.addEventListener('click', () => {
        close();
        if (on) return;
        if (isLang) I18N.setLanguage(code); else I18N.setCurrency(code);
      });
      menu.append(b);
    });
  }

  let hideTimer;
  function setOpen(v) {
    open = v;
    clearTimeout(hideTimer);
    if (v) { view = 'main'; menu.style.minWidth = ''; build(); placeMenu(); menu.hidden = false; menu.classList.remove('is-closing'); }
    else {   // fades out, then hidden
      menu.classList.add('is-closing');
      hideTimer = setTimeout(() => { menu.hidden = true; menu.classList.remove('is-closing'); }, 140);
    }
    btn.setAttribute('aria-expanded', String(v));
    document.documentElement.classList.toggle('profile-open', v);
    if (v && typeof gtag === 'function') gtag('event', 'open_profile_menu');
  }
  function close() { if (open) setOpen(false); }

  // Word under the profile icon in the bottom bar. Arabic: the short "my account" (the word for profile is
  // long and squeezed the Men | Women switch on small phones)
  const tabWord = () => (window.I18N && I18N.lang === 'ar' ? 'حسابي' : t('Profile'));

  function place() {
    const pill = document.querySelector('.nav__pill');
    const right = document.querySelector('.nav__right');
    if (window.matchMedia(DESK).matches && pill) {
      pill.append(sep, btn);
      btn.classList.add('profile-btn--in-pill');
      pill.classList.add('has-profile');   // its empty placeholder goes (css)
    } else if (document.querySelector('.tabbar__profile')) {
      if (pill) pill.classList.remove('has-profile');   // phones / tablets: in the bottom tab bar
      sep.remove();
      document.querySelector('.tabbar__profile').append(btn);
      const trig = btn.querySelector('.profile-btn__trigger');   // "Profile" under the icon in the bottom bar
      if (trig && !trig.querySelector('.tabbar__label')) trig.insertAdjacentHTML('beforeend', '<span class="tabbar__label"></span>');
      if (trig) trig.querySelector('.tabbar__label').textContent = tabWord();
      btn.classList.remove('profile-btn--in-pill');
    } else if (right) {
      if (pill) pill.classList.remove('has-profile');
      sep.remove();
      right.prepend(btn);
      btn.classList.remove('profile-btn--in-pill');
    }
    // Computers: the menu sits in the page itself, not in the links pill. Inside the pill (which
    // has its own blur) its blur couldn't reach the page: it could only be almost solid. Out here
    // it is the same see-through glass as the pill. Placed under the pill when it opens.
    if (btn.classList.contains('profile-btn--in-pill')) { document.body.append(menu); menu.classList.add('profile-menu--floating'); }
    else { btn.append(menu); menu.classList.remove('profile-menu--floating'); menu.style.top = menu.style.left = menu.style.right = ''; }
  }

  function placeMenu() {
    if (!menu.classList.contains('profile-menu--floating')) return;
    let r = document.querySelector('.nav__pill').getBoundingClientRect();
    // /mockup1: the pill has no box of its own (display: contents): under the icon, below the nav bar
    if (!r.width) { const i = btn.getBoundingClientRect(), n = document.querySelector('.nav').getBoundingClientRect(); r = { left: i.left, right: i.right, bottom: n.bottom - 2 }; }
    menu.style.top = Math.round(r.bottom + 8) + 'px';
    if (document.documentElement.dir === 'rtl') { menu.style.left = Math.round(r.left) + 'px'; menu.style.right = 'auto'; }
    else { menu.style.right = Math.round(innerWidth - r.right) + 'px'; menu.style.left = 'auto'; }
  }

  function start() {
    if (btn || !document.querySelector('.nav')) return;
    if (window.I18N && I18N.translateNow) I18N.translateNow(document.querySelector('.nav'));   // see js/i18n.js
    document.querySelector('.nav').addEventListener('dragstart', e => e.preventDefault());   // logo / links can't be dragged out (css: not selectable either)
    btn = document.createElement('div');
    btn.className = 'profile-btn';
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'profile-btn__trigger';
    trigger.innerHTML = ICON.user;
    trigger.setAttribute('aria-haspopup', 'menu');
    trigger.setAttribute('aria-label', t('Profile'));
    trigger.addEventListener('click', e => { e.stopPropagation(); setOpen(!open); });
    btn.append(trigger);
    btn.setAttribute('aria-expanded', 'false');
    menu = document.createElement('div');
    menu.className = 'profile-menu';
    menu.hidden = true;
    menu.addEventListener('click', e => e.stopPropagation());
    sep = document.createElement('span');
    sep.className = 'nav__pill-sep';
    sep.setAttribute('aria-hidden', 'true');
    place();
    window.matchMedia(DESK).addEventListener('change', () => { close(); place(); });
    window.addEventListener('resize', close, { passive: true });
    document.addEventListener('click', close);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    window.addEventListener('scroll', close, { passive: true });
    document.addEventListener('localechange', () => {
      const lab = btn.querySelector('.tabbar__label'); if (lab) lab.textContent = tabWord();
      trigger.setAttribute('aria-label', t('Profile'));
      if (open) build();
    });

    // Arrived from another page with ?show=favorites / ?show=recent: open that tab once the catalog is there
    const want = new URLSearchParams(location.search).get('show');
    if (want === 'favorites' || want === 'recent') {
      const go = () => {
        if (!isCatalog()) return;
        history.replaceState(null, '', location.pathname + location.hash);
        setTimeout(() => showTab(want), 600);
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
    }
  }

  // Loaded right after the top bar (before the first paint): the bar is there, so start now
  if (document.querySelector('.nav')) start();
  else document.addEventListener('DOMContentLoaded', start);
})();
