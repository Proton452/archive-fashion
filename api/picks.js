/* ==============================================
   Pieces of the item ribbon on /the-drop-room — GET /api/picks
   Since 2026-12-18 (user): 4 pieces kept by the owner (Ralph Lauren down jacket, Prada sleeveless puffer, Under Armour
   jacket, Gucci bag) + the Men best sellers ("Best sellers" tab of the Sheet, the shelf's order first), 14 in all, at most
   2 of a brand; in a logical order (families spread along the ribbon, no brand twice side by side), the same every
   week. Before: the owner's ❤️ of the sort mode, mixed again every Monday.
   Answers [[photo url, LoveGoBuy id, brand, price in yuan, 'zoom'?], ...] — the page's PICKS format.
   Cached by Vercel's CDN for 5 min; the page keeps its own list if this fails.
============================================== */

const { loadBestSellerIds } = require('./_lib/catalog');
const men = require('../data/men.json');

const COUNT = 14, PER_BRAND = 2;
// Kept by the owner: Ralph Lauren down jacket, Prada vest (sleeveless puffer), Under Armour jacket, Gucci bag
const KEEP = ['7806024301', '7842608118', '7808945520', '7840584349'];
// Start of the best sellers row of the catalogue (js/shelves.js HEAD, Men): taken first
const HEAD = ['7806049003', '7809042066', '7839574267', '7805909525', '7924649761', '7872627482', '7808983116'];
const BRAND = { LORO: 'Loro Piana', Purple: 'Purple Brand', Hermes: 'Hermès', 'C.P Company': 'C.P. Company', Ami: 'AMI Paris' };
const ZOOM = /sneaker|running|slide|sandal|shoe|boot/i;


module.exports = async (req, res) => {
  try {
    const best = [...await loadBestSellerIds()].map(String);
    const byId = new Map(men.items.map(it => [String(it[4]), it]));   // Men only: the women's best sellers are not in it
    const bestMen = HEAD.filter(id => best.includes(id)).concat(best.filter(id => !HEAD.includes(id)))
      .filter(id => !KEEP.includes(id) && byId.has(id));
    const perBrand = new Map(), chosen = [];
    for (const id of KEEP.concat(bestMen)) {
      const it = byId.get(id);
      if (!it) continue;
      const b = BRAND[it[1]] || it[1];
      if ((perBrand.get(b) || 0) >= PER_BRAND) continue;
      perBrand.set(b, (perBrand.get(b) || 0) + 1);
      chosen.push(it);
      if (chosen.length >= COUNT) break;
    }
    // Logical order (user, 2026-12-18) instead of a new mix every Monday: a coat / jacket, then another kind of piece,
    // and so on (the coats are the most numerous: never two side by side); the other pieces go round top → bag →
    // shoes → accessory. Never the same brand side by side. Within a family: kept pieces first, then the sales order.
    const fam = it => /jacket|coat|puffer|vest|parka/i.test(it[0]) ? 'outer'
      : ZOOM.test(it[2]) ? 'shoes' : /bag|wallet|backpack|duffel/i.test(it[2] + ' ' + it[0]) ? 'bag'
      : /hat|cap|beanie|belt|scarf|sunglass|watch|jewel|necklace|bracelet|ring/i.test(it[2] + ' ' + it[0]) ? 'acc' : 'top';
    const RHYTHM = ['top', 'bag', 'shoes', 'acc'];
    const outer = chosen.filter(it => fam(it) === 'outer'), rest = chosen.filter(it => fam(it) !== 'outer');
    const others = [];
    for (let r = 0; rest.length; ) {   // the other pieces in rhythm, skipping a family that has none left
      let k = -1;
      for (let n = 0; n < RHYTHM.length && k < 0; n++) {
        const f = RHYTHM[(r + n) % RHYTHM.length];
        k = rest.findIndex(it => fam(it) === f && (!others.length || others[others.length - 1][1] !== it[1]));
        if (k >= 0) r = (r + n + 1) % RHYTHM.length;
      }
      others.push(rest.splice(k < 0 ? 0 : k, 1)[0]);
    }
    chosen.length = 0;
    while (outer.length || others.length) {
      if (outer.length) chosen.push(outer.shift());
      if (others.length) chosen.push(others.shift());
    }
    for (let i = 1; i < chosen.length; i++) {   // same brand side by side (the ribbon loops: last next to first too)
      const prev = chosen[i - 1], next = chosen[(i + 1) % chosen.length];
      if (chosen[i][1] !== prev[1]) continue;
      const j = chosen.findIndex((it, k) => k > i + 1 && fam(it) === fam(chosen[i]) && it[1] !== prev[1] && it[1] !== next[1]);
      if (j > 0) [chosen[i], chosen[j]] = [chosen[j], chosen[i]];
    }
    const out = [];
    for (const [, brand, type, cny, itemId, imageId] of chosen) {
      const b = BRAND[brand] || brand;
      const cover = men.covers && men.covers[itemId];
      const photo = cover != null ? `https://photostore.b-cdn.net/styles/${imageId}/${cover}.webp` : men.image.replace('{id}', imageId);
      out.push(ZOOM.test(type) ? [photo, itemId, b, cny, 'zoom'] : [photo, itemId, b, cny]);
    }
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400');
    return res.status(200).json(out);
  } catch (err) {
    return res.status(502).json({ error: 'Sheet unavailable' });
  }
};
