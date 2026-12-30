/* ==============================================
   LOVEGOBUY FINDS — Women Script
   Data: /data/women.json (built from the partner CSV by scripts/build_catalog.py)
============================================== */

const CATALOG_URL = '/data/women.json';

const CATEGORY_MAP = {
  dresses:     ['dresses', 'skirts'],
  summer:      ['shorts', 'denim shorts', 'skirts', 'slides & sandals', 'hats & caps', 'sunglasses'],
  tops:        ['t-shirts', 'shirts', 'hoodies & sweats', 'long sleeves', 'polo', 'sweater', 'tracksuits & sets'],
  winter:      ['coats & puffers', 'jackets'],
  pants:       ['pants', 'jeans', 'sweatpants', 'shorts', 'denim shorts', 'skirts'],
  sport:       ['running'],   // partner's "Running" is mostly sportswear (Alo, Under Armour…)
  shoes:       ['sneakers', 'boots', 'slides & sandals', 'dress shoes'],
  bags:        ['backpacks', 'crossbody & shoulder', 'handbags', 'duffels', 'cosmetic bags'],
  accessories: ['belts', 'wallets', 'socks', 'scarves', 'ties', 'hats & caps', 'sunglasses', 'jewelry', 'bracelets', 'necklaces', 'rings', 'earrings', 'watches', 'accessories', 'underwear'],
};

let allProducts        = [];
let currentCategoryTab = 'all';
let selectedFilters    = new Set();
let searchQuery        = '';
let sortOrder          = null;
const MIN_CATEGORY_COUNT = 3;   // smallest category listed in "All"
const PAGE_SIZE        = 30;

// Loading placeholders: as many as the first batch, so the page (and its scrollbar)
// doesn't jump when the products arrive
(function () {
  const skel = document.querySelector('#loading .skeleton-card');
  if (!skel) return;
  const box = skel.parentNode;
  while (box.children.length < PAGE_SIZE) box.append(skel.cloneNode(true));
})();
let visibleProducts    = [];
let displayedCount     = 0;

const nav          = document.getElementById('nav');
const grid         = document.getElementById('productsGrid');
const loading      = document.getElementById('loading');
const emptyState   = document.getElementById('emptyState');
const countEl      = document.getElementById('collectionCount') || { textContent: '' };
const searchInput  = document.getElementById('searchInput');
const filterDropdown = document.getElementById('filterDropdown');
const sortBtn      = document.getElementById('sortBtn');
const backToTop    = document.getElementById('backToTop');

// ─── Global touch-scroll detection (mobile tap vs scroll) ───
let _docTouchY = 0;
let _docScrolled = false;
document.addEventListener('touchstart', e => {
  _docTouchY = e.touches[0].clientY;
  _docScrolled = false;
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (Math.abs(e.touches[0].clientY - _docTouchY) > 8) _docScrolled = true;
}, { passive: true });

window.addEventListener('scroll', () => {
  nav.classList.toggle('is-scrolled', window.scrollY > 20);
  if (backToTop) backToTop.classList.toggle('is-visible', window.scrollY > 600);
}, { passive: true });
nav.classList.toggle('is-scrolled', window.scrollY > 20);   // page opened or reloaded mid-scroll: glass bar right away

document.querySelectorAll('.nav__link').forEach(link => {
  link.addEventListener('click', function () {
    this.classList.remove('is-pressed');
    void this.offsetWidth;
    this.classList.add('is-pressed');
    this.addEventListener('animationend', function () {
      this.classList.remove('is-pressed');
    }, { once: true });
  });
});

if (backToTop) {
  backToTop.addEventListener('click', () => (window.goTop ? goTop() : window.scrollTo({ top: 0, behavior: 'smooth' })));   // js/scroll-nav.js
}

const burger    = document.getElementById('navBurger');
const mobileNav = document.getElementById('navMobile');

if (burger && mobileNav) {
  function closeMobileMenu() {
    burger.classList.remove('is-open');
    mobileNav.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
  }

  burger.addEventListener('click', e => {
    e.stopPropagation();
    const isOpen = !mobileNav.classList.contains('is-open');
    burger.classList.toggle('is-open', isOpen);
    mobileNav.classList.toggle('is-open', isOpen);
    burger.setAttribute('aria-expanded', String(isOpen));
  });

  mobileNav.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', closeMobileMenu);
  });

  document.addEventListener('click', e => {
    if (mobileNav.classList.contains('is-open') &&
        !e.target.closest('#navMobile') &&
        !e.target.closest('#navBurger')) {
      closeMobileMenu();
    }
  });
}

document.querySelectorAll('.cat-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    const chosen = tab.dataset.cat;
    if (chosen === currentCategoryTab) return;

    currentCategoryTab = chosen;
    document.querySelectorAll('.cat-tab').forEach(t => t.classList.remove('is-active'));
    tab.classList.add('is-active');

    selectedFilters.clear();
    searchQuery = '';
    searchInput.value = '';
    sortOrder = null;
    sortBtn.classList.remove('is-asc', 'is-desc');
    sortBtn.querySelector('.toolbar__sort-chevron').textContent = '↕︎';
    gaEvent('click_category', { category: chosen });
    generateFilterDropdown();
    applyFilters();
  });
});

let searchTrackTimer  = null;
let lastTrackedSearch = '';

searchInput.addEventListener('input', e => {
  searchQuery = e.target.value.toLowerCase().trim();
  applyFilters(true);

  // Track what people search for once they stop typing (GA4 "search" event)
  clearTimeout(searchTrackTimer);
  searchTrackTimer = setTimeout(() => {
    if (searchQuery.length < 2 || searchQuery === lastTrackedSearch) return;
    lastTrackedSearch = searchQuery;
    gaEvent('search', { search_term: searchQuery });
    if (!visibleProducts.length) gaEvent('search_no_results', { search_term: searchQuery });
  }, 1200);
});

// Phones show the Price button as "€ ↕" (currency symbol + arrows, no word: Category keeps its word,
// it matters more, user): the symbol follows the chosen currency
function setSortSymbol() {
  if (window.Prices) sortBtn.dataset.cur = Prices.CURRENCIES[Prices.current()].symbol;
}
setSortSymbol();
document.addEventListener('localechange', setSortSymbol);

sortBtn.addEventListener('click', () => {
  const chevron = sortBtn.querySelector('.toolbar__sort-chevron');
  if (sortOrder === null) {
    sortOrder = 'asc';
    sortBtn.classList.add('is-asc');
    sortBtn.classList.remove('is-desc');
    chevron.textContent = '↓︎';
  } else if (sortOrder === 'asc') {
    sortOrder = 'desc';
    sortBtn.classList.remove('is-asc');
    sortBtn.classList.add('is-desc');
    chevron.textContent = '↓︎';
  } else {
    sortOrder = null;
    sortBtn.classList.remove('is-asc', 'is-desc');
    chevron.textContent = '↕︎';
  }
  applyFilters();
});

// Scroll speed: on a fast scroll the cards show at once (a fade still running on screen looked like
// an empty gap); on a normal scroll they fade in below the screen, before being reached
let scrollFast = false, lastScrollY = window.scrollY, lastScrollT = performance.now();
window.addEventListener('scroll', () => {
  const now = performance.now(), dt = now - lastScrollT;
  if (dt > 0) scrollFast = Math.abs(window.scrollY - lastScrollY) / dt > 2.5;   // px per ms (2500 px/s)
  lastScrollY = window.scrollY; lastScrollT = now;
}, { passive: true });

const fadeObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => { if (entry.isIntersecting) revealRow(entry.target); });
}, { threshold: 0, rootMargin: '0px 0px 320px 0px' });   // a row starts fading in 320 px BEFORE it reaches the screen (was: once 8 % of it was on screen = cards seen arriving late, user 2026-12-15); on a fast scroll it shows at once (scrollFast)

// The whole row comes in together, always the same way: left to right, 60 ms apart (1, 2, 3…).
// Each card used to decide alone (when it crossed the edge, how fast the page moved, which batch
// it came in), so a row came in 1-2-3, or 1 then 2-3, or nothing then all at once
function revealRow(card) {
  const grid = card.parentNode;
  if (!grid) return;
  const top = card.offsetTop;
  // the cards of the same row are its neighbours: walk left and right while on the same line (was: every card of the
  // grid with a layout read each, several ms per row after a long scroll = a hitch, user 2026-12-15)
  const same = el => el && el.offsetTop === top;
  let a = card; while (same(a.previousElementSibling)) a = a.previousElementSibling;
  const row = [];
  for (let el = a; same(el); el = el.nextElementSibling) if (el.classList.contains('fade-in') && !el.classList.contains('is-visible')) row.push(el);
  const instant = scrollFast;
  row.sort((a, b) => a.offsetLeft - b.offsetLeft);
  const rtl = document.documentElement.dir === 'rtl';
  row.forEach((el, i) => {
    const step = rtl ? row.length - 1 - i : i;
    fadeObserver.unobserve(el);
    if (instant) {
      el.style.transition = 'none';
      requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = ''; el.style.transitionDelay = ''; }));
    } else {
      el.style.transitionDelay = `${step * 35}ms`;   // was 60 ms per column
    }
    el.classList.add('is-visible');
  });
}

// Scroll stopped: a row only just peeking in at the bottom (under the fade's 8 % / -32 px line) fades in
// too, otherwise a strip stayed empty at the bottom of the screen although its cards were there (user)
let peekTimer;
window.addEventListener('scroll', () => { clearTimeout(peekTimer); peekTimer = setTimeout(revealPeeking, 150); }, { passive: true });
function revealPeeking() {
  const H = window.innerHeight;
  for (const el of grid.querySelectorAll('.fade-in:not(.is-visible)')) {
    const r = el.getBoundingClientRect();
    if (r.top >= H) break;            // cards are in reading order: the rest is lower down
    if (r.bottom > 0) revealRow(el);
  }
}

const preloadObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const img = entry.target.querySelector('.product-card__image > img');
      if (img) {
        img.removeAttribute('loading');
        // Decoded now, off screen: the first time photos came on screen Safari decoded them all
        // during the scroll (a hitch on the first big scroll from the top)
        if (img.decode) img.decode().catch(() => {});
      }
      preloadObserver.unobserve(entry.target);
    }
  });
}, { rootMargin: '2500px 0px', threshold: 0 });   // photos start loading well ahead

// Far cards: not drawn (same as js/main.js: cards more than ~2.5 screens away get .is-far)
// A hidden card keeps the exact height it had (--far-h, its row's height, read just before hiding it). With the browser's
// remembered size (contain-intrinsic-size: auto) it often fell back to 300 px instead of ~353: the row shrank, the next card
// crossed the 2 500 px line and showed / hid in turn, in a loop, and every card on screen jumped ~55 px up and down
// (user, 2026-12-15: « des articles qui bougent tout seuls vers le haut »). Reads first, then writes (one layout only)
const farObserver = 'contentVisibility' in document.documentElement.style ? new IntersectionObserver(entries => {
  const h = entries.map(e => e.isIntersecting || e.target._kids ? 0 : e.target.offsetHeight);
  entries.forEach((e, i) => {
    if (h[i]) e.target.style.setProperty('--far-h', h[i] + 'px');
    if (e.isIntersecting) unparkCard(e.target); else if (h[i]) parkCard(e.target);
    e.target.classList.toggle('is-far', !e.isIntersecting);
  });
}, { rootMargin: '2500px 0px' }) : null;

// A far card is also emptied: its insides (photo, name, price, buttons…) are kept aside and put back as it comes
// within 2 500 px. Deep in the catalogue the page held ~80,000 elements and every frame of the scroll got slower
// (user, 2026-12-17: « quand on scroll en bas ça bug, le site est lent »); now only the cards near the screen have
// insides. On the way back, what may have changed meanwhile (price / name after a language or currency switch,
// favourite heart, sort-mode buttons) is set again
function parkCard(card) {
  if (card._kids || !card.firstChild || card.contains(document.activeElement)) return;
  const kids = document.createDocumentFragment();
  while (card.firstChild) kids.appendChild(card.firstChild);
  card._kids = kids;
  if (window.ItemViews && ItemViews.park) ItemViews.park(card);
}
function unparkCard(card) {
  const kids = card._kids;
  if (!kids) return;
  card._kids = null;
  card.appendChild(kids);
  if (window.ItemViews && ItemViews.unpark) ItemViews.unpark(card);
  const p = card._product;
  if (!p) return;
  const priceEl = card.querySelector('.product-card__price');
  if (priceEl && p.price && priceEl.textContent !== p.price) priceEl.textContent = p.price;
  const nameEl = card.querySelector('.product-card__name');
  if (nameEl && window.localName) {
    const dn = localName(p.name || '', p.brand, p.article, formatName);
    if (nameEl.textContent !== dn) { nameEl.textContent = dn; nameEl.dataset.tooltip = dn; }
  }
  const fav = card.querySelector('.product-card__fav');
  if (fav && window.Favs) { const on = Favs.has(fav.dataset.fav); fav.classList.toggle('is-on', on); fav.setAttribute('aria-pressed', on); }
  if (window.Tri && Tri.sync) Tri.sync(card);
}

const sentinel = document.createElement('div');
sentinel.className = 'products-sentinel';

const infiniteScrollObserver = new IntersectionObserver(entries => {
  if (entries[0].isIntersecting) {
    infiniteScrollObserver.unobserve(sentinel);
    appendInChunks(PAGE_SIZE);
  }
}, { rootMargin: '2000px 0px' });   // next cards built well before they're reached (400 px left a gap on a fast scroll)

// While scrolling, the next 30 cards are added a few per frame instead of all at once: building and
// drawing 30 cards in one frame was a small stutter every few rows. Stops if the grid is redrawn
const CHUNK = 6;
// The next cards are also added while the visitor pauses (not scrolling), so that work rarely falls
// during a scroll: it was a small hitch every few seconds on a slow scroll
let refillTimer;
function refillWhenIdle() {
  clearTimeout(refillTimer);
  refillTimer = setTimeout(() => {
    if (displayedCount >= visibleProducts.length || !sentinel.isConnected) return;
    const left = sentinel.getBoundingClientRect().top - window.innerHeight;
    if (left < 5000) { infiniteScrollObserver.unobserve(sentinel); appendInChunks(PAGE_SIZE); }
  }, 600);   // a real pause (and after the page's entrance animation)
}
window.addEventListener('scroll', refillWhenIdle, { passive: true });
function appendInChunks(left) {
  if (window.LOAD_MORE) {   // never past the « See more » stop (same as js/main.js)
    left = Math.min(left, capNow() - displayedCount);
    if (left <= 0) { showMore(); return; }
  }
  const list = visibleProducts;
  const n = Math.min(CHUNK, left);
  appendNextBatch(n, left > n);
  if (left > n && displayedCount < visibleProducts.length) {
    requestAnimationFrame(() => { if (visibleProducts === list) appendInChunks(left - n); });
  }
}

// The sticky bar changed height: tell the page once, on the next frame (after the grid is redrawn).
// Done at once it made the page re-measure itself with all the old cards still there (hundreds after
// a long scroll): a tab click took ~0.3 s
let barResizeQueued = false;
function barResized() {
  if (barResizeQueued) return;
  barResizeQueued = true;
  requestAnimationFrame(() => { barResizeQueued = false; window.dispatchEvent(new Event('resize')); });
}

// ─── Load the catalog JSON → product objects ─────
async function fetchCatalog(url) {
  // Men <-> Women: the list was asked for in the <head> already (js/old-view.js)
  const early = url === CATALOG_URL && window.oldViewList; window.oldViewList = null;
  const r = (early && await early.catch(() => null)) || await fetch(url);
  if (!r.ok) throw new Error(`Catalog HTTP ${r.status}`);
  const data = await r.json();
  const items = data.items.map(([name, brand, article, priceCny, itemId, imageId, qcCount, stylesCount, firstStyles]) => ({
    id:    itemId,
    qc:    qcCount || 0,       // real (QC) photos, shown by js/photos.js
    styles: stylesCount || 0,  // official photos of each colour / design, same window
    firstStyles,               // first 3 style numbers when not 0, 1, 2 (js/card-styles.js)
    imageId,
    name,
    brand,
    article,
    cny:   priceCny,
    price: Prices.format(priceCny),
    image: data.covers && data.covers[itemId] != null   // a style picked by hand (COVERS in build_catalog.py)
      ? `https://photostore.b-cdn.net/styles/${imageId}/${data.covers[itemId]}.webp?v=2`   // v: new address after a photo is replaced on Bunny (caches keep the old one)
      : data.image.replace('{id}', imageId),
    lien:  data.link.replace('{id}', itemId),
    isBestSeller: false,
  }));
  return { items, end: data.end, top: data.top };
}

const SYNONYM_GROUPS = [
  ['pull','pullover','sweater','sweatshirt','hoodie','knit','knitwear','jumper','sudadera','jersey','chandail','sweat'],
  ['tshirt','t-shirt','tee','top','camiseta','maglia','camisa','maglietta'],
  ['chemise','shirt','blouse','camisa','hemd','camicia','blusa'],
  ['polo','polo shirt'],
  ['veste','jacket','chaqueta','jacke','giacca','jaqueta','blouson','blazer'],
  ['manteau','coat','abrigo','mantel','cappotto','casaco','overcoat'],
  ['puffer','doudoune','down jacket','acolchado','steppjacke','piumino','padded jacket'],
  ['bomber','varsity','teddy jacket','college jacket'],
  ['cardigan','gilet','vest','chaleco'],
  ['windbreaker','coupe-vent','cortavientos','k-way'],
  ['pantalon','pants','trousers','pantalón','hose','pantaloni','calça'],
  ['jean','jeans','denim','vaqueros'],
  ['jogging','jogger','sweatpants','trackpants','track pants'],
  ['short','shorts','bermuda','pantaloncini'],
  ['legging','leggings','collant','mallas'],
  ['cargo','cargo pants','pantalon cargo'],
  ['robe','dress','vestido','kleid','abito'],
  ['jupe','skirt','falda','rock','gonna'],
  ['ensemble','set','conjunto','matching set','co-ord'],
  ['chaussures','shoes','zapatos','schuhe','scarpe'],
  ['sneakers','baskets','trainers','tennis','zapatillas','scarpe da ginnastica'],
  ['casquette','cap','hat','gorra'],
  ['bonnet','beanie','gorro'],
  ['sac','bag','bolso','tasche','borsa'],
  ['ceinture','belt','cinturón','gürtel','cintura'],
  // Brand nicknames people type
  ['lv','louis vuitton'],
  ['ysl','saint laurent'],
  ['tnf','north face'],
  ['cdg','comme des garcons'],
  ['rl','ralph lauren'],
  ['ow','off white'],
  ['ch','chrome hearts'],
  ['gd','gallery dept'],
  ['mm6','margiela'],
  ['nb','new balance'],
  ['af1','air force 1'],
  ['tn','air max plus','requin'],   // Nike TN = Air Max Plus ("requin" in France)
  ['aj','air jordan'],
  ['fog','fear of god'],
];

const SYNONYM_MAP = new Map();
SYNONYM_GROUPS.forEach(group => {
  group.forEach(term => {
    SYNONYM_MAP.set(term.toLowerCase(), group.map(t => t.toLowerCase()));
  });
});

function normalizeTerm(str) {
  return (str || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

function normalizeBrand(str) {
  return normalizeTerm(str).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

// Search: every item gets a score, results come best first ("stone island jacket" → the
// Stone Island jackets, then other Stone Island items and other jackets). Each word typed
// counts as found when it (or a translation, SYNONYM_GROUPS) is in the name or the brand.
function searchScorer(query) {
  const normQuery = normalizeBrand(query);
  const words     = normQuery.split(' ').filter(w => w.length >= 2);
  const groups    = words.map(w => {
    const synonyms = SYNONYM_MAP.get(w) || [];
    return [...new Set([w, ...synonyms.map(normalizeBrand)])];
  });
  const compact = normQuery.replace(/\s+/g, '');
  // Short words (lv, cp...) must be whole words, longer ones can be part of a word
  const found = (text, padded, term) => term.length >= 3 ? text.includes(term) : padded.includes(' ' + term + ' ');

  return p => {
    const text   = normalizeBrand((p.name || '') + ' ' + (p.brand || '') + ' ' + (window.localName ? localName(p.name || '', p.brand, p.article) : ''));
    const padded = ' ' + text + ' ';
    let hits = 0;
    groups.forEach(g => { if (g.some(t => found(text, padded, t))) hits++; });
    // "offwhite" for Off-White, "stoneisland" for Stone Island
    const glued = compact.length >= 4 && text.replace(/\s+/g, '').includes(compact);
    if (!hits && !glued) return 0;
    let score = hits * 10;
    if (glued || hits === groups.length) score += 100;                   // every word found
    if (normQuery.length >= 3 && padded.includes(' ' + normQuery)) score += 50;   // the exact phrase
    return score;
  };
}

// First 1 or 2 letters typed (« p », « pr » for Prada): searchScorer only knows whole words that short, so the page said
// « No results » until the 3rd letter. Used ONLY when the search finds nothing: items with a word starting with these
// letters, brands first (user 2026-12-29)
function startingWith(query, items) {
  const q = normalizeBrand(query);
  if (!q || q.length > 2) return [];
  const has = str => (' ' + normalizeBrand(str)).includes(' ' + q);
  const brands = [], names = [];
  items.forEach(p => {
    if (has(p.brand)) brands.push(p);
    else if (has((p.name || '') + ' ' + (window.localName ? localName(p.name || '', p.brand, p.article) : ''))) names.push(p);
  });
  return [...brands, ...names];
}

async function loadProducts() {
  loading.style.display = 'block';
  emptyState.hidden = true;
  grid.innerHTML = '';

  try {
    const [catalog, best, pins, tri] = await Promise.all([fetchCatalog(CATALOG_URL), BestSellers.load(), Positions.load(), Tri.load()]);
    BestSellers.mark(catalog.items, best);   // picked in the sheet (js/best-sellers.js)
    allProducts = Positions.apply(Tri.apply(Season.keepTop(Positions.apply(Season.order(catalog.items, catalog.end), pins, catalog.end), catalog.top), tri, catalog.end), Tri.pins(pins, tri), catalog.end, tri.like);   // in-season clothes first (js/season.js), then the places chosen in the sheet (js/positions.js)

    loading.style.display = 'none';
    generateFilterDropdown();
    applyFilters();

  } catch (err) {
    console.error('[Lovegobuy Finds] Failed to load products:', err);
    loading.style.display = 'none';
    emptyText.textContent = t("Couldn't load the items. Please refresh the page.");
    emptyReset.hidden = true;
    emptyState.hidden = false;
    countEl.textContent = '— Error loading items';
  }
}

// Is this product in the selected tab?
function inCurrentTab(p) {
  if (currentCategoryTab === 'favorites') return Favs.has(Favs.key(p));
  if (currentCategoryTab === 'recent') return Recent.has(Favs.key(p));
  if (currentCategoryTab === 'best-sellers') return p.isBestSeller;
  if (currentCategoryTab === 'all') return true;
  return (CATEGORY_MAP[currentCategoryTab] || []).includes((p.article || '').toLowerCase().trim());
}

// ─── Category pickers: chips under the tabs + "Category" dropdown ───
// Both list the categories of the current tab and share selectedFilters.
function generateFilterDropdown() {
  const categoryCounts = {};
  allProducts.forEach(p => {
    if (!inCurrentTab(p)) return;
    const cat = (p.article || '').toLowerCase().trim();
    if (cat) categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
  });

  // "All" has every category, so keep only the bigger ones there
  const minCount = currentCategoryTab === 'all' ? MIN_CATEGORY_COUNT : 1;
  const categories = Object.entries(categoryCounts)
    .filter(([, count]) => count >= minCount)
    .map(([cat]) => cat)
    .sort();
  const label = cat => t(cat.charAt(0).toUpperCase() + cat.slice(1));

  function toggle(cat) {
    if (cat === null) selectedFilters.clear();
    else if (selectedFilters.has(cat)) selectedFilters.delete(cat);
    else selectedFilters.add(cat);
    if (cat !== null) gaEvent('click_subcategory', { category: cat });
    generateFilterDropdown();
    applyFilters();
  }

  // Dropdown
  filterDropdown.innerHTML = '';
  const allItem = document.createElement('div');
  allItem.className = 'toolbar__filter-item toolbar__filter-item--all' + (selectedFilters.size === 0 ? ' is-active' : '');
  allItem.textContent = t('All');
  // stopPropagation: the item is re-rendered, so the outside-click handler would close the menu
  allItem.addEventListener('click', e => { e.stopPropagation(); toggle(null); });
  filterDropdown.appendChild(allItem);

  categories.forEach(cat => {
    const div = document.createElement('div');
    div.className = 'toolbar__filter-item' + (selectedFilters.has(cat) ? ' is-active' : '');
    div.dataset.category = cat;
    div.textContent = label(cat);
    div.addEventListener('click', e => { e.stopPropagation(); toggle(cat); });
    filterDropdown.appendChild(div);
  });

  // Best Sellers (a short hand-picked list) and Recently viewed: no category to choose
  const hidePicker = currentCategoryTab === 'best-sellers' || currentCategoryTab === 'recent';
  filterDropdown.parentElement.hidden = hidePicker;

  const filterBtn = document.getElementById('filterBtn');
  const filterCount = document.getElementById('filterCount');
  if (filterCount) filterCount.textContent = selectedFilters.size ? `(${selectedFilters.size})` : '';
  if (filterBtn) filterBtn.classList.toggle('is-active', selectedFilters.size > 0);

  // Chips: only inside a tab, and only when there is a choice to make
  const chips = document.getElementById('catChips');
  if (chips) {
    const show = currentCategoryTab !== 'all' && !hidePicker && categories.length >= 2;
    const scrollLeft = chips.scrollLeft;
    chips.innerHTML = '';
    if (show) {
      const make = (cat, text) => {
        const btn = document.createElement('button');
        btn.className = 'cat-chip' + ((cat === null ? selectedFilters.size === 0 : selectedFilters.has(cat)) ? ' is-active' : '');
        btn.textContent = text;
        btn.addEventListener('click', () => toggle(cat));
        chips.appendChild(btn);
      };
      make(null, t('All'));
      categories.forEach(cat => make(cat, label(cat)));
    }
    chips.scrollLeft = scrollLeft;
    if (chips.hidden === show) {
      chips.hidden = !show;
      barResized();   // the sticky bar changed height
    }
  }

  if (filterBtn && !filterBtn._attached) {
    filterBtn.addEventListener('click', e => {
      e.stopPropagation();
      filterDropdown.classList.toggle('is-open');
    });
    filterBtn._attached = true;
  }

  if (!document._dropdownClose) {
    document.addEventListener('click', e => {
      if (!e.target.closest('.toolbar__filter-wrapper')) {
        filterDropdown.classList.remove('is-open');
      }
    });
    document._dropdownClose = true;
  }
}

// typing: called by a letter typed in the search. Same items in the same order as on screen (« stone isl » -> « stone
// isla ») = the cards stay as they are instead of being made again (user, 2026-12-29)
let shownQuery = '';
function applyFilters(typing = false) {
  let filtered = allProducts;

  if (currentCategoryTab !== 'all') filtered = filtered.filter(inCurrentTab);

  if (selectedFilters.size > 0) {
    filtered = filtered.filter(p =>
      selectedFilters.has((p.article || '').toLowerCase().trim())
    );
  }

  // Best Sellers: in the order of the sheet (a search or price sort still applies on top)
  if (currentCategoryTab === 'best-sellers') filtered = BestSellers.order(filtered);

  if (searchQuery) {
    const score = searchScorer(searchQuery);
    const scores = new Map();
    const all = filtered;
    filtered = filtered.filter(p => {
      const s = score(p);
      if (s) scores.set(p, s);
      return s > 0;
    });
    // Best matches first; equal scores keep the catalog's order (stable sort)
    filtered.sort((a, b) => scores.get(b) - scores.get(a));
    if (!filtered.length) filtered = startingWith(searchQuery, all);
  }

  // Recently viewed: newest first (a price sort still applies on top)
  if (currentCategoryTab === 'recent') filtered = Recent.order(filtered);

  if (sortOrder) {
    const withPrice = [];
    const noPrice   = [];

    filtered.forEach(p => {
      p.cny != null ? withPrice.push(p) : noPrice.push(p);
    });

    withPrice.sort((a, b) => sortOrder === 'asc' ? a.cny - b.cny : b.cny - a.cny);

    filtered = [...withPrice, ...noPrice];
  }

  // Decide before re-rendering: emptying the grid briefly shortens the page and resets the scroll
  const prevY = window.scrollY;
  const stickAt = shopBarStickPoint();
  const same = typing && shownQuery && searchQuery && filtered.length > 0 && displayedCount > 0
    && filtered.length === visibleProducts.length && filtered.every((p, i) => p === visibleProducts[i]);
  shownQuery = searchQuery;
  if (same) {
    if (stickAt !== null && prevY > stickAt) window.scrollTo({ top: stickAt, behavior: 'instant' });
    return;
  }
  renderProducts(filtered);
  // shelves.js comes after this script: if the catalogue is ready before it has loaded (hard refresh in Safari, user
  // 2026-12-28: Best sellers stayed grey), the call is kept and shelves.js makes it when it arrives
  if (window.Shelves) Shelves.render(currentCategoryTab === 'all' && !searchQuery && !selectedFilters.size && !sortOrder, filtered); else window.SHELF_PENDING = [currentCategoryTab === 'all' && !searchQuery && !selectedFilters.size && !sortOrder, filtered];
  const targetY = (stickAt !== null && prevY > stickAt) ? stickAt : prevY;
  if (window.scrollY !== targetY) window.scrollTo({ top: targetY, behavior: 'instant' });
}

// Scroll position at which the shop bar sticks under the nav (start of the results)
function shopBarStickPoint() {
  const hero = document.getElementById('hero');
  if (!hero) return null;
  return hero.getBoundingClientRect().bottom + window.scrollY - nav.offsetHeight;
}

// ─── Display name: "PSG 2026 HOME JERSEY" → "PSG 2026 Home Jersey" ───
const KEEP_UPPER = new Set(['ac','adv','amg','ap','bape','cp','dn','erd','fc','ig','jfk','led','lv','mcm','nyc','og','om','psg','rb','sb','sv','tn','uefa','ufc','ugg','uk','us','usa','ysl','wrld','nba','nfl','ii','iii','xl','xxl','xs']);
const KEEP_LOWER = new Set(['and','with','the','of','to','in','on','for','x']);

function formatName(str) {
  if (!str) return '';
  return str.trim().split(/\s+/).map((word, i) => {
    return word.split('-').map(part => {
      const m = part.match(/^([^A-Za-z0-9]*)(.*?)([^A-Za-z0-9]*)$/);
      const [, pre, core, post] = m;
      const low = core.toLowerCase();
      let out;
      if (!core || /\d/.test(core)) out = core;
      else if (KEEP_UPPER.has(low)) out = core.toUpperCase();
      else if (i > 0 && KEEP_LOWER.has(low)) out = low;
      else out = low.charAt(0).toUpperCase() + low.slice(1);
      return pre + out + post;
    }).join('-');
  }).join(' ');
}

// ─── Empty state ─────────────────────────────────
const emptyText  = document.getElementById('emptyText');
const emptyReset = document.getElementById('emptyReset');

function showEmptyState() {
  const raw = searchInput.value.trim();
  const isFiltered = raw || selectedFilters.size > 0 || currentCategoryTab !== 'all';
  emptyText.textContent = raw
    ? t('Nothing found for "{query}".').replace('{query}', raw) + '\n' + t('Try another word or browse all items.')
    : currentCategoryTab === 'favorites'
      ? t('No favorites yet. Tap the heart on an item to save it here.')
      : t('Nothing here yet. Browse all items instead.');
  emptyReset.hidden = !isFiltered;
  emptyState.hidden = false;
}

emptyReset.addEventListener('click', () => {
  searchInput.value = '';
  searchQuery = '';
  selectedFilters.clear();
  const allTab = document.querySelector('.cat-tab[data-cat="all"]');
  if (currentCategoryTab !== 'all' && allTab) {
    allTab.click();
  } else {
    applyFilters();
  }
  generateFilterDropdown();
});

// ─── « See more » button (window.LOAD_MORE, /mockup1) ───
// The catalogue stops loading by itself after MORE_STEP items, on a full row, and shows a button: the page
// then has an end, so the footer (infos) can be reached (user). Two « See more » (+30), then « See the whole
// catalogue » and it loads endlessly (until the next tab / search). Off on the real site (no flag)
// window.LOAD_MORE_PHONE (/mockup1, user 2026-12-28): fewer per stop in the phone layout (48 = 24 rows of 2,
// ~7.5 screens before the end of the page), read once at load
const MORE_PHONE = window.LOAD_MORE_PHONE && window.matchMedia('(max-width: 839px), (max-width: 1023px) and (hover: none), (max-width: 1023px) and (pointer: coarse)').matches ? window.LOAD_MORE_PHONE : 0;
const MORE_DESK = window.LOAD_MORE_DESK || 48;   // computers: window.LOAD_MORE_DESK (/mockup1: 40, user 2026-12-28)
const MORE_STEP = MORE_PHONE || MORE_DESK;      // first stop (48: 12 rows on a computer, full rows with 2, 3, 4 or 6 columns)
const MORE_NEXT = MORE_PHONE || MORE_DESK;      // then +48 per click, twice (MORE_CLICKS), then « See the whole catalogue » = endless loading (user)
const MORE_CLICKS = 2;
let moreCap = MORE_STEP;
let moreClicks = 0;
let moreBox = null;
// First stop one row shorter when the Best sellers row shows above the catalogue (user): same page length
// (and one item fewer while the « first order » card takes a place in the grid, so the stop falls on a full row
// without topping it up with a 13th row)
function capNow() {
  if (moreCap === Infinity) return moreCap;
  let cap = moreCap - (grid.querySelector(':scope > .steps-card') ? 1 : 0);
  const shelves = document.getElementById('shelves');
  if (!moreClicks && shelves && !shelves.hidden && shelves.children.length) cap -= getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length;
  return cap;
}
function hideMore() { if (moreBox) { moreBox.remove(); moreBox = null; } }
function showMore() {
  // fill the last row first (the "first order" card takes one place in the grid)
  const cols = getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length;
  const fill = (cols - grid.children.length % cols) % cols;
  infiniteScrollObserver.unobserve(sentinel);
  if (sentinel.parentNode) sentinel.remove();   // else the idle refill (refillWhenIdle) kept loading past the button
  if (fill) appendNextBatch(fill, true);
  if (displayedCount >= visibleProducts.length) return;
  hideMore();
  // window.LOAD_MORE_PEEK (/mockup1, user 2026-12-28: « people may think that's all »): the next row shows its top,
  // fading out under the button, so the list visibly goes on. Those cards are already counted (the button's
  // click shows them whole, they open the next batch); not clickable / focusable while they peek
  let peek = [];
  if (window.LOAD_MORE_PEEK) {
    const before = grid.querySelectorAll(':scope > .product-card').length;
    appendNextBatch(Math.min(cols, visibleProducts.length - displayedCount), true);
    peek = [...grid.querySelectorAll(':scope > .product-card')].slice(before);
    peek.forEach(c => { c.classList.add('is-peek'); c.setAttribute('aria-hidden', 'true'); c.querySelectorAll('a, button').forEach(a => a.setAttribute('tabindex', '-1')); if (c.matches('a')) c.setAttribute('tabindex', '-1'); });
  }
  const tr = s => (window.t ? t(s) : s);
  const fmt = n => n.toLocaleString(document.documentElement.lang || 'en');
  moreBox = document.createElement('div');
  moreBox.className = 'load-more';
  // the button, then a way out to the search bar for people after one model (user, no count / progress bar)
  moreBox.innerHTML = '<button class="load-more__btn" type="button"></button><p class="load-more__ask"><span></span> <button class="load-more__search" type="button"></button></p>';
  moreBox.querySelector('.load-more__ask span').textContent = tr('A specific model in mind?');
  moreBox.querySelector('.load-more__search').textContent = tr('Search');
  moreBox.querySelector('.load-more__search').addEventListener('click', () => {
    const input = document.getElementById('searchInput');
    document.documentElement.classList.remove('nav-hidden', 'bar-hidden');   // bring the bars back (scroll-nav.js)
    if (input) {
      input.focus({ preventScroll: true });
      // a short pulse around the field so the eye goes to it (css .is-called)
      const w = input.closest('.toolbar__search-wrapper') || input;
      w.classList.remove('is-called'); void w.offsetWidth; w.classList.add('is-called');
      setTimeout(() => w.classList.remove('is-called'), 1700);
    }
  });
  const left = visibleProducts.length - displayedCount;
  const all = moreClicks >= MORE_CLICKS;
  moreBox.querySelector('.load-more__btn').textContent = left <= (all ? MORE_STEP : MORE_NEXT) ? tr('See the last {n} items').replace('{n}', fmt(left)) : tr(all ? 'See all' : 'See more items');
  moreBox.querySelector('.load-more__btn').addEventListener('click', () => {
    peek.forEach(c => { c.classList.remove('is-peek'); c.removeAttribute('aria-hidden'); c.removeAttribute('tabindex'); c.querySelectorAll('[tabindex="-1"]').forEach(a => a.removeAttribute('tabindex')); });
    hideMore();
    moreCap = all ? Infinity : displayedCount + MORE_NEXT;   // « whole catalogue »: loads by itself while scrolling (7 000+ cards at once would freeze a phone)
    moreClicks++;
    appendInChunks(all ? PAGE_SIZE : MORE_NEXT);
  });
  if (peek.length) moreBox.classList.add('has-peek');
  grid.after(moreBox);
}

function renderProducts(products) {
  hideMore();
  moreCap = MORE_STEP;
  moreClicks = 0;
  infiniteScrollObserver.unobserve(sentinel);
  if (sentinel.parentNode) sentinel.parentNode.removeChild(sentinel);

  // Stop watching the old cards (observers keep removed cards otherwise: after a long scroll,
  // thousands of them were still checked on every frame)
  fadeObserver.disconnect();
  preloadObserver.disconnect();
  if (farObserver) farObserver.disconnect();
  if (window.CardStyles && CardStyles.reset) CardStyles.reset();
  grid.style.display = 'none';   // emptied while hidden: no re-layout of the page for each removed card
  grid.textContent = '';
  grid.style.display = '';
  visibleProducts = products;
  displayedCount  = 0;

  if (!products.length) {
    showEmptyState();
    countEl.textContent = '— 0 items';
    return;
  }

  emptyState.hidden = true;
  countEl.textContent = `— ${products.length} item${products.length > 1 ? 's' : ''}`;
  // a stop under 30 (phones) holds from the first batch; one card fewer for the « first order » card (js/steps-card.js)
  const cap0 = window.LOAD_MORE ? capNow() : Infinity;
  appendNextBatch(cap0 < PAGE_SIZE ? cap0 - 1 : PAGE_SIZE);
}

// ─── One product card (grid, and the rows above it: js/shelves.js) ───
function makeCard(p, globalIdx, delay = 0) {
  const name    = p.name    || '';
  const displayName = window.localName ? localName(name, p.brand, p.article, formatName) : formatName(name);   // kind of item translated (js/names.js)
  const brand   = p.brand   || '';
  const price   = p.price   || '';
  const image   = cloudinaryOptimize(
    (p.imageDetoured && p.imageDetoured.toUpperCase() !== 'SKIP')
      ? p.imageDetoured
      : (p.image || '')
  );
  const link = p.lien || '';

  const card = link ? document.createElement('a') : document.createElement('article');
  card.className = 'product-card fade-in';
  card._product = p;   // for price updates on a currency switch
  card.style.transitionDelay = `${delay}ms`;

  if (link) {
    var cardHref = link;
    // A product link pasted without the invite code in the Google Sheet still earns it (cards, long-press copy)
    if (/lovegobuy\.com\/product/.test(cardHref) && !/[?&]invite_code=/.test(cardHref)) cardHref += (cardHref.includes('?') ? '&' : '?') + 'invite_code=500EUROSOFFERED';
    if (window.PARTNER_CODE) cardHref = cardHref.replace(/invite_code=[^&\s]+/, 'invite_code=' + window.PARTNER_CODE);
    card.href   = cardHref;
    card.target = '_blank';
    card.rel    = 'noopener noreferrer';
  }

  card.addEventListener('click', e => {
    if (_docScrolled) { e.preventDefault(); return; }
    // Heart: add to / remove from favorites instead of opening Lovegobuy
    if (e.target.closest('.product-card__fav')) {
      e.preventDefault();
      Favs.toggle(Favs.key(p));
      return;
    }
    // Style thumbnails, "+N" or the space between them: open the photos window on that
    // style (never Lovegobuy by a near miss)
    if (e.target.closest('.card-styles')) {
      e.preventDefault();
      const style = e.target.closest('.card-style, .card-styles__more');
      // Are the thumbnails used? (thumbnail / "+N" / space around them, phone or computer)
      gaEvent('click_card_style', {
        item_name: name,
        target: !style ? 'around' : style.classList.contains('card-styles__more') ? 'more' : 'thumbnail',
        device: window.matchMedia('(hover: hover)').matches ? 'computer' : 'phone',
      });
      card.classList.add('is-held');
      if (window.RealPhotos) RealPhotos.open(p.id, { style: style ? +(style.dataset.open ?? style.dataset.style) : 0 });
      return;
    }
    // Camera badge: open the real photos instead of Lovegobuy
    if (e.target.closest('.product-card__photos')) {
      e.preventDefault();
      card.classList.add('is-held');   // stays zoomed behind the window (the mouse is now on the window)
      if (window.RealPhotos) RealPhotos.open(p.id, { tab: 'qc' });   // Photos pill: straight to the real photos
      return;
    }
    gaEvent('click_product', { item_name: name, item_id: Favs.key(p), item_brand: p.brand || '', price, item_type: p.article, click_source: card.dataset.shelf ? 'shelf_' + card.dataset.shelf : 'card' });   // shelf_best / shelf_new: rows above the catalogue (js/shelves.js)
    if (window.ItemViews) ItemViews.select(p);
    Recent.add(Favs.key(p));
  });

  card.innerHTML = `
    <div class="product-card__image">
      ${image
        ? `<img src="${escapeAttr(image)}" alt="${escapeAttr(displayName)}" decoding="async"${globalIdx >= 8 ? ' loading="lazy"' : ''}>`
        : `<div class="product-card__image-placeholder">No image</div>`
      }
      ${Favs.badge(p)}
      ${Tri.badge(p)}
      ${p.qc ? `<span class="product-card__photos" role="button" tabindex="0" aria-label="${escapeAttr(t('See real photos'))}">${GALLERY_ICON}<span>${escapeHTML(t('Photos'))}</span></span>` : ''}
    </div>
    <div class="product-card__info">
      <h3 class="product-card__name" data-tooltip="${escapeAttr(displayName)}">${escapeHTML(displayName)}</h3>
      <div class="product-card__row">
        ${price ? `<span class="product-card__price">${escapeHTML(price)}</span>` : ''}
        ${window.CardStyles ? CardStyles.html(p) : ''}
      </div>
    </div>
  `;
  return card;
}
window.makeCard = makeCard;

function appendNextBatch(size = PAGE_SIZE, more = false) {   // more: other chunks follow (appendInChunks)
  const batch = visibleProducts.slice(displayedCount, displayedCount + size);
  if (!batch.length) return;

  const batchStart = displayedCount;
  const numColumns = getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length;
  const fragment   = document.createDocumentFragment();
  const newCards   = [];

  batch.forEach((p, i) => {
    const card = makeCard(p, batchStart + i, ((batchStart + i) % numColumns) * 60);
    fragment.appendChild(card);
    newCards.push(card);
  });

  grid.appendChild(fragment);
  displayedCount += batch.length;

  // Read every position first, then change the cards: reading after each change made the browser
  // lay out the whole grid again for every card (a stutter each time a batch was added on scroll)
  const onScreen = newCards.map(el => el.getBoundingClientRect().top < window.innerHeight);
  // First batch: all together with one little rise (css .first-in), not column by column
  const first = batchStart === 0;
  newCards.forEach((el, i) => {
    if (first && onScreen[i]) {   // on screen at once; .first-in gives them all the same little rise together (the rest fade in when reached)
      el.style.transition = 'none';
      el.classList.add('is-visible');
      if (!document.documentElement.classList.contains('from-switch')) el.classList.add('first-in');   // Men <-> Women: no rise (the page swaps smoothly)
      el.addEventListener('animationend', () => el.classList.remove('first-in'), { once: true });
      requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = ''; el.style.transitionDelay = ''; }));
    } else if (!first && onScreen[i]) {
      el.style.transitionDelay = '0ms';
      el.classList.add('is-visible');
    } else {
      fadeObserver.observe(el);
    }
    preloadObserver.observe(el);   // every card: load + decode its photo ahead
    if (farObserver) farObserver.observe(el);
    if (window.CardStyles) CardStyles.observe(el);
  });

  if (!more && displayedCount < visibleProducts.length) {
    if (window.LOAD_MORE && displayedCount >= capNow()) { showMore(); return; }
    grid.after(sentinel);
    infiniteScrollObserver.observe(sentinel);
    refillWhenIdle();   // keep a good stock below the screen while nothing moves
  }
}

function cloudinaryOptimize(url) {
  if (!url) return url;
  if (url.includes('res.cloudinary.com')) {
    return url.replace('/upload/', '/upload/f_auto,q_auto,w_400/');
  }
  if (url.includes('b-cdn.net')) {
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}width=400&quality=75&format=auto`;
  }
  return url;
}

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(str) {
  return String(str).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function gaEvent(name, params) {
  if (typeof gtag === 'function') gtag('event', name, { transport_type: 'beacon', ...(params || {}) });
}

document.querySelectorAll('.nav__cta, .btn--primary').forEach(el => {
  el.addEventListener('click', () => gaEvent('click_signup'));
});

// Men / Women links on phones and tablets (hero switch, first link of the tabs row): are they used?
document.querySelectorAll('[data-gender-link]').forEach(el => {
  el.addEventListener('click', () => gaEvent('click_gender_switch', {
    to: /women/.test(el.getAttribute('href')) ? 'women' : 'men',
    from: el.dataset.genderLink,
  }));
});

// ─── Category tabs: right-edge fade while more tabs are off-screen ───
(function () {
  const wrapper = document.getElementById('catTabsWrapper');
  const tabs = document.getElementById('catTabs');
  if (!wrapper || !tabs) return;
  const update = () => wrapper.classList.toggle('has-more',
    Math.abs(tabs.scrollLeft) + tabs.clientWidth < tabs.scrollWidth - 4);   // scrollLeft is negative in RTL (Arabic)
  tabs.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update, { passive: true });
  update();
})();

// Product images (Bunny; theqcbook refuses bursts, HTTP 429) — try again a little later
const IMG_RETRY_MS = [800, 2000, 4000];
grid.addEventListener('error', e => {
  const img = e.target;
  if (img.tagName !== 'IMG' || 'noretry' in img.dataset) return;   // style thumbnails: no retry (js/card-styles.js)
  // Not on Bunny yet (new CSV, scripts/products_to_bunny.py not run): the partner's photo
  const onBunny = img.src.match(/^https:\/\/photostore\.b-cdn\.net\/products\/(\d+)\.webp/);
  if (onBunny) { img.src = `https://img.theqcbook.com/products/${onBunny[1]}.webp?v5`; return; }
  const tries = +(img.dataset.tries || 0);
  if (tries >= IMG_RETRY_MS.length) return;
  img.dataset.tries = tries + 1;
  const base = img.dataset.base || (img.dataset.base = img.src);
  setTimeout(() => { img.src = base + (base.includes('?') ? '&' : '?') + 'retry=' + (tries + 1); }, IMG_RETRY_MS[tries]);
}, true);   // capture: error events don't bubble

// Clear the stagger delay once a card has faded in, so press feedback isn't delayed
grid.addEventListener('transitionend', e => {
  if (e.propertyName === 'opacity' && e.target.classList.contains('product-card')) {
    e.target.style.transitionDelay = '';
  }
});

const GALLERY_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="3" width="14" height="14" rx="2.5"/><path d="M3 7.5V18a3 3 0 0 0 3 3h10.5"/><circle cx="11.5" cy="7.5" r="1.5"/><path d="m21 13-3.2-3.2a1.5 1.5 0 0 0-2.1 0L10 15.5"/></svg>';
grid.addEventListener('keydown', e => {
  const fav = e.target.closest('.product-card__fav');
  if (fav && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    Favs.toggle(fav.dataset.fav);
    return;
  }
  const style = e.target.closest('.card-style, .card-styles__more');
  if (style && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    const card = style.closest('.product-card');
    if (card && card._product && window.RealPhotos) { card.classList.add('is-held'); RealPhotos.open(card._product.id, { style: +(style.dataset.open ?? style.dataset.style) }); }
    return;
  }
  const badge = e.target.closest('.product-card__photos');
  if (!badge || (e.key !== 'Enter' && e.key !== ' ')) return;
  e.preventDefault();
  const card = badge.closest('.product-card');
  if (card && card._product && window.RealPhotos) { card.classList.add('is-held'); RealPhotos.open(card._product.id, { tab: 'qc' }); }
});

// ─── Language / currency switch (no reload) ─────
document.addEventListener('localechange', () => {
  allProducts.forEach(p => { p.price = Prices.format(p.cny); });
  grid.querySelectorAll('.product-card').forEach(card => {
    const priceEl = card.querySelector('.product-card__price');
    if (priceEl && card._product) priceEl.textContent = card._product.price;
    const nameEl = card.querySelector('.product-card__name'), cp = card._product;
    if (nameEl && cp && window.localName) { const dn = localName(cp.name || '', cp.brand, cp.article, formatName); nameEl.textContent = dn; nameEl.dataset.tooltip = dn; }
  });
  generateFilterDropdown();   // chips + Category menu labels
  if (!emptyState.hidden && allProducts.length) showEmptyState();
});

// ─── Tooltip ─────────────────────────────────────
const tooltip = document.createElement('div');
tooltip.className = 'product-tooltip';
document.body.appendChild(tooltip);

let tooltipTimer = null;

document.addEventListener('mouseover', e => {
  const el = e.target.closest('.product-card__name');
  if (!el || !el.dataset.tooltip) return;
  if (el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight) return;
  tooltipTimer = setTimeout(() => {
    tooltip.textContent = el.dataset.tooltip;
    tooltip.style.opacity = '1';
  }, 600);
});

document.addEventListener('mousemove', e => {
  if (tooltip.style.opacity !== '1') return;
  tooltip.style.left = (e.clientX + 12) + 'px';
  tooltip.style.top  = (e.clientY - 28) + 'px';
});

document.addEventListener('mouseout', e => {
  if (!e.target.closest('.product-card__name')) return;
  clearTimeout(tooltipTimer);
  tooltip.style.opacity = '0';
});

loadProducts();

// ─── FAQ accordion (end of the page, same as js/main.js) ───
document.querySelectorAll('.faq-item__q').forEach(btn => {
  btn.addEventListener('click', () => {
    const item = btn.closest('.faq-item');
    const isOpen = item.classList.contains('is-open');
    document.querySelectorAll('.faq-item.is-open').forEach(open => open.classList.remove('is-open'));
    if (!isOpen) item.classList.add('is-open');
  });
});
