/* ─── Halo behind the page (Lovio design) ─────────────────────────────────────
   Soft colour pools (red top right, pink bottom left, a faint glow at the top)
   on the light page colour, drawn into a fixed canvas behind everything.
   Computed per pixel and dithered (±1 level of triangular noise) before rounding:
   Safari doesn't dither CSS gradients and shows faint ones as visible rings.
   Same method as ScaleLab's BackdropCanvas, tinted with the logo's colours.
   Redrawn only when the width changes or the height changes a lot (a phone's
   address bar showing / hiding must not redraw at every scroll). */
(function () {
  const BASE = [247, 245, 245];                     // --page
  const POOLS = [                                   // x, y, spread x, spread y (fractions of the screen), colour, strength
    { x: 0.96, y: 0.00, sx: 0.36, sy: 0.30, c: [235, 45, 42],   k: 0.15 },
    { x: 0.02, y: 0.80, sx: 0.32, sy: 0.30, c: [247, 121, 117], k: 0.15 },
    { x: 0.50, y: -0.05, sx: 0.34, sy: 0.12, c: [251, 72, 68],  k: 0.06 },
  ];
  // Drawn at half the CSS pixels and stretched by the browser: a soft blur needs no more, and
  // drawing it at full size (≈ 4 million pixels on a 16" Mac) blocked the page ~70 ms on every load,
  // right during the buttons' / cards' entrance (stutter on refresh). Now ≈ 15 ms, same look
  // (max 2-3 levels of 255 apart, no banding)
  const SCALE = 0.5;
  // A rubber-band pull past the top / bottom of the page (Mac trackpad, iPhone) shows a flat colour
  // (css: html background, Safari won't show more halo there). The halo's top and bottom edges
  // blend into those colours over EDGE px, so the pulled strip joins the page with no visible line
  const TOP_EDGE = [246, 223, 223], BOTTOM_EDGE = [247, 239, 238];   // same as css html / html.at-bottom
  const EDGE = 64;

  const canvas = document.createElement('canvas');
  canvas.className = 'halo-bg';
  canvas.setAttribute('aria-hidden', 'true');

  let lastW = 0, lastH = 0;
  function draw(force) {
    const vw = window.innerWidth, vh = window.innerHeight;
    if (!force && vw === lastW && Math.abs(vh - lastH) < 160) return;
    lastW = vw; lastH = vh;
    const dpr = SCALE;
    const w = Math.max(1, Math.round(vw * dpr)), h = Math.max(1, Math.round(vh * dpr));
    const H = h, e = Math.max(1, Math.round(EDGE * dpr));
    canvas.width = w; canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(w, H), d = img.data;
    // A 2D Gaussian is separable: one curve per column and one per row
    const pools = POOLS.map(p => {
      const col = new Float32Array(w), row = new Float32Array(H);
      const kx = 1 / (2 * (p.sx * w) ** 2), ky = 1 / (2 * (p.sy * h) ** 2);
      for (let x = 0; x < w; x++) col[x] = Math.exp(-((x - p.x * w) ** 2) * kx);
      for (let y = 0; y < H; y++) row[y] = p.k * Math.exp(-((y - p.y * h) ** 2) * ky);
      return { col, row, dc: [p.c[0] - BASE[0], p.c[1] - BASE[1], p.c[2] - BASE[2]] };
    });
    for (let y = 0; y < H; y++) {
      // blend toward the over-scroll colour near the top / bottom edge (smooth, 1 at the edge)
      const dt = y < e ? 1 - y / e : 0, db = y >= H - e ? 1 - (H - 1 - y) / e : 0;
      const bt = dt * dt * (3 - 2 * dt), bb = db * db * (3 - 2 * db);
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        let r = BASE[0], g = BASE[1], b = BASE[2];
        for (let k = 0; k < pools.length; k++) {
          const p = pools[k], a = p.row[y] * p.col[x];
          r += a * p.dc[0]; g += a * p.dc[1]; b += a * p.dc[2];
        }
        if (bt) { r += (TOP_EDGE[0] - r) * bt; g += (TOP_EDGE[1] - g) * bt; b += (TOP_EDGE[2] - b) * bt; }
        if (bb) { r += (BOTTOM_EDGE[0] - r) * bb; g += (BOTTOM_EDGE[1] - g) * bb; b += (BOTTOM_EDGE[2] - b) * bb; }
        const n = Math.random() + Math.random() - 1;   // same noise on the 3 channels: no coloured specks
        d[i]     = Math.min(255, Math.max(0, Math.round(r + n)));
        d[i + 1] = Math.min(255, Math.max(0, Math.round(g + n)));
        d[i + 2] = Math.min(255, Math.max(0, Math.round(b + n)));
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function start() {
    document.body.prepend(canvas);
    draw(true);
    let t;
    window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => draw(false), 200); });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);

  // Owner's test switch: ?noblur (css html.no-veil), kept for the visit. Remove once decided
  try {
    if (/[?&]noblur\b/.test(location.search)) sessionStorage.setItem('noblur', '1');
    if (/[?&]blur\b/.test(location.search)) sessionStorage.removeItem('noblur');
    if (sessionStorage.getItem('noblur')) document.documentElement.classList.add('no-veil');
  } catch (e) {}

  // Arriving through a page change (view transition): css html.vt-arrive turns off the page change's
  // cross-fade, so the page's own entrance is the one animation. Registered here because this file
  // runs before the first paint, when pagereveal fires
  window.addEventListener('pagereveal', e => {
    if (!e.viewTransition) return;
    const root = document.documentElement;
    root.classList.add('vt-arrive', 'vt-arriving');
    e.viewTransition.finished.finally(() => root.classList.remove('vt-arriving'));
  });

  // Over-scroll colour (css: html / html.at-bottom): the top or bottom edge of the halo, whichever
  // the visitor is closer to, since that's where a rubber-band pull would show it
  let bottom = null;
  function edge() {
    const doc = document.documentElement;
    const b = window.scrollY + window.innerHeight / 2 > doc.scrollHeight / 2;
    if (b !== bottom) { bottom = b; doc.classList.toggle('at-bottom', b); }
  }
  let edgeQueued = false;   // at most once per frame: reading the page height on every scroll event costs
  window.addEventListener('scroll', () => {
    if (edgeQueued) return;
    edgeQueued = true;
    requestAnimationFrame(() => { edgeQueued = false; edge(); });
  }, { passive: true });
  // not right away: this runs while the page is still being read, and measuring it then made
  // Safari lay out (and paint) the half-built page early, without its scrollbar (the top bar
  // then jumped 12 px sideways after a page change)
  window.addEventListener('load', edge);
})();
