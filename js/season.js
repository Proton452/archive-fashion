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

  // Pieces of the moment come up more often and never sit at the end; dated pieces go to the end (user, 2026-12-15:
  // « les pièces dépassées : Corteiz, Jordan 1 2 3 4… et les pièces d'actu : Alo, Chrome Hearts… »). Matched on the
  // brand or the name. TREND: weight aiming at ~TREND_SHARE of the cards (max ×TREND_MAX), none after TREND_CUT of the
  // list. DATED: random places in the last DATED_FROM part of the clothes (before the non-fashion tail), and out of the
  // fixed first cards (keepTop). Places chosen in the Google Sheet still win.
  // Sorted with the user (2026-12-15). Big houses (Nike, Louis Vuitton, Dior, Moncler, Balenciaga…) stay neutral, in the
  // normal mix, and so do brands where it depends on the piece (Supreme, Amiri, Carhartt: names too vague to sort).
  // Not dated for the user: Essentials, Travis Scott, Yeezy, BAPE. Stussy: dated in general (user)
  const TREND = [
    /^alo\b/, /^chrome hearts\b/,
    /miu miu/, /margiela/, /^rick owens/, /^acne/, /^loewe/, /^ralph lauren|^polo ralph/,
    /^on( running)?$/, /^asics/, /^new balance/, /lululemon/, /^skims/, /vivienne westwood/,
    /loro piana/, /cucinelli/, /enfants riches/, /bottega/, /jacquemus/, /arc'?teryx/, /salomon/,
    /\bsamba\b/, /\bgazelle\b/, /\b(9060|1906)\b/, /\btn\b|air max plus/,               // sneakers of the moment
    /\bsl ?72\b/, /taekwondo/, /mexico 66|onitsuka/, /kayano|gel[- ]?1130/, /\bshox\b/,
  ];   // not Puma (user: « presque personne va acheter »), neutral
  const DATED = [
    /^corteiz\b/, /jordan (one|[1-4])\b/,                                               // Jordan 1 to 4 (5, 6, 11 kept: user 2026-12-17)
    /^st[uü]ssy/, /denim tears/,
    /off-?white/, /^vlone/, /palm angels/, /trapstar/, /sp5der/, /hellstar/, /syna world/, /philipp plein/,
    /^vale forever/, /gallery dept/, /^rhude/, /^vetements/, /\bdunk\b/,
  ].concat(PAGE === 'men' ? [/^tommy\b/] : []);   // Tommy: low interest on Men (user); Women left as it is (user)
  // + all Jordan (not only 1 to 6), Gucci and Adidas (user 2026-12-17: « met Jordan à la fin aussi, pareil pour Adidas,
  // pareil Gucci, je mettrai des cœurs pour les bons trucs »): the good ones come back up with ❤️ (js/tri.js, after this).
  // Adidas football jerseys left out: they are the Football tab, not fashion
  // Jordan: all of them except the 5, 6, 11 and Travis Scott (user: « les Jordan sont tous moches sauf les 11, 5, 6 et Travis Scott »)
  // + Balenciaga (user, same day: « met Balenciaga à la fin aussi sauf ceux que j'ai mis en favori » = his ❤️ of the sort mode, put back up by js/tri.js)
  const DATED_17 = [/\bgucci\b/, /\bbalenciaga\b/];
  const isBadJordan = p => { const t = ((p.brand || '') + ' ' + (p.name || '')).toLowerCase(); return /\bjordan\b/.test(t) && !/jordan (5|6|11)\b/.test(t) && !/travis/.test(t); };
  const isAdidas = p => /\badidas\b/.test(((p.brand || '') + ' ' + (p.name || '')).toLowerCase()) && !/jersey/.test((p.article || '').toLowerCase());
  // Plain Mertra pieces (picked on the photos by Claude, user: « Mertra moyen, y a des trucs bien, le reste non »): the
  // standout ones (two-tone jacket, puffers, blue tracksuits, bags…) stay in the mix
  // + 3 pieces the user asked to send to the end (2026-12-15): Nike Jersey 7808965208, SUDU Jersey 7808996636,
  // Prada Prax 01 Sneakers 7808974294 (they were 90th-95th in the fixed first cards); Parajumpers Jacket
  // (black) 7902466050 (user 2026-12-17: « à la place du premier que j'ai envoyé », the Balenciaga Arena Low stays)
  const DATED_IDS = new Set(["7902466050", "7808965208", "7808996636", "7808974294", "7808982966", "7872785711", "7838465895", "7891938316", "7839491083", "7841420772", "7805925175", "7875720708", "7899951970", "7842553946", "7872716277", "7842542202", "7806030125", "7842561852", "7842522604", "7842643738", "7808971116", "7899955928", "7896878159", "7809006704", "7840517105", "7927558450", "7843554888", "7805969049", "7872765981", "7842522606", "7806037945", "7842483278"]);
  const TREND_SHARE = 0.35, TREND_MAX = 2.5, TREND_CUT = 0.75, DATED_FROM = 0.7;
  const matches = list => p => { const b = (p.brand || '').toLowerCase(), n = (p.name || '').toLowerCase(); return list.some(r => r.test(b) || r.test(n)); };
  const datedMatch = matches(DATED), isTrend = matches(TREND);
  const dated17 = matches(DATED_17);
  const dated = p => DATED_IDS.has(p.id) || datedMatch(p) || dated17(p) || isAdidas(p) || isBadJordan(p);
  const trendy = p => isTrend(p) && !dated(p);   // e.g. « Stussy x Bape »: dated wins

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
    // weight w for a share f of the list to make ~TREND_SHARE of the first cards: w·f / (w·f + 1 − f) = TREND_SHARE
    const f = head.filter(trendy).length / (head.length || 1);
    const trendW = f > 0 && f < 1 ? Math.max(1, Math.min(TREND_MAX, TREND_SHARE * (1 - f) / (f * (1 - TREND_SHARE)))) : 1;
    const sorted = head
      .map(p => ({ p, k: Math.pow(rng(), 1 / (weight[group(p)] * (trendy(p) ? trendW : 1))) }))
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
    // Trendy pieces left in the last part move up between the first screen and TREND_CUT; dated pieces go to random
    // places in the last DATED_FROM part
    const old = mixed.filter(dated), oldSet = new Set(old);
    const rest2 = mixed.filter(p => !oldSet.has(p));
    const cut = Math.floor(rest2.length * TREND_CUT);
    const late = rest2.slice(cut).filter(trendy), lateSet = new Set(late);
    const out = rest2.filter(p => !lateSet.has(p));
    late.forEach(p => out.splice(FIRST_SCREEN + Math.floor(rng() * (cut - FIRST_SCREEN)), 0, p));
    const from = Math.floor(out.length * DATED_FROM);
    old.forEach(p => out.splice(from + Math.floor(rng() * (out.length - from + 1)), 0, p));
    return out.concat(back, tail.filter(p => !keep.has(p)));
  }

  // Set order for the first cards (data `top`, scripts/top_order.json: the order shown before, sheet
  // positions included): those items first, in that order, the rest after as shuffled. main.js /
  // women.js apply the sheet positions before and again after (a change in the sheet still wins). Only during the season it was made for (in summer the shuffle
  // is the seasonal one again). An item gone from the catalogue just leaves its place to the next
  function keepTop(items, top) {
    if (!top || top.season !== season + '-' + seasonYear || !Array.isArray(top.ids)) return items;
    const at = new Map(top.ids.map((id, i) => [id, i]));
    const fixed = p => at.has(p.id) && !dated(p);   // dated pieces left out: they stay at the end (2026-12-15)
    const first = items.filter(fixed).sort((a, b) => at.get(a.id) - at.get(b.id));
    return first.concat(items.filter(p => !fixed(p)));
  }

  window.Season = { season, order, keepTop, dated };
})();
