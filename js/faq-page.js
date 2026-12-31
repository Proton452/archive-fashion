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
  // Answers with buttons: unrolled from top to bottom, the moving edge cut the button in two for a moment; making it
  // wait until the end felt late (user 2026-12-31). So the whole answer slides down in one block, at the same pace as
  // the questions below it, and comes out from under its question: its bottom (the buttons) is never cut
  const BTNS = '.faq-item__cta, .faq__help-btns';
  let before = null;
  faq.addEventListener('click', e => {
    if (!e.target.closest('.faq-item__q') || reduce.matches) return;
    // where everything is on screen right now, even in the middle of an animation (quick clicks carry on from there)
    const at = new Map([...outside, ...items].map(el => [el, top(el)]));
    const clip = list.getAnimations().length ? frame.getBoundingClientRect().bottom : list.getBoundingClientRect().bottom;
    before = { at, bottom: clip, list: top(list), open: new Set(items.filter(i => i.classList.contains('is-open'))) };
    [list, frame, ...items, ...outside, ...items.map(i => i.querySelector('.faq-item__a'))].forEach(el => el.getAnimations().forEach(a => a.cancel()));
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
      const a = i.querySelector('.faq-item__a');
      a.animate(a.querySelector(BTNS)
        ? [{ transform: `translateY(${-a.offsetHeight}px)`, clipPath: 'inset(100% 0 0 0)', opacity: 0 }, { transform: 'none', clipPath: 'inset(0 0 0 0)', opacity: 1 }]
        : [{ clipPath: 'inset(0 0 100% 0)', opacity: 0 }, { clipPath: 'inset(0 0 0 0)', opacity: 1 }], OPT);
    });
  });
})();
