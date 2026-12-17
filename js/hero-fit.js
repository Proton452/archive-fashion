/* ==============================================
   Men / Women title: the same size on both pages (computer, tablet)
   "Football jerseys & trending finds" (Men) is longer than "Women's fits & trending finds": on some screen widths
   (FR 1920 px, ES / PT 1440 px, IT 1728 px…) the Men title took 3 lines and the Women one 2, so the tabs, search
   and products sat ~84 px lower on Men and jumped when switching (user, 2026-12-17: « quand je change de femme et
   homme… ça baisse un peu les boutons »). The font is shrunk just enough for the LONGER of the two first lines to fit
   on one line, so both pages always get the same title, the same height, in every language.
   Loaded right after the <h1> (before the first paint), again once fonts are in, on resize and language change.
============================================== */
(function () {
  const h = document.querySelector('.hero__title');
  if (!h) return;
  const tr = s => (window.t ? t(s) : s);
  const probe = document.createElement('span');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;left:-99999px;top:0;';

  function fit() {
    h.style.fontSize = '';
    if (window.innerWidth <= 600) return;   // phones: own layout (each part on its own line), already the same on both pages
    // Room = the width the title may take, not its own width: the title and its box shrink to their text (wider on
    // Men). So: the hero's inner width, capped by the box's max-width (1150 px)
    const cs = getComputedStyle(h), size = parseFloat(cs.fontSize);
    const box = h.parentElement, bs = getComputedStyle(box), hero = box.parentElement, hs = getComputedStyle(hero);
    const px = v => parseFloat(v) || 0;
    let room = hero.clientWidth - px(hs.paddingLeft) - px(hs.paddingRight);
    if (px(bs.maxWidth) > 0) room = Math.min(room, px(bs.maxWidth));
    room -= px(bs.paddingLeft) + px(bs.paddingRight) + px(cs.marginLeft) + px(cs.marginRight) + px(cs.paddingLeft) + px(cs.paddingRight);
    if (px(cs.maxWidth) > 0) room = Math.min(room, px(cs.maxWidth));
    room *= 0.96;   // margin: the browser's line breaking is a few px less generous than this measure (seen in ES / IT)
    probe.style.font = cs.font;
    probe.style.letterSpacing = cs.letterSpacing;
    h.appendChild(probe);
    const widths = ['Football jerseys &', "Women's fits &"].map(k => {
      probe.textContent = tr(k) + ' ' + tr('trending finds');
      return probe.getBoundingClientRect().width;
    });
    probe.remove();
    const longest = Math.max.apply(null, widths);
    if (longest > room && room > 0) h.style.fontSize = Math.floor(size * room / longest * 10) / 10 + 'px';
  }

  fit();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  let timer;
  window.addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(fit, 80); });
  document.addEventListener('localechange', fit);
  window.addEventListener('load', fit);
})();
