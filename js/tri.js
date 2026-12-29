/* ==============================================
   Sort mode (user, 2026-12-17): the owner sorts the catalogue by hand.
   - Everyone: items liked in the "Tri" tab of the Google Sheet (/api/tri) are mixed into the first
     250 cards, more of them near the top (3 × their number if there are many), disliked ones go to the end of the clothes, like the
     dated pieces of js/season.js. The sheet's Positions still win (applied after).
   - The owner only (key saved by /tri/<key>, tri.html): two buttons on each card, ❤️ liked and
     👎 disliked (tap again = undo), written to the sheet by POST /api/tri; a pill at the bottom
     with the counts and "Quit". Nothing changes for visitors.
   Tri.load() never holds the grid back: after 3 s (or an error) → nothing.
============================================== */

const Tri = (() => {
  const TIMEOUT_MS = 3000;
  const TOP = 250;            // liked items go somewhere in the first TOP cards (more of them near the top)
  const BIAS = 1.6;           // > 1: places drawn closer to the top (user 2026-12-17: « pas forcément tous top 120, ça peut dépasser »)
  // Liked items whose place the user asked for (2026-12-29: « vers le milieu » of the liked ones, they came last):
  // 0 = first card, 1 = end of the liked ones
  const PLACED = { '7926942581': 0.38, '7809034226': 0.53, '7809028274': 0.48, '7805992893': 0.43, '7806024301': 0.58 };
  const DISLIKED_FROM = 0.7;  // disliked: in the last 30 % of the clothes
  const PAGE = /women/.test(location.pathname) ? 'women' : 'men';

  let key = null;
  try { key = localStorage.getItem('tri-key'); } catch (e) {}
  const admin = !!key;
  const state = new Map();   // id → 'like' | 'dislike' (the owner's view, updated at each tap)
  const best = new Map();    // id → true / false: best seller changed by the owner since the page loaded

  function load() {
    const ctrl  = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    // The owner skips the 30 s cache, to see the last taps after a reload
    return fetch('/api/tri' + (admin ? '?t=' + Date.now() : ''), { signal: ctrl.signal })
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then(d => {
        const t = { like: new Set((d.like || []).map(String)), dislike: new Set((d.dislike || []).map(String)) };
        t.like.forEach(id => state.set(id, 'like'));
        t.dislike.forEach(id => state.set(id, 'dislike'));
        return t;
      })
      .catch(err => { console.warn('[Lovio] Tri not loaded:', err); return { like: new Set(), dislike: new Set() }; })
      .finally(() => { clearTimeout(timer); updatePill(); });
  }

  // A number in [0, 1) fixed for a given text (FNV-1a + mix)
  function rand(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  // items: the page's order; end: where the non-fashion tail starts
  function apply(items, t, end = items.length) {
    if (!t || (!t.like.size && !t.dislike.size)) return items;
    const id = p => String(p.id || '');
    const liked = [], disliked = [], rest = [];
    let tail = 0;
    items.forEach((p, i) => {
      if (t.like.has(id(p))) liked.push(p);
      else if (t.dislike.has(id(p))) disliked.push(p);
      else { rest.push(p); if (i >= end) tail++; }
    });
    const clothes = rest.slice(0, rest.length - tail), after = rest.slice(rest.length - tail);
    // Places drawn from the item's id, not Math.random(): the same order for every visitor and on every reload,
    // in sort mode and on the public site alike (it changed on each load before, user 2026-12-17), and one more
    // ❤️ / 👎 doesn't move the others
    // Disliked: their places in the last 30 % of the clothes
    const from = Math.floor(clothes.length * DISLIKED_FROM);
    disliked.map(p => [p, rand(id(p) + ':d')]).sort((a, b) => a[1] - b[1])
      .forEach(([p, r]) => clothes.splice(from + Math.floor(r * (clothes.length - from + 1)), 0, p));
    // Liked: their places among the first TOP cards (3 × their number if there are many), more often near the top
    const room = Math.max(TOP, liked.length * 3);
    const head = clothes.splice(0, Math.max(0, room - liked.length));
    liked.map(p => [p, Math.floor((PLACED[id(p)] ?? Math.pow(rand(id(p) + ':l'), BIAS)) * room)]).sort((a, b) => a[1] - b[1])
      .forEach(([p, at]) => head.splice(Math.min(at, head.length), 0, p));
    return head.concat(clothes, after);
  }

  // ─── Owner only: buttons on the cards ───
  const HEART = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 8.25c0-2.49-2.1-4.5-4.69-4.5-1.93 0-3.6 1.13-4.31 2.73-.72-1.6-2.38-2.73-4.31-2.73C5.1 3.75 3 5.76 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z"/></svg>';
  const DOWN  = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 14V2"/><path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"/></svg>';

  const STAR  = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><path d="m12 2.8 2.84 5.76 6.36.92-4.6 4.49 1.08 6.33L12 17.31 6.32 20.3l1.08-6.33-4.6-4.49 6.36-.92Z"/></svg>';
  const isBest = (k, p) => best.has(k) ? best.get(k) : !!(p && p.isBestSeller);

  function badge(p) {
    const k = String(p.id || '');
    if (!admin || !/^\d{6,}$/.test(k)) return '';
    const s = state.get(k);
    return `<span class="tri-btns${s === 'like' ? ' is-like' : s === 'dislike' ? ' is-dis' : ''}" data-tri="${k}">` +
      `<span class="tri-btn tri-btn--like${s === 'like' ? ' is-on' : ''}" role="button" tabindex="0" aria-label="Aimé">${HEART}</span>` +
      `<span class="tri-btn tri-btn--dislike${s === 'dislike' ? ' is-on' : ''}" role="button" tabindex="0" aria-label="Pas aimé">${DOWN}</span>` +
      `<span class="tri-btn tri-btn--best${isBest(k, p) ? ' is-on' : ''}" role="button" tabindex="0" aria-label="Best seller">${STAR}</span></span>`;
  }

  function paint(k) {
    const s = state.get(k);
    document.querySelectorAll(`.tri-btns[data-tri="${k}"]`).forEach(el => {
      el.classList.toggle('is-like', s === 'like');
      el.classList.toggle('is-dis', s === 'dislike');
      el.querySelector('.tri-btn--like').classList.toggle('is-on', s === 'like');
      el.querySelector('.tri-btn--dislike').classList.toggle('is-on', s === 'dislike');
    });
    updatePill();
  }

  function note(text) {
    const pill = document.getElementById('triPill');
    if (!pill) return;
    pill.querySelector('.tri-pill__msg').textContent = text;
    clearTimeout(note.t);
    note.t = setTimeout(updatePill, 2500);
  }

  // ⭐: adds the item at the bottom of its page's column of the "Best sellers" tab, or takes it out
  function toggleBest(btn) {
    const box = btn.closest('.tri-btns');
    const k = box.dataset.tri;
    const card = box.closest('.product-card');
    const p = card && card._product;
    const was = isBest(k, p);
    best.set(k, !was);
    const paintBest = () => document.querySelectorAll(`.tri-btns[data-tri="${k}"] .tri-btn--best`).forEach(el => el.classList.toggle('is-on', best.get(k)));
    paintBest();
    note(was ? 'Retiré des best sellers' : 'Ajouté aux best sellers');
    fetch('/api/tri', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, id: k, choice: was ? 'unbest' : 'best', name: p ? (p.name || '') : '', page: PAGE }) })
      .then(r => { if (!r.ok) throw new Error(r.status); })
      .catch(err => {
        best.set(k, was);
        paintBest();
        note(String(err.message) === '403' ? 'Clé refusée : rouvre ton lien /tri/…' : 'Pas enregistré, réessaie');
      });
  }

  function choose(btn) {
    if (btn.classList.contains('tri-btn--best')) return toggleBest(btn);
    const box = btn.closest('.tri-btns');
    const k = box.dataset.tri;
    const want = btn.classList.contains('tri-btn--like') ? 'like' : 'dislike';
    const before = state.get(k);
    const choice = before === want ? 'none' : want;
    choice === 'none' ? state.delete(k) : state.set(k, choice);
    paint(k);
    const card = box.closest('.product-card');
    const name = card && card._product ? (card._product.name || '') : '';
    fetch('/api/tri', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, id: k, choice, name, page: PAGE }) })
      .then(r => { if (!r.ok) throw new Error(r.status); })
      .catch(err => {
        before ? state.set(k, before) : state.delete(k);   // not saved: back as it was
        paint(k);
        note(String(err.message) === '403' ? 'Clé refusée : rouvre ton lien /tri/…' : 'Pas enregistré, réessaie');
      });
  }

  function updatePill() {
    if (!admin) return;
    let pill = document.getElementById('triPill');
    if (!pill) {
      if (!document.body) return;
      pill = document.createElement('div');
      pill.id = 'triPill';
      pill.className = 'tri-pill';
      pill.innerHTML = '<span class="tri-pill__msg"></span><button type="button" class="tri-pill__quit">Quitter</button>';
      document.body.appendChild(pill);
      pill.querySelector('.tri-pill__quit').addEventListener('click', () => {
        try { localStorage.removeItem('tri-key'); } catch (e) {}
        location.reload();
      });
    }
    let like = 0, dislike = 0;
    state.forEach(v => v === 'like' ? like++ : dislike++);
    pill.querySelector('.tri-pill__msg').textContent = `Mode tri · ❤️ ${like} · 👎 ${dislike}`;
  }

  if (admin) {
    document.documentElement.classList.add('tri-mode');
    // Capture: before the card's own click (which would open Lovegobuy)
    const onTap = e => {
      const btn = e.target.closest && e.target.closest('.tri-btn');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.type === 'click') choose(btn);
    };
    document.addEventListener('click', onTap, true);
    document.addEventListener('keydown', e => {
      const btn = e.target.closest && e.target.closest('.tri-btn');
      if (btn && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); choose(btn); }
    }, true);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', updatePill);
    else updatePill();
  }

  // The sheet's places, for the last pass after apply(): a 👎 beats a place chosen in the Positions tab
  const pins = (all, t) => t && t.dislike.size ? all.filter(([, id]) => !t.dislike.has(String(id))) : all;

  // A card put back on the page (main.js / women.js empty the far ones): its buttons as they are now
  function sync(card) {
    const box = admin && card.querySelector('.tri-btns');
    if (!box) return;
    const k = box.dataset.tri, s = state.get(k);
    box.classList.toggle('is-like', s === 'like');
    box.classList.toggle('is-dis', s === 'dislike');
    box.querySelector('.tri-btn--like').classList.toggle('is-on', s === 'like');
    box.querySelector('.tri-btn--dislike').classList.toggle('is-on', s === 'dislike');
    box.querySelector('.tri-btn--best').classList.toggle('is-on', isBest(k, card._product));
  }

  const choice = id => state.get(String(id));   // 'like' | 'dislike' | undefined

  return { load, apply, badge, admin, pins, sync, choice };
})();
