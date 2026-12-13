/* ==============================================
   Seasonal order — the catalogue stays in random order, but in-season clothes
   are more likely to come first: winter from 15 September to 31 March, summer
   from 1 April to 14 September. Only the fashion items are reordered; the
   non-fashion tail (after `end`) stays at the end.
   Target mix while scrolling: winter 40 % / summer 5 % / all-year 55 % in winter,
   winter 5 % / summer 30 % / all-year 65 % in summer.
   No off-season item in the first 12 cards. Categories few people want
   (PUSH_BACK: ties, household appliances, Women perfumes) mostly go to the end.
   Same order for every visit during a season (fixed seed per season).
============================================== */

(function () {
  const WINTER = ['coats & puffers', 'jackets', 'hoodies & sweats', 'sweater', 'boots', 'scarves', 'long sleeves'];
  const SUMMER = ['shorts', 'denim shorts', 'slides & sandals', 'hats & caps', 'sunglasses', 'polo'];
  const TARGET = {
    winter: { winter: 0.40, summer: 0.05, all: 0.55 },
    summer: { winter: 0.05, summer: 0.30, all: 0.65 },
  };
  const FIRST_SCREEN = 12;   // no off-season item in the first 12 cards
  const MAX_WEIGHT = 3;   // a small group (e.g. Women summer) doesn't all pile up at the top
  // Categories few people want: `back` = share sent after all the other clothes (for a
  // non-fashion category, left in the tail). The rest stays in the mix, picked among the
  // `prefer` keywords (most attractive) first. `page` = only on that page.
  const PUSH_BACK = {
    'ties': { back: 0.95 },
    'household appliances': { back: 0.70, prefer: ['airwrap', 'supersonic', 'ray-ban x meta', 'apple 16', 'apple 15', 's24', 'dyson', 'shark', 'babyliss', 'jbl'] },
    'perfume': { back: 0.70, page: 'women', prefer: ['dior', 'louis vuitton', 'creed', 'chanel', 'tom ford', 'ysl', 'gucci'] },
  };
  const PAGE = typeof location !== 'undefined' && /women/.test(location.pathname) ? 'women' : 'men';

  const now = new Date();
  const m = now.getMonth() + 1, d = now.getDate();
  const season = (m >= 4 && m <= 8) || (m === 9 && d < 15) ? 'summer' : 'winter';
  // Winter spans two years (Sept → March): name it after the year it starts in
  const seasonYear = season === 'winter' && m <= 3 ? now.getFullYear() - 1 : now.getFullYear();

  const group = p => {
    const a = (p.article || '').toLowerCase().trim();
    return WINTER.includes(a) ? 'winter' : SUMMER.includes(a) ? 'summer' : 'all';
  };

  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  const art = p => (p.article || '').toLowerCase().trim();
  const rule = p => { const r = PUSH_BACK[art(p)]; return r && (!r.page || r.page === PAGE) ? r : null; };

  // Which items of each PUSH_BACK category stay in the mix: picked at random among the
  // `prefer` ones first (variety: not always the same brand), then among the others
  function keepers(items, rng) {
    const keep = new Set();
    Object.keys(PUSH_BACK).forEach(c => {
      const r = PUSH_BACK[c];
      if (r.page && r.page !== PAGE) return;
      const all = items.filter(p => art(p) === c);
      const n = Math.round(all.length * (1 - r.back) + 1e-9);   // 1e-9: 5 × 0.3 must round to 2, not 1
      const rank = p => (r.prefer || []).some(k => (p.name || '').toLowerCase().includes(k)) ? 0 : 1;
      all.map(p => ({ p, r: rank(p), k: rng() }))
        .sort((x, y) => x.r - y.r || x.k - y.k)
        .slice(0, n).forEach(x => keep.add(x.p));
    });
    return keep;
  }

  // Weighted shuffle (each item's key = random^(1/weight), highest first)
  function order(items, end) {
    const rng = mulberry32(seasonYear * 2 + (season === 'summer' ? 1 : 0));
    const keep = keepers(items, rng);
    const isBack = p => rule(p) && !keep.has(p);
    const head = items.slice(0, end).filter(p => !isBack(p));
    const back = items.slice(0, end).filter(isBack);
    const tail = items.slice(end);
    const fromTail = tail.filter(p => keep.has(p));   // non-fashion items kept in the mix

    const count = { winter: 0, summer: 0, all: 0 };
    head.forEach(p => count[group(p)]++);
    const weight = {};
    Object.keys(count).forEach(g => {
      const share = count[g] / (head.length || 1);
      weight[g] = share ? Math.min(MAX_WEIGHT, TARGET[season][g] / share) : 1;
    });
    const sorted = head
      .map(p => ({ p, k: Math.pow(rng(), 1 / weight[group(p)]) }))
      .sort((a, b) => b.k - a.k)
      .map(x => x.p);
    // First screen: no off-season item at all (they move just below it)
    const off = season === 'winter' ? 'summer' : 'winter';
    const top = sorted.slice(0, FIRST_SCREEN), rest = sorted.slice(FIRST_SCREEN);
    const inSeason = top.filter(p => group(p) !== off), moved = top.filter(p => group(p) === off);
    while (inSeason.length < FIRST_SCREEN && rest.length) {
      const i = rest.findIndex(p => group(p) !== off);
      if (i < 0) break;
      inSeason.push(rest.splice(i, 1)[0]);
    }
    const mixed = inSeason.concat(moved, rest);
    // Kept non-fashion items: random places, below the first screen
    fromTail.forEach(p => mixed.splice(FIRST_SCREEN + Math.floor(rng() * (mixed.length - FIRST_SCREEN + 1)), 0, p));
    return mixed.concat(back, tail.filter(p => !keep.has(p)));
  }

  // Set order for the first cards (data `top`, scripts/top_order.json: the order shown before, sheet
  // positions included): those items first, in that order, the rest after as shuffled. main.js /
  // women.js apply the sheet positions before and again after (a change in the sheet still wins). Only during the season it was made for (in summer the shuffle
  // is the seasonal one again). An item gone from the catalogue just leaves its place to the next
  function keepTop(items, top) {
    if (!top || top.season !== season + '-' + seasonYear || !Array.isArray(top.ids)) return items;
    const at = new Map(top.ids.map((id, i) => [id, i]));
    const first = items.filter(p => at.has(p.id)).sort((a, b) => at.get(a.id) - at.get(b.id));
    return first.concat(items.filter(p => !at.has(p.id)));
  }

  window.Season = { season, order, keepTop };
})();
