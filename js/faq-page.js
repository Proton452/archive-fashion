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
  // Every answer unrolls the same way (user 2026-12-31). In the answers with buttons, the straight moving edge looked
  // like it cut the button in two: there the edge is soft, a white fade (.faq__soft, css) rides just above it, so the
  // button shows up with the text, little by little. It melts away over the second half, then is removed
  const BTNS = '.faq-item__btn, .faq__help-btns';
  const softEdge = (a, h) => {
    const soft = document.createElement('div');
    soft.className = 'faq__soft';
    soft.setAttribute('aria-hidden', 'true');
    a.append(soft);
    soft.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], { duration: OPT.duration, fill: 'forwards' });
    const go = soft.animate([{ transform: `translateY(${-h}px)` }, { transform: 'none' }], OPT);
    go.onfinish = go.oncancel = () => soft.remove();
  };
  let before = null;
  faq.addEventListener('click', e => {
    if (!e.target.closest('.faq-item__q') || reduce.matches) return;
    // where everything is on screen right now, even in the middle of an animation (quick clicks carry on from there)
    const at = new Map([...outside, ...items].map(el => [el, top(el)]));
    const clip = list.getAnimations().length ? frame.getBoundingClientRect().bottom : list.getBoundingClientRect().bottom;
    before = { at, bottom: clip, list: top(list), open: new Set(items.filter(i => i.classList.contains('is-open'))) };
    [list, frame, ...items, ...outside, ...items.map(i => i.querySelector('.faq-item__a')), ...list.querySelectorAll('.faq__soft')].forEach(el => el.getAnimations().forEach(a => a.cancel()));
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
      const a = i.querySelector('.faq-item__a'), h = a.offsetHeight;
      if (a.querySelector(BTNS)) {   // cut 30px lower, behind the next question (white): cut right at the edge, a thin red line showed; not cut at all, it showed between two questions
        a.animate([{ clipPath: 'inset(0 0 calc(100% - 30px) 0)', opacity: 0 }, { clipPath: 'inset(0 0 -30px 0)', opacity: 1 }], OPT);
        softEdge(a, h);
      } else a.animate([{ clipPath: 'inset(0 0 100% 0)', opacity: 0 }, { clipPath: 'inset(0 0 0 0)', opacity: 1 }], OPT);
    });
  });
})();
