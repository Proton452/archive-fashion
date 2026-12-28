/* E-mail sign-up at the end of /mockup1 (« Reçois nos offres exclusives et coupons livraison par mail »,
   user 2026-12-28): the address is added to a contact list in Brevo (brevo.com) or systeme.io, from where the
   promo / coupon e-mails are sent. Nothing is stored here.
   Vercel env vars: BREVO_API_KEY (Brevo > SMTP & API > API keys) and BREVO_LIST_ID (the list's number).
   Without them the form answers 503 and the page says « Bientôt disponible ».
   Spam: a hidden field people don't see ("website") and a minimum time on the page; both look like a
   success without saving anything. */

const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Best effort against flooding (per server instance): at most 5 sign-ups per IP per hour
const seen = new Map();
function allowed(ip) {
  const now = Date.now();
  const recent = (seen.get(ip) || []).filter(t => now - t < 3600e3);
  if (recent.length >= 5) return false;
  recent.push(now); seen.set(ip, recent);
  if (seen.size > 5000) seen.clear();
  return true;
}

/* systeme.io (alternative to Brevo, user 2026-12-28): env SYSTEME_API_KEY (Profile > Settings > Public API keys)
   and optionally SYSTEME_TAG_ID (number of a tag such as « Newsletter Lovio », to send to these contacts only).
   Adding a contact and tagging it are two calls; an address already there is looked up and only tagged. */
async function toSysteme(apiKey, email, locale) {
  const H = { 'X-API-Key': apiKey, 'content-type': 'application/json', accept: 'application/json' };
  const base = 'https://api.systeme.io/api';
  let r = await fetch(base + '/contacts', { method: 'POST', headers: H,
    body: JSON.stringify(Object.assign({ email }, /^(fr|en|es|pt|de|it|nl|ar)$/.test(locale) ? { locale } : {})) });
  let id;
  if (r.status === 201 || r.ok) id = (await r.json().catch(() => ({}))).id;
  else if (r.status === 422) {   // most likely already a contact
    const f = await fetch(base + '/contacts?email=' + encodeURIComponent(email), { headers: H });
    const j = await f.json().catch(() => ({}));
    const hit = (j.items || []).find(c => String(c.email).toLowerCase() === email);
    if (!hit) throw new Error('422 ' + (await r.text().catch(() => '')).slice(0, 200));
    id = hit.id;
  } else throw new Error(r.status + ' ' + (await r.text().catch(() => '')).slice(0, 200));
  const tag = Number(process.env.SYSTEME_TAG_ID);
  if (tag && id) {
    const t = await fetch(base + '/contacts/' + id + '/tags', { method: 'POST', headers: H, body: JSON.stringify({ tagId: tag }) });
    if (!t.ok && t.status !== 422) throw new Error('tag ' + t.status);
  }
  // Language tag (user 2026-12-28: one newsletter in French, one in English for the others…): « FR »,
  // « EN »… from the site language of the visitor, created in systeme.io the first time it's needed.
  // Best effort: a failure here never fails the sign-up
  if (id) {
    try {
      const tid = await langTag(base, H, /^[a-z]{2}$/.test(locale) ? locale : 'en');
      if (tid) await fetch(base + '/contacts/' + id + '/tags', { method: 'POST', headers: H, body: JSON.stringify({ tagId: tid }) });
    } catch (e) { console.error('systeme.io lang tag', e && e.message); }
  }
}
const TAG_IDS = {};   // « FR » → id, per server instance
async function langTag(base, H, lang) {
  const name = lang.toUpperCase();   // just « FR », « EN »… (user: « Langue » adds nothing)
  if (TAG_IDS[name]) return TAG_IDS[name];
  let after = '';
  for (let page = 0; page < 10; page++) {   // list the account's tags (100 a page)
    const r = await fetch(base + '/tags?limit=100' + (after ? '&startingAfter=' + after : ''), { headers: H });
    if (!r.ok) break;
    const j = await r.json().catch(() => ({}));
    const items = j.items || [];
    items.forEach(t => { if (t && t.name) TAG_IDS[t.name] = t.id; });
    if (TAG_IDS[name] || !j.hasMore || !items.length) break;
    after = items[items.length - 1].id;
  }
  if (TAG_IDS[name]) return TAG_IDS[name];
  const c = await fetch(base + '/tags', { method: 'POST', headers: H, body: JSON.stringify({ name }) });
  if (!c.ok) throw new Error('create tag ' + c.status);
  const made = await c.json().catch(() => ({}));
  return (TAG_IDS[name] = made.id);
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }
  let body = {};
  try { body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}); } catch (e) {}

  if (body.website || Number(body.elapsed) < 1500) { res.status(200).json({ ok: true }); return; }   // bot

  const email = clean(body.email, 120).toLowerCase();
  if (!EMAIL.test(email)) { res.status(400).json({ error: 'email' }); return; }

  const sys = process.env.SYSTEME_API_KEY;
  const key = process.env.BREVO_API_KEY, list = Number(process.env.BREVO_LIST_ID);
  if (!sys && !(key && list)) { res.status(503).json({ error: 'not configured' }); return; }

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (!allowed(ip)) { res.status(429).json({ error: 'too many' }); return; }

  if (sys) {   // systeme.io wins if both are set
    try { await toSysteme(sys, email, clean(body.lang, 2).toLowerCase()); res.status(200).json({ ok: true }); }
    catch (e) { console.error('systeme.io', e && e.message); res.status(502).json({ error: 'provider' }); }
    return;
  }
  try {
    const r = await fetch('https://api.brevo.com/v3/contacts', {
      method: 'POST',
      headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
      // updateEnabled: someone already on the list just stays on it (no error, no duplicate)
      body: JSON.stringify({ email, listIds: [list], updateEnabled: true }),   // no custom attribute: Brevo refuses one that doesn't exist in the account
    });
    if (r.ok || r.status === 204) { res.status(200).json({ ok: true }); return; }
    const detail = await r.text().catch(() => '');
    console.error('Brevo', r.status, detail.slice(0, 300));
    res.status(502).json({ error: 'provider' });
  } catch (e) {
    console.error('Brevo', e && e.message);
    res.status(502).json({ error: 'provider' });
  }
};
