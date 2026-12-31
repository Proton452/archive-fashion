/* /faq: questions open as smoothly as the FAQ at the end of Men / Women (user 2026-12-31), same method as js/home-end.js:
   the answer takes its final size at once, then only what the graphics card moves cheaply is animated (transform,
   clip-path), nothing is laid out again on every frame. Here the list also has a rounded frame: its lines are a
   separate layer (.faq__frame) that slides with the bottom edge. The open / close itself stays in js/nav.js */
(function () {
  const faq = document.getElementById('faq'), list = faq && faq.querySelector('.faq__list');
  if (!list || !list.animate) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const OPT = { duration: 200, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' };
  const frame = document.createElement('div');
  frame.className = 'faq__frame';
  frame.setAttribute('aria-hidden', 'true');
  list.prepend(frame);   // first, so the last question stays :last-child (no line under it)
  list.classList.add('has-frame');
  const items = [...list.querySelectorAll('.faq-item')];
  const outside = [document.querySelector('.page-hero'), ...[...faq.querySelector('.faq__inner').children].filter(e => e !== list),
    document.querySelector('.collab-strip'), document.querySelector('footer.footer')].filter(Boolean);
  const top = el => el.getBoundingClientRect().top;
  const slide = (el, dy) => { if (Math.abs(dy) > 0.5) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], OPT); };
  // Every answer unrolls the same way (user 2026-12-31). A button inside one looked cut in two while the moving edge
  // went over it: it stays invisible until the edge is halfway across it, then fades in and is done exactly when the
  // rest is (fading in after the end felt late; the whole answer sliding down looked different from the others)
  const BTNS = '.faq-item__btn, .faq__help-btns > *';
  const bez = (a, b, u) => 3 * a * u * (1 - u) * (1 - u) + 3 * b * u * u * (1 - u) + u * u * u;
  const timeAt = part => {   // when the edge has covered this part of the answer (0 to 1), in ms, with the easing above
    let lo = 0, hi = 1;
    for (let k = 0; k < 20; k++) { const mid = (lo + hi) / 2; if (bez(0, 1, mid) < part) lo = mid; else hi = mid; }
    return bez(0.4, 0.2, lo) * OPT.duration;
  };
  let before = null;
  faq.addEventListener('click', e => {
    if (!e.target.closest('.faq-item__q') || reduce.matches) return;
    // where everything is on screen right now, even in the middle of an animation (quick clicks carry on from there)
    const at = new Map([...outside, ...items].map(el => [el, top(el)]));
    const clip = list.getAnimations().length ? frame.getBoundingClientRect().bottom : list.getBoundingClientRect().bottom;
    before = { at, bottom: clip, list: top(list), open: new Set(items.filter(i => i.classList.contains('is-open'))) };
    [list, frame, ...items, ...outside, ...items.map(i => i.querySelector('.faq-item__a')), ...list.querySelectorAll(BTNS)].forEach(el => el.getAnimations().forEach(a => a.cancel()));
  }, true);
  faq.addEventListener('click', e => {
    if (!e.target.closest('.faq-item__q') || !before) return;
    const b = before; before = null;
    const box = list.getBoundingClientRect(), after = new Map([...outside, ...items].map(el => [el, top(el)]));
    const shift = b.list - box.top;                                  // the page itself moved (closing at the very bottom)
    const grow = (box.bottom - box.top) - (b.bottom - b.list);       // how much taller the list is now
    outside.forEach(el => slide(el, b.at.get(el) - after.get(el)));
    items.forEach(el => slide(el, b.at.get(el) - after.get(el) - shift));
    slide(frame, -grow);
    if (Math.abs(grow) > 0.5 || Math.abs(shift) > 0.5) list.animate([
      { transform: `translateY(${shift}px)`, clipPath: `inset(0 0 ${grow}px 0 round 12px)` },
      { transform: 'none', clipPath: 'inset(0 0 0px 0 round 12px)' }], OPT);
    items.forEach(i => {
      if (!i.classList.contains('is-open') || b.open.has(i)) return;
      const a = i.querySelector('.faq-item__a'), box = a.getBoundingClientRect();
      const btns = [...a.querySelectorAll(BTNS)].map(el => { const r = el.getBoundingClientRect(); return [el, timeAt((r.top + r.height / 2 - box.top) / box.height)]; });
      a.animate([{ clipPath: 'inset(0 0 100% 0)', opacity: 0 }, { clipPath: 'inset(0 0 0 0)', opacity: 1 }], OPT);
      btns.forEach(([el, at]) => el.animate([{ opacity: 0 }, { opacity: 1 }], { delay: at, duration: Math.max(OPT.duration - at, 1), easing: 'ease-in-out', fill: 'backwards' }));
    });
  });
})();
