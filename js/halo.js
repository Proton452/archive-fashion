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
  const MAX_DPR = 1.5;                              // a soft blur needs no more pixels

  const canvas = document.createElement('canvas');
  canvas.className = 'halo-bg';
  canvas.setAttribute('aria-hidden', 'true');

  let lastW = 0, lastH = 0;
  function draw(force) {
    const vw = window.innerWidth, vh = window.innerHeight;
    if (!force && vw === lastW && Math.abs(vh - lastH) < 160) return;
    lastW = vw; lastH = vh;
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const w = Math.max(1, Math.round(vw * dpr)), h = Math.max(1, Math.round(vh * dpr));
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(w, h), d = img.data;
    // A 2D Gaussian is separable: one curve per column and one per row
    const pools = POOLS.map(p => {
      const col = new Float32Array(w), row = new Float32Array(h);
      const kx = 1 / (2 * (p.sx * w) ** 2), ky = 1 / (2 * (p.sy * h) ** 2);
      for (let x = 0; x < w; x++) col[x] = Math.exp(-((x - p.x * w) ** 2) * kx);
      for (let y = 0; y < h; y++) row[y] = p.k * Math.exp(-((y - p.y * h) ** 2) * ky);
      return { col, row, dc: [p.c[0] - BASE[0], p.c[1] - BASE[1], p.c[2] - BASE[2]] };
    });
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        let r = BASE[0], g = BASE[1], b = BASE[2];
        for (let k = 0; k < pools.length; k++) {
          const p = pools[k], a = p.row[y] * p.col[x];
          r += a * p.dc[0]; g += a * p.dc[1]; b += a * p.dc[2];
        }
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

  // Over-scroll colour (css: html / html.at-bottom): the top or bottom edge of the halo, whichever
  // the visitor is closer to, since that's where a rubber-band pull would show it
  let bottom = null;
  function edge() {
    const doc = document.documentElement;
    const b = window.scrollY + window.innerHeight / 2 > doc.scrollHeight / 2;
    if (b !== bottom) { bottom = b; doc.classList.toggle('at-bottom', b); }
  }
  window.addEventListener('scroll', edge, { passive: true });
  edge();
})();
