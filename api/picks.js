/* ==============================================
   Pieces of the item ribbon on /the-drop-room — GET /api/picks
   Since 2026-12-18 (user): 4 pieces kept by the owner (Ralph Lauren down jacket, Prada sleeveless puffer, Under Armour
   jacket, Gucci bag) + the Men best sellers ("Best sellers" tab of the Sheet, the shelf's order first), 14 in all, at most
   2 of a brand; mixed again every Monday (drawn from the item's id and the week number, same ribbon for everyone all
   week). Before: the owner's ❤️ of the sort mode.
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

function rand(str) {   // a number in [0, 1) fixed for a given text
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

module.exports = async (req, res) => {
  try {
    const best = [...await loadBestSellerIds()].map(String);
    const byId = new Map(men.items.map(it => [String(it[4]), it]));   // Men only: the women's best sellers are not in it
    const week = Math.floor((Date.now() / 86400000 + 3) / 7);   // changes on Monday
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
    chosen.sort((a, b) => rand(a[4] + ':' + week) - rand(b[4] + ':' + week));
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
