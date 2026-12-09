/* Sign-up buttons (hero "Sign up / Up to 500€…" on Men / Women + the "3 steps" card): a light sheen
   crosses the red button once on arrival, then every ~6 s (user wanted something to draw the eye;
   an "explosion" was turned down: it looked like a scam ad and clashed with the calm iOS style).
   The animation only runs while the button is on screen (class .is-shining), so it costs nothing
   while scrolling the catalog; it restarts, so the sheen passes again when the button comes back.
   Off with "reduce motion" (css/style.css). GA: compare click_signup before / after 2026-12-09. */
(function () {
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => e.target.classList.toggle('is-shining', e.isIntersecting));
  });
  window.Shine = { observe: el => io.observe(el) };
  document.querySelectorAll('.hero__ctas .btn--two').forEach(el => io.observe(el));
})();
