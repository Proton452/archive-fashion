/* First item ever clicked on this device (localStorage; user: once, not every visit), 1.75 s: Lovegobuy opens through /go (go.html), a short stop that says where
   the visitor is going ("Taking you to Lovegobuy… You'll see the real photos before paying for shipping"), then
   goes on (web designer's idea; user: first click only, then straight to Lovegobuy).
   Works on every link to a Lovegobuy product (catalog cards, Photos window, chat, jersey pop-up):
   after the page's own handlers, if the click still opens the link, its address is swapped for this
   one click (same new tab, so no pop-up blocker), then put back. Ctrl / Cmd / middle clicks go
   straight to Lovegobuy. */
(function () {
  const KEY = 'lgf-go-seen';
  const seen = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return true; } };
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href*="lovegobuy.com/product"]');
    if (!a || seen()) return;
    try { localStorage.setItem(KEY, '1'); } catch (err) { return; }
    const real = a.href;
    a.href = '/go?u=' + encodeURIComponent(real);
    setTimeout(() => { a.href = real; }, 0);
  });
})();
