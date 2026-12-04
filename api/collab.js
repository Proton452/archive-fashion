/* Collab requests from /collab (user, 2026-12-04): the form's answers become a row in a Google Sheet.
   The Sheet's Apps Script (scripts/collab-sheet.gs) is published as a web app; its address goes in the
   Vercel env var COLLAB_SHEET_URL. Nothing is stored here.
   Spam: a hidden field people don't see ("website") and a minimum time on the page; both make the
   request look sent, without saving it. */

const PLATFORMS = ['TikTok', 'Instagram', 'YouTube', 'Twitch', 'Other'];
const FOLLOWERS = ['< 1k', '1k – 10k', '10k – 50k', '50k – 100k', '100k +'];

const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
// A Sheet treats text starting with = + - @ as a formula: keep it as text
const cell = v => (/^[=+\-@]/.test(v) ? "'" + v : v);

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }
  let body = {};
  try { body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}); } catch (e) {}

  if (body.website || Number(body.elapsed) < 3000) { res.status(200).json({ ok: true }); return; }   // bot

  const d = {
    name:      clean(body.name, 80),
    email:     clean(body.email, 120),
    platform:  clean(body.platform, 20),
    link:      clean(body.link, 300),
    followers: clean(body.followers, 20),
    country:   clean(body.country, 60),
    message:   clean(body.message, 1000),
    lang:      clean(body.lang, 5),
  };
  const ok = d.name && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email) && PLATFORMS.includes(d.platform) &&
    /^https?:\/\/\S+\.\S+/.test(d.link) && FOLLOWERS.includes(d.followers) && d.country && body.consent === true;
  if (!ok) { res.status(400).json({ error: 'Please check the form.' }); return; }

  const url = process.env.COLLAB_SHEET_URL;
  if (!url) { res.status(503).json({ error: 'Sending is unavailable right now. Please try again later.' }); return; }

  const row = {
    date: new Date().toISOString(),
    name: cell(d.name), email: cell(d.email), platform: d.platform, link: cell(d.link),
    followers: d.followers, country: cell(d.country), message: cell(d.message), lang: d.lang,
  };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    // Apps Script answers with a redirect: follow it, then read its JSON
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(row), redirect: 'follow', signal: controller.signal });
    const out = await r.json().catch(() => ({}));
    if (!r.ok || !out.ok) throw new Error('sheet');
    res.status(200).json({ ok: true });
  } catch (e) {
    res.status(502).json({ error: 'Sending failed. Please try again in a moment.' });
  } finally {
    clearTimeout(timer);
  }
};
