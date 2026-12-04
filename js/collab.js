/* /collab: 2-step form (user). Step 1 = their content (platforms, profile link, views), step 2 = how
   to reach them (what interests them, email, country, message, #ad + privacy box). Each step is checked
   before going on, pointing at the first field to fix. Sent to api/collab.js (a row in the Google
   Sheet), then on to /collab/thanks. */
(function () {
  const form = document.getElementById('collabForm');
  if (!form) return;
  const steps = [...form.querySelectorAll('.collab__step')];
  const bars = [...form.querySelectorAll('.collab__progress span')];
  const t = s => (window.t || (x => x))(s);
  const opened = Date.now();
  let current = 0;

  // The site's translation leaves form fields alone: the choices of the list are translated here
  const options = [...form.querySelectorAll('option')];
  options.forEach(o => { o.dataset.en = o.textContent; });
  const translateOptions = () => options.forEach(o => { o.textContent = t(o.dataset.en); });
  translateOptions();
  document.addEventListener('localechange', translateOptions);

  const errorEl = () => steps[current].querySelector('[data-error]');
  function showError(msg, field) {
    const el = errorEl();
    el.textContent = msg;
    el.hidden = false;
    if (field) { field.classList.add('is-invalid'); field.focus({ preventScroll: true }); field.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  }
  function clearError(e) {
    const f = e.target;
    f.classList.remove('is-invalid');
    const group = f.closest('.collab__chips');
    if (group) group.classList.remove('is-invalid');
    errorEl().hidden = true;
  }
  form.addEventListener('input', clearError);
  form.addEventListener('change', clearError);

  function go(i) {
    steps[current].hidden = true;
    current = i;
    steps[i].hidden = false;
    bars.forEach((b, n) => b.classList.toggle('is-on', n <= i));
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const first = steps[i].querySelector('input:not([type=hidden]):not(.collab__trap), select, textarea');
    if (first && matchMedia('(hover: hover) and (pointer: fine)').matches) first.focus({ preventScroll: true });   // no keyboard popping up on phones
  }

  const f = form.elements;
  const checked = name => [...form.querySelectorAll(`input[name="${name}"]:checked`)].map(i => i.value);

  function checkStep(i) {
    if (i === 0) {
      if (!checked('platforms').length) {
        const g = document.getElementById('collabPlatforms');
        g.classList.add('is-invalid');
        showError(t('Choose at least one platform.'), g.querySelector('input'));
        return false;
      }
      const link = f.link.value.trim();
      if (link && !/^https?:\/\//i.test(link)) f.link.value = 'https://' + link;   // "tiktok.com/@me" is fine too
      if (!f.link.value.trim() || !f.link.checkValidity()) { showError(t('Please enter the link to your profile.'), f.link); return false; }
      if (!f.views.value) { showError(t('Please fill in all the fields.'), f.views); return false; }
      return true;
    }
    if (!checked('interest').length) {
      const g = document.getElementById('collabInterest');
      g.classList.add('is-invalid');
      showError(t('Choose what interests you.'), g.querySelector('input'));
      return false;
    }
    if (!f.email.value.trim() || !f.email.checkValidity()) { showError(t('Please enter a valid email.'), f.email); return false; }
    if (!f.country.value.trim()) { showError(t('Please fill in all the fields.'), f.country); return false; }
    if (!f.consent.checked) { showError(t('Please tick the box to send your request.'), f.consent); return false; }
    return true;
  }

  form.querySelector('[data-next]').addEventListener('click', () => { if (checkStep(0)) go(1); });
  form.querySelector('[data-back]').addEventListener('click', () => go(0));
  // Enter in a step 1 field goes to step 2 instead of sending
  form.addEventListener('keydown', e => {
    if (e.key === 'Enter' && current === 0 && e.target.tagName === 'INPUT') { e.preventDefault(); if (checkStep(0)) go(1); }
  });

  const btn = form.querySelector('button[type=submit]');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (current === 0) { if (checkStep(0)) go(1); return; }
    errorEl().hidden = true;
    if (!checkStep(1)) return;

    btn.disabled = true;
    btn.classList.add('is-sending');
    try {
      const r = await fetch('/api/collab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platforms: checked('platforms'), link: f.link.value, views: f.views.value,
          interest: checked('interest')[0], email: f.email.value, country: f.country.value,
          message: f.message.value, website: f.website.value, consent: f.consent.checked,
          elapsed: Date.now() - opened, lang: (window.I18N && I18N.lang) || 'en',
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.ok) throw new Error(data.error || 'Sending failed. Please try again in a moment.');
      if (typeof gtag === 'function') gtag('event', 'collab_request', { platforms: checked('platforms').join(' '), views: f.views.value, interest: checked('interest')[0], transport_type: 'beacon' });
      const slug = sessionStorage.getItem('partnerSlug');
      location.assign('/collab/thanks' + (slug ? '/' + slug : ''));
    } catch (err) {
      showError(t(err.message === 'Failed to fetch' ? 'Sending failed. Please try again in a moment.' : err.message));
      btn.disabled = false;
      btn.classList.remove('is-sending');
    }
  });
  // Coming back with the browser's back button: the button works again
  addEventListener('pageshow', () => { btn.disabled = false; btn.classList.remove('is-sending'); });
})();
