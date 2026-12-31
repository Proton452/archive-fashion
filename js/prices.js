/* ==============================================
   Prices — shared by the site and /api/chat.
   Catalog prices are in Chinese yuan; Lovegobuy converts them at its own
   rate (margin included). Shown in the visitor's currency, rounded DOWN
   to whole units (12.98 € → 12 €).
============================================== */

(function (root) {
  // Value of 1 CNY on Lovegobuy, read from its product pages on 2026-12-29 (4 items per currency)
  // (595 ¥ = 91.21 €, 442 ¥ = 72.35 $, 850 ¥ = 108.88 £, 442 ¥ = 300.73 zł, 323 ¥ = 300.13 R$). Update when Lovegobuy's rates move.
  // CNY is the catalog's own currency: no conversion.
  const RATES = { EUR: 0.1533, USD: 0.1637, GBP: 0.128098, PLN: 0.6804, BRL: 0.9292, CNY: 1 };
  const CURRENCIES = {
    EUR: { symbol: '€', name: 'Euro' },
    USD: { symbol: '$', name: 'US Dollar' },
    GBP: { symbol: '£', name: 'British Pound' },
    PLN: { symbol: 'zł', name: 'Polish Złoty' },
    BRL: { symbol: 'R$', name: 'Brazilian Real' },
    CNY: { symbol: '¥', name: 'Chinese Yuan' },
  };
  const DEFAULT = 'EUR';
  const FOOTBALL_MIN_EUR = 15;   // minimum spend per order on football items
  const STORE_KEY = 'currency';

  // First visit: guess the currency from the device's time zone (more reliable than the
  // browser language for the country). Not saved: the visitor's own choice always wins.
  let detected = null;   // computed once per page: Intl is slow and format() runs for every product
  function detect() {
    if (detected) return detected;
    return (detected = guessFromTimeZone());
  }

  function guessFromTimeZone() {
    let tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    if (tz === 'Europe/Warsaw') return 'PLN';
    if (/^Europe\/(London|Belfast|Guernsey|Isle_of_Man|Jersey)$/.test(tz)) return 'GBP';
    if (/^Asia\/(Shanghai|Chongqing|Chungking|Harbin|Urumqi)$/.test(tz) || tz === 'PRC') return 'CNY';
    if (/^America\/(Sao_Paulo|Araguaina|Bahia|Belem|Boa_Vista|Campo_Grande|Cuiaba|Eirunepe|Fortaleza|Maceio|Manaus|Noronha|Porto_Velho|Recife|Rio_Branco|Porto_Acre|Santarem)$|^Brazil\//.test(tz)) return 'BRL';
    // Euro (or CFP franc, tied to it) outside Europe: French overseas, Cyprus
    if (/^America\/(Martinique|Guadeloupe|Cayenne|St_Barthelemy|Marigot|Miquelon)$/.test(tz)) return 'EUR';
    if (/^Pacific\/(Noumea|Tahiti|Marquesas|Gambier|Wallis)$/.test(tz)) return 'EUR';
    if (/^Asia\/(Nicosia|Famagusta|Istanbul)$/.test(tz)) return 'EUR';
    // Americas, Asia, Middle East, Oceania: dollar (user 2026-12-29). Europe and Africa: euro (DEFAULT)
    if (/^(America|US|Canada|Asia|Australia|Pacific)\//.test(tz) || tz === 'Indian/Maldives') return 'USD';
    return DEFAULT;
  }

  let chosen;   // the visitor's saved choice, read once
  function current() {
    if (chosen === undefined) {
      chosen = null;
      try {
        const c = localStorage.getItem(STORE_KEY);
        if (RATES[c]) chosen = c;
      } catch (e) {}
    }
    return chosen || (typeof window !== 'undefined' ? detect() : DEFAULT);
  }

  function set(code) {
    chosen = code;
    try { localStorage.setItem(STORE_KEY, code); } catch (e) {}
  }

  // Whole units in `cur`; the epsilon keeps 4 € → CNY → 4 € from landing on 3.9999
  function fromCny(cny, cur) {
    return Math.floor(cny * RATES[cur || current()] + 1e-6);
  }

  function toCny(amount, cur) {
    return amount / RATES[cur || current()];
  }

  function format(cny, cur) {
    if (cny == null || isNaN(cny)) return '';
    cur = cur || current();
    return withSymbol(fromCny(cny, cur), cur);
  }

  function withSymbol(n, cur) {
    if (cur === 'EUR') return `${n}€`;
    if (cur === 'PLN') return `${n} zł`;
    if (cur === 'BRL') return `R$ ${n}`;
    return `${CURRENCIES[cur].symbol}${n}`;
  }

  // A minimum spend set in euros, in `cur`. Rounded UP, unlike prices, so it's
  // never shown below the real minimum (15 € → $18, £13)
  function formatMinimum(eur, cur) {
    cur = cur || current();
    return withSymbol(Math.ceil(eur / RATES.EUR * RATES[cur] - 1e-6), cur);
  }

  // An approximate amount in a text ("around 10€/kg"): nearest unit, never cut before its symbol
  function formatAbout(cny, cur) {
    cur = cur || current();
    return withSymbol(Math.round(cny * RATES[cur]), cur).replace(' ', '\u00a0');
  }

  // Price text from the Google Sheet ("4€", "4,50 €", "$5", "¥30") → CNY
  function parseToCny(str) {
    if (!str) return null;
    const s = String(str);
    const cur = /r\$|brl/i.test(s) ? 'BRL' : /\$|usd/i.test(s) ? 'USD' : /£|gbp/i.test(s) ? 'GBP' : /zł|pln/i.test(s) ? 'PLN' : /¥|cny|rmb|yuan/i.test(s) ? 'CNY' : 'EUR';
    const val = parseFloat(s.replace(',', '.').replace(/[^\d.]/g, ''));
    if (isNaN(val)) return null;
    return val / RATES[cur];
  }

  const api = { RATES, CURRENCIES, DEFAULT, FOOTBALL_MIN_EUR, current, detect, set, fromCny, toCny, format, formatMinimum, formatAbout, parseToCny };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Prices = api;
})(typeof window !== 'undefined' ? window : globalThis);
