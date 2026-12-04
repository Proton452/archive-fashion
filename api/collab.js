/* Collab requests from /collab (user, 2026-12-04): the form's answers become a row in a Google Sheet.
   The Sheet's Apps Script (scripts/collab-sheet.gs) is published as a web app; its address goes in the
   Vercel env var COLLAB_SHEET_URL. Nothing is stored here.
   2 steps since 2026-12-04 (user): a username, not a real name; several platforms; average views instead of followers;
   what interests them (commission / paid videos / both); one box for #ad + privacy.
   Spam: a hidden field people don't see ("website") and a minimum time on the page; both make the
   request look sent, without saving it. */

const PLATFORMS = ['TikTok', 'Instagram', 'Snapchat', 'YouTube', 'Reddit', 'X', 'Discord', 'Other'];
const VIEWS = ['< 1k', '1k – 5k', '5k – 20k', '20k – 100k', '100k +'];   // average views per video, last 30 days (sets the price better than followers; finer at the bottom, where most creators are)
const INTERESTS = ['Commission', 'Paid videos', 'Both'];

const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
// A Sheet treats text starting with = + - @ as a formula: keep it as text
const cell = v => (/^[=+\-@]/.test(v) ? "'" + v : v);

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }
  let body = {};
  try { body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}); } catch (e) {}

  if (body.website || Number(body.elapsed) < 3000) { res.status(200).json({ ok: true }); return; }   // bot

  const platforms = Array.isArray(body.platforms) ? [...new Set(body.platforms.map(p => clean(p, 20)))] : [];
  const links = body.links && typeof body.links === 'object' ? body.links : {};
  const linkList = platforms.map(p => [p, clean(links[p], 300)]);   // one link per platform ticked
  const d = {
    username:  clean(body.username, 60),
    email:     clean(body.email, 120),
    platforms: platforms.join(', '),
    views:     clean(body.views, 20),
    interest:  clean(body.interest, 20),
    country:   clean(body.country, 60),
    message:   clean(body.message, 1000),
    lang:      clean(body.lang, 5),
  };
  const ok = d.username && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email) && platforms.length && platforms.every(p => PLATFORMS.includes(p)) &&
    linkList.every(([, l]) => /^https?:\/\/\S+\.\S+/.test(l)) && VIEWS.includes(d.views) && INTERESTS.includes(d.interest) && d.country && body.consent === true;
  if (!ok) { res.status(400).json({ error: 'Please check the form.' }); return; }

  const url = process.env.COLLAB_SHEET_URL;
  if (!url) { res.status(503).json({ error: 'Sending is unavailable right now. Please try again later.' }); return; }

  const row = {
    date: new Date().toISOString(),
    username: cell(d.username), email: cell(d.email), platforms: d.platforms, links: linkList.map(([p, l]) => p + ': ' + l).join('\n'), views: d.views,
    interest: d.interest, country: cell(d.country), message: cell(d.message), lang: d.lang,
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
