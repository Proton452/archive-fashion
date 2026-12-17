/* ─── Analytics switch: Google Analytics + Microsoft Clarity on production only ───
   Asks /api/env which Vercel environment this deployment is (answer kept for the
   visit in sessionStorage, so only the first page asks) and starts the trackers
   only on "production": previews (branch dev), test URLs and local copies send nothing.
   - GA4: the gtag.js tag stays in the <head> of Men / Women (Google Search Console
     verification looks for it), but without 'config' it loads and sends nothing. The other
     pages get the tag from here, on production only.
   - Clarity: its script is only added on production.
   The gtag() / clarity() stubs always exist, so the site's tracking calls never fail. */
(function () {
  const GA_ID = 'G-H85B12JS2Y';
  const CLARITY_ID = 'zl9ekd0ut9';
  const KEY = 'lgf-analytics';

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { dataLayer.push(arguments); };
  window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };

  // TEST links for the owner (2026-12-15, « le site est lent / lourd au défilement »): ?t=noclarity, ?t=noblur, ?t=nohalo,
  // ?t=all (the three), ?t=off to go back. Kept for the visit (sessionStorage), so every page of the visit is compared.
  // To remove once the cause is known.
  let test = '';
  try {
    const q = new URLSearchParams(location.search).get('t');
    if (q) sessionStorage.setItem('lgf-test', q === 'off' ? '' : q);
    test = sessionStorage.getItem('lgf-test') || '';
  } catch (e) {}
  const T = n => test === n || test === 'all';
  if (T('noblur')) document.documentElement.classList.add('t-noblur');
  if (T('nohalo')) document.documentElement.classList.add('t-nohalo');
  ['nofar', 'nofade', 'nothumbs'].forEach(n => { if (T(n)) document.documentElement.classList.add('t-' + n); });   // ?t=nofar / nofade / nothumbs (2nd round)

  function start() {
    // Owner in sort mode (js/tri.js): not counted
    try { if (localStorage.getItem('tri-key')) return; } catch (e) {}
    // Page prepared in advance on hover (speculation rules): count it only once really opened
    if (document.prerendering) { document.addEventListener('prerenderingchange', start, { once: true }); return; }
    // Men / Women carry the gtag.js tag in their <head>; the other pages (Reviews, How to order, FAQ,
    // Legal) get it here, so every page is measured, still on production only
    if (!document.querySelector('script[src*="googletagmanager.com/gtag/"]')) {
      const g = document.createElement('script');
      g.async = true;
      g.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
      document.head.appendChild(g);
      gtag('js', new Date());
    }
    gtag('config', GA_ID);
    if (T('noclarity')) return;
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.clarity.ms/tag/' + CLARITY_ID;
    document.head.appendChild(s);
  }

  let saved = null;
  try { saved = sessionStorage.getItem(KEY); } catch (e) {}
  if (saved === 'on') return start();
  if (saved === 'off') return;

  fetch('/api/env')
    .then(r => (r.ok ? r.json() : {}))
    .catch(() => ({}))
    .then(d => {
      const on = d && d.env === 'production';
      try { sessionStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {}
      if (on) start();
    });
})();
