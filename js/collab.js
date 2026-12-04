/* /collab: 2-step form (user). Step 1 = their content (username, platforms, one link per platform, views), step 2 = how
   to reach them (what interests them, email, country, message, #ad + privacy box). Each step is checked
   before going on, pointing at the first field to fix. Sent to api/collab.js (a row in the Google
   Sheet), then on to /collab/thanks. */
(function () {
  const form = document.getElementById('collabForm');
  if (!form) return;
  const steps = [...form.querySelectorAll('.collab__step')];
  const t = s => (window.t || (x => x))(s);
  const opened = Date.now();
  let current = 0;

  const errorEl = () => steps[current].querySelector('[data-error]');
  function showError(msg, field) {
    const el = errorEl();
    el.textContent = msg;
    el.hidden = false;
    if (field) { field.classList.add('is-invalid'); field.focus({ preventScroll: true }); (field.closest('.collab__q') || field).scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  }
  function clearError(e) {
    const f = e.target;
    f.classList.remove('is-invalid');
    const group = f.closest('.collab__options');
    if (group) { group.classList.remove('is-invalid'); group.querySelectorAll('.is-invalid').forEach(i => i.classList.remove('is-invalid')); }
    errorEl().hidden = true;
  }
  form.addEventListener('input', clearError);
  form.addEventListener('change', clearError);

  function go(i) {
    steps[current].hidden = true;
    current = i;
    steps[i].hidden = false;
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const first = steps[i].querySelector('input:not([type=hidden]):not(.collab__trap), select, textarea');
    if (first && matchMedia('(hover: hover) and (pointer: fine)').matches) first.focus({ preventScroll: true });   // no keyboard popping up on phones
  }

  const f = form.elements;
  const checked = name => [...form.querySelectorAll(`input[name="${name}"]:checked`)].map(i => i.value);

  function checkStep(i) {
    if (i === 0) {
      if (!f.username.value.trim()) { showError(t('Please fill in all the fields.'), f.username); return false; }
      if (!checked('platforms').length) {
        const g = document.getElementById('collabPlatforms');
        g.classList.add('is-invalid');
        showError(t('Choose at least one platform.'), g.querySelector('input'));
        return false;
      }
      for (const p of checked('platforms')) {
        const input = f['link_' + p];
        const v = input.value.trim();
        if (v && !/^https?:\/\//i.test(v)) input.value = 'https://' + v;   // "tiktok.com/@me" is fine too
        if (!input.value.trim() || !input.checkValidity()) { showError(t('Please enter the link to your profile.'), input); return false; }
      }
      if (!checked('views').length) {
        const g = document.getElementById('collabViews');
        g.classList.add('is-invalid');
        showError(t('Choose your average views.'), g.querySelector('input'));
        return false;
      }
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

  // A link field for each platform ticked, in the list's order
  const linksBox = document.getElementById('collabLinks');
  function showLinks() {
    const on = checked('platforms');
    linksBox.querySelectorAll('.collab__link').forEach(row => { row.hidden = !on.includes(row.dataset.platform); });
    linksBox.hidden = !on.length;
  }
  form.addEventListener('change', e => { if (e.target.name === 'platforms') showLinks(); });
  showLinks();   // back button / restored form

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
          username: f.username.value, platforms: checked('platforms'),
          links: Object.fromEntries(checked('platforms').map(p => [p, f['link_' + p].value])), views: checked('views')[0],
          interest: checked('interest')[0], email: f.email.value, country: f.country.value,
          message: f.message.value, website: f.website.value, consent: f.consent.checked,
          elapsed: Date.now() - opened, lang: (window.I18N && I18N.lang) || 'en',
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.ok) throw new Error(data.error || 'Sending failed. Please try again in a moment.');
      if (typeof gtag === 'function') gtag('event', 'collab_request', { platforms: checked('platforms').join(' '), views: checked('views')[0], interest: checked('interest')[0], transport_type: 'beacon' });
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
