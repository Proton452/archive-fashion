/* ==============================================
   Items placed by hand: the "Positions" tab of the Google Sheet (a number, then the
   Lovegobuy link; Men A-B, Women C-D), served by /api/positions.
   - The chosen item takes that place in the page's order (so in "All", and first among
     its category in the other tabs).
   - The item that was there goes to a random place after the 100th — the same one at
     every visit (from its id), so it doesn't jump around.
   - Every other item of the first 100 places keeps its exact place (a hand-placed item
     that came from there leaves a hole, filled by the next item after the 100th); after
     that, every other item keeps its order.
   Positions.load() never holds the grid back: after 3 s (or an error) → none.
============================================== */

const Positions = (() => {
  const TIMEOUT_MS = 3000;
  const PUSHED_AFTER = 100;

  function load() {
    const ctrl  = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    return fetch('/api/positions', { signal: ctrl.signal })
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .catch(err => { console.warn('[Lovegobuy Finds] Positions not loaded:', err); return []; })
      .finally(() => clearTimeout(timer));
  }

  // Same number for the same id at every visit
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return h >>> 0;
  }

  // items: the page's order. end: where the non-fashion tail starts (pushed items stay before it)
  // keep: ids that are never sent away when a hand-placed item takes their place (❤️ of the sort mode,
  // js/tri.js): they just move to the next free place instead
  function apply(items, pins, end = items.length, keep = null) {
    const byId = new Map(items.map(p => [String(p.id), p]));
    const usedPos = new Set(), usedId = new Set();
    const wanted = [];
    for (const [pos, id] of pins) {   // a position or an item listed twice: the first line wins
      const p = byId.get(String(id));
      if (!p || pos > items.length || usedPos.has(pos) || usedId.has(p)) continue;
      usedPos.add(pos);
      usedId.add(p);
      wanted.push([pos, p]);
    }
    if (!wanted.length) return items;

    // The items that held those places (unless they are placed by hand themselves)
    const pushed = new Set(wanted.map(([pos]) => items[pos - 1]).filter(p => p && !usedId.has(p) && !(keep && keep.has(String(p.id)))));

    // Chosen places first, then the untouched items of the first 100 places keep theirs:
    // an item placed by hand that came from up there leaves a hole, but nothing moves up
    const out = new Array(items.length);
    wanted.forEach(([pos, p]) => { out[pos - 1] = p; });
    items.slice(0, PUSHED_AFTER).forEach((p, i) => {
      if (!out[i] && !usedId.has(p) && !pushed.has(p)) out[i] = p;
    });
    const kept = new Set(out);
    const rest = items.filter(p => !usedId.has(p) && !pushed.has(p) && !kept.has(p));

    // Holes of the first 100 places take the next items in rest, so pushed items go after them
    let holes = 0;
    for (let i = 0; i < Math.min(PUSHED_AFTER, out.length); i++) if (!out[i]) holes++;
    const tail = items.slice(end).filter(p => !usedId.has(p) && !pushed.has(p) && !kept.has(p)).length;   // non-fashion end: pushed items stay before it
    const last = Math.max(holes, rest.length - tail);
    for (const p of pushed) rest.splice(holes + hash(String(p.id)) % (last - holes + 1), 0, p);

    // Everything else fills the free places in order
    let j = 0;
    for (let i = 0; i < out.length; i++) if (!out[i]) out[i] = rest[j++];
    return out;
  }

  // Two items that trade places, asked by the user (2026-12-29: Prada America's Cup <-> Prada Quilted Jacket). Done on the
  // finished order, so nothing else moves. An item placed by hand in the sheet keeps the sheet's place (no trade)
  const SWAPS = [['7808934986', '7839578263']];
  function swap(items, pins) {
    const pinned = new Set(pins.map(([, id]) => String(id)));
    const out = items.slice();
    for (const [a, b] of SWAPS) {
      if (pinned.has(a) || pinned.has(b)) continue;
      const i = out.findIndex(p => String(p.id) === a), j = out.findIndex(p => String(p.id) === b);
      if (i >= 0 && j >= 0) [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  return { load, apply, swap };
})();
