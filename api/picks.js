/* ==============================================
   Pieces of the item ribbon on /the-drop-room — GET /api/picks
   The owner's ❤️ of the sort mode ("Tri" tab, Men page), 14 per week: drawn from the item's id and the week
   number (same ribbon for everyone all week, a new mix every Monday), at most 2 of a brand.
   Answers [[photo url, LoveGoBuy id, brand, price in yuan, 'zoom'?], ...] — the page's PICKS format.
   Cached by Vercel's CDN for 5 min; the page keeps its own list if this fails.
============================================== */

const { loadTri } = require('./_lib/catalog');
const men = require('../data/men.json');

const COUNT = 14, PER_BRAND = 2;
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
    const { like } = await loadTri();
    const byId = new Map(men.items.map(it => [String(it[4]), it]));
    const week = Math.floor((Date.now() / 86400000 + 3) / 7);   // changes on Monday
    const items = [...like].map(id => byId.get(String(id))).filter(Boolean)
      .sort((a, b) => rand(a[4] + ':' + week) - rand(b[4] + ':' + week));
    const perBrand = new Map(), out = [];
    for (const [, brand, type, cny, itemId, imageId] of items) {
      const b = BRAND[brand] || brand;
      if ((perBrand.get(b) || 0) >= PER_BRAND) continue;
      perBrand.set(b, (perBrand.get(b) || 0) + 1);
      const cover = men.covers && men.covers[itemId];
      const photo = cover != null ? `https://photostore.b-cdn.net/styles/${imageId}/${cover}.webp` : men.image.replace('{id}', imageId);
      out.push(ZOOM.test(type) ? [photo, itemId, b, cny, 'zoom'] : [photo, itemId, b, cny]);
      if (out.length >= COUNT) break;
    }
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400');
    return res.status(200).json(out);
  } catch (err) {
    return res.status(502).json({ error: 'Sheet unavailable' });
  }
};
