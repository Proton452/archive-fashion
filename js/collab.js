/* /collab: sends the form to api/collab.js (a row in the Google Sheet), then shows "Request sent".
   Checks the fields first and points at the first one to fix. */
(function () {
  const form = document.getElementById('collabForm');
  if (!form) return;
  const done = document.getElementById('collabDone');
  const errorEl = document.getElementById('collabError');
  const btn = form.querySelector('.collab__submit');
  const t = window.t || (s => s);
  const opened = Date.now();

  // The site's translation leaves form fields alone: the choices of the lists are translated here
  const options = [...form.querySelectorAll('option')];
  options.forEach(o => { o.dataset.en = o.textContent; });
  const translateOptions = () => options.forEach(o => { o.textContent = (window.t || (s => s))(o.dataset.en); });
  translateOptions();
  document.addEventListener('localechange', translateOptions);

  function showError(msg, field) {
    errorEl.textContent = msg;
    errorEl.hidden = false;
    if (field) { field.classList.add('is-invalid'); field.focus(); }
  }
  form.addEventListener('input', e => { e.target.classList.remove('is-invalid'); errorEl.hidden = true; });
  form.addEventListener('change', e => { e.target.classList.remove('is-invalid'); errorEl.hidden = true; });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    errorEl.hidden = true;
    const f = form.elements;
    const link = f.link.value.trim();
    if (link && !/^https?:\/\//i.test(link)) f.link.value = 'https://' + link;   // "tiktok.com/@me" is fine too
    for (const name of ['name', 'email', 'platform', 'followers', 'link', 'country']) {
      const field = f[name];
      if (!field.value.trim() || !field.checkValidity()) {
        showError(t(name === 'email' ? 'Please enter a valid email.' : name === 'link' ? 'Please enter the link to your profile.' : 'Please fill in all the fields.'), field);
        return;
      }
    }
    if (!f.consent.checked) { showError(t('Please accept so we can reply to you.'), f.consent); return; }

    btn.disabled = true;
    btn.classList.add('is-sending');
    try {
      const r = await fetch('/api/collab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: f.name.value, email: f.email.value, platform: f.platform.value, followers: f.followers.value,
          link: f.link.value, country: f.country.value, message: f.message.value, website: f.website.value,
          consent: f.consent.checked, elapsed: Date.now() - opened, lang: (window.I18N && I18N.lang) || 'en',
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.ok) throw new Error(data.error || 'Sending failed. Please try again in a moment.');
      form.hidden = true;
      done.hidden = false;
      done.focus({ preventScroll: true });
      done.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (typeof gtag === 'function') gtag('event', 'collab_request', { platform: f.platform.value, followers: f.followers.value });
    } catch (err) {
      showError(t(err.message === 'Failed to fetch' ? 'Sending failed. Please try again in a moment.' : err.message));
    } finally {
      btn.disabled = false;
      btn.classList.remove('is-sending');
    }
  });
})();
