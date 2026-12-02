/* ─── Profile menu (top bar) ──────────────────────────────────────────────────
   One person icon instead of the "Sign up" button and the settings gear. Opens a small
   glass menu: Favorites, Recently viewed (the catalog tabs, kept in this browser),
   Sign up on Lovegobuy (invite code, 500€ coupons) and Language & currency (current
   values shown, opens the existing window). Lovio has no accounts: nothing to log in to.
   Computers (≥ 1024 px): the icon sits inside the links pill after a thin divider, like
   Cinejoy's; phones / tablets: next to the burger. Every page; after js/i18n.js. */
(function () {
  const t = s => (window.t ? window.t(s) : s);
  const PAGE = /women/.test(location.pathname) ? 'women' : 'men';
  const isCatalog = () => !!document.getElementById('productsGrid');   // read late: this runs before the grid is parsed
  const DEFAULT_CODE = '500EUROSOFFERED';
  const SIGNUP = 'https://www.lovegobuy.com/login/signup/?invite_code=';

  const svg = (d, w) => '<svg viewBox="0 0 24 24" width="' + (w || 19) + '" height="' + (w || 19) + '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const ICON = {
    user:  svg('<circle cx="12" cy="8" r="4"/><path d="M4 20.5c1.6-3.8 4.6-5.5 8-5.5s6.4 1.7 8 5.5"/>', 21),
    heart: svg('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>'),
    clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    gift:  svg('<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8c-2-3.5-6-3.5-6-1s4 1 6 1Zm0 0c2-3.5 6-3.5 6-1s-4 1-6 1Z"/>'),
    globe: svg('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5Z"/>'),
    chev:  svg('<path d="m9 6 6 6-6 6"/>', 15),
  };

  const count = key => { try { return (JSON.parse(localStorage.getItem(key + PAGE)) || []).length; } catch (e) { return 0; } };

  let btn, menu, sep, open = false;

  function row(icon, title, sub, value, cls) {
    const a = document.createElement(cls === 'link' ? 'a' : 'button');
    a.className = 'profile-menu__row';
    if (cls !== 'link') a.type = 'button';
    a.innerHTML = '<span class="profile-menu__icon' + (cls === 'link' ? ' profile-menu__icon--red' : '') + '">' + icon + '</span>' +
      '<span class="profile-menu__text"><span class="profile-menu__title"></span>' + (sub ? '<small></small>' : '') + '</span>' +
      (value != null ? '<span class="profile-menu__value"></span>' : '') + ICON.chev;
    a.querySelector('.profile-menu__title').textContent = title;
    if (sub) a.querySelector('small').textContent = sub;
    if (value != null) a.querySelector('.profile-menu__value').textContent = value;
    return a;
  }

  // Favorites / Recently viewed: on the catalog, show that tab and scroll to it; elsewhere, go there
  function showTab(cat) {
    close();
    if (!isCatalog()) { location.href = (PAGE === 'women' ? '/women' : '/') + '?show=' + cat; return; }
    const tab = document.querySelector('.cat-tab[data-cat="' + cat + '"]');
    if (!tab) return;
    tab.click();
    const bar = document.getElementById('shopBar');
    if (bar) window.scrollTo({ top: Math.max(0, bar.offsetTop - 8), behavior: 'smooth' });
  }

  function build() {
    menu.innerHTML = '';
    const fav = count('favs-'), rec = count('recent-');
    const f = row(ICON.heart, t('Favorites'), '', fav ? String(fav) : '');
    f.addEventListener('click', () => showTab('favorites'));
    const r = row(ICON.clock, t('Recently viewed'), '', rec ? String(rec) : '');
    r.addEventListener('click', () => showTab('recent'));
    const s = row(ICON.gift, t('Sign up on Lovegobuy'), t('Get 500€ in shipping coupons'), null, 'link');
    s.href = SIGNUP + (window.PARTNER_CODE || DEFAULT_CODE);
    s.target = '_blank';
    s.rel = 'noopener noreferrer';
    s.addEventListener('click', () => {
      close();
      if (typeof gtag === 'function') gtag('event', 'click_signup', { source: 'profile_menu', transport_type: 'beacon' });
    });
    let langValue = '';
    if (window.I18N && window.Prices) {
      const l = (I18N.langs || []).find(x => x.code === I18N.lang);
      langValue = (l ? l.name : I18N.lang.toUpperCase()) + ' · ' + Prices.CURRENCIES[Prices.current()].symbol;
    }
    const g = row(ICON.globe, t('Language and currency'), '', langValue);
    g.addEventListener('click', () => { close(); if (window.I18N && I18N.openPicker) I18N.openPicker(); });
    const line = () => { const d = document.createElement('div'); d.className = 'profile-menu__sep'; return d; };
    menu.append(f, r, line(), s, line(), g);
  }

  function setOpen(v) {
    open = v;
    if (v) build();
    menu.hidden = !v;
    btn.setAttribute('aria-expanded', String(v));
    document.documentElement.classList.toggle('profile-open', v);
    if (v && typeof gtag === 'function') gtag('event', 'open_profile_menu');
  }
  function close() { if (open) setOpen(false); }

  function place() {
    const pill = document.querySelector('.nav__pill');
    const right = document.querySelector('.nav__right');
    if (window.matchMedia('(min-width: 1024px)').matches && pill) {
      pill.append(sep, btn);
      btn.classList.add('profile-btn--in-pill');
      pill.classList.add('has-profile');   // its empty placeholder goes (css)
    } else if (document.querySelector('.tabbar__profile')) {
      if (pill) pill.classList.remove('has-profile');   // phones / tablets: in the bottom tab bar
      sep.remove();
      document.querySelector('.tabbar__profile').append(btn);
      btn.classList.remove('profile-btn--in-pill');
    } else if (right) {
      if (pill) pill.classList.remove('has-profile');
      sep.remove();
      right.prepend(btn);
      btn.classList.remove('profile-btn--in-pill');
    }
    btn.append(menu);
  }

  function start() {
    if (btn || !document.querySelector('.nav')) return;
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
    window.matchMedia('(min-width: 1024px)').addEventListener('change', place);
    document.addEventListener('click', close);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    window.addEventListener('scroll', close, { passive: true });
    document.addEventListener('localechange', () => {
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
