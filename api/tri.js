/* ==============================================
   Sort mode (user, 2026-12-17): the owner likes / dislikes items on the catalogue (js/tri.js).
   GET  /api/tri → { like: [ids], dislike: [ids] } from the "Tri" tab of the Google Sheet (cache 30 s).
   POST /api/tri { key, id, choice: like | dislike | none | best | unbest, name, page } → a row of the "Tri" tab
        (best / unbest: the item's link added to / taken out of its page's column of "Best sellers"), through
        the Apps Script of scripts/tri-sheet.gs (its address: Vercel env var TRI_SHEET_URL).
        { key, check: true } only checks the key.
   The key is only in the owner's link (/tri/<key>); here only its SHA-256, so the code gives nothing away.
============================================== */

const crypto = require('crypto');
const { loadTri } = require('./_lib/catalog');

const KEY_HASH = '32c8f3d885a945c0a97693b26eb4055b8a130da51979915f68532fc34d74954a';
const goodKey = k => typeof k === 'string' && k.length < 200 &&
  crypto.timingSafeEqual(crypto.createHash('sha256').update(k).digest(), Buffer.from(KEY_HASH, 'hex'));
const cell = v => String(v || '').replace(/^[=+\-@]/, "'$&").slice(0, 120);   // never a formula in the Sheet

module.exports = async (req, res) => {
  if (req.method === 'GET') {
    try {
      const tri = await loadTri();
      res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=86400');
      return res.status(200).json(tri);
    } catch (err) {
      return res.status(502).json({ error: 'Sheet unavailable' });
    }
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  let body = {};
  try { body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}); } catch (e) {}
  res.setHeader('Cache-Control', 'no-store');
  if (!goodKey(body.key)) return res.status(403).json({ error: 'forbidden' });
  const url = process.env.TRI_SHEET_URL;
  if (body.check) return res.status(200).json({ ok: true, ready: !!url });

  const id = String(body.id || '');
  const choice = ['like', 'dislike', 'none', 'best', 'unbest'].includes(body.choice) ? body.choice : null;
  if (!/^\d{6,}$/.test(id) || !choice) return res.status(400).json({ error: 'bad request' });
  if (!url) return res.status(503).json({ error: 'TRI_SHEET_URL missing' });

  const row = {
    id, choice,
    link: `https://www.lovegobuy.com/product?id=${id}&shop_type=weidian&invite_code=500EUROSOFFERED`,
    name: cell(body.name),
    page: body.page === 'women' ? 'Women' : 'Men',
    date: new Date().toISOString(),
  };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    // Apps Script answers with a redirect: follow it, then read its JSON
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(row), redirect: 'follow', signal: controller.signal });
    const out = await r.json().catch(() => ({}));
    if (!r.ok || !out.ok) throw new Error('sheet');
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(502).json({ error: 'sheet' });
  } finally {
    clearTimeout(timer);
  }
};
