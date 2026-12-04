/* ─── Click tracking (GA4 "click_button") ────────────────────────────────────
   Which buttons and links are used most: one event per click on a button or a
   link, with its English label (same name whatever the visitor's language) and
   the part of the page it is in. Product cards are not counted here: they have
   their own event (click_product in main.js / women.js, with the item).
   In GA4: Reports → Engagement → Events → click_button, with the custom
   dimensions button_name and button_zone. */
(function () {
  // First match wins: the more specific parts come first
  const ZONES = [
    ['.photos-modal', 'photos_window'],
    ['.tabbar', 'tabbar'],
    ['.profile-menu', 'profile_menu'],
    ['.chat-panel, .chat-bubble, [class*="chat-teaser"]', 'chat'],
    ['[class*="locale"]', 'language_picker'],
    ['.jersey-popup', 'jersey_popup'],
    ['.reviews-strip', 'reviews_strip'],
    ['.nav__mobile', 'menu_mobile'],
    ['.nav', 'menu'],
    ['.gender-switch', 'hero'],
    ['.hero, .page-hero', 'hero'],
    ['.cat-tabs-wrapper', 'tabs'],
    ['.toolbar', 'toolbar'],
    ['.collection', 'catalog'],
    ['.footer', 'footer'],
  ];

  function zoneOf(el) {
    for (const [sel, name] of ZONES) if (el.closest(sel)) return name;
    const section = el.closest('section[id], div[id]');
    return section ? section.id : 'page';
  }

  function labelOf(el) {
    let text = el.dataset.track || el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || '';
    text = text.replace(/\s+/g, ' ').trim();
    if (text && window.I18N && I18N.english) text = I18N.english(text);
    if (!text) text = el.id ? '#' + el.id : (el.getAttribute('class') || el.tagName).split(' ')[0];
    return text.slice(0, 80);
  }

  document.addEventListener('click', e => {
    const el = e.target.closest && e.target.closest('a, button, [role="button"], summary');
    if (!el || el.closest('.product-card') || typeof gtag !== 'function') return;
    const href = el.getAttribute('href') || '';
    gtag('event', 'click_button', {
      button_name: labelOf(el),
      button_zone: zoneOf(el),
      link_domain: /^https?:/.test(href) ? new URL(href, location.href).hostname.replace(/^www\./, '') : undefined,
      transport_type: 'beacon',
    });
  }, true);   // capture: counted even when a script stops the click afterwards
})();
