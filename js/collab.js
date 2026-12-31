/* /collab: 2-step form (user). Step 1 = their content (username, platforms, one link per platform, views), step 2 = how
   to reach them (email, country, message, #ad + privacy box). Each step is checked
   before going on, pointing at the first field to fix. Sent to api/collab.js (a row in the Google
   Sheet), then on to /collab/thanks. */
(function () {
  const form = document.getElementById('collabForm');
  if (!form) return;
  const steps = [...form.querySelectorAll('.collab__step')];
  const t = s => (window.t || (x => x))(s);
  const opened = Date.now();
  let current = 0;

  // Country list (user: choose, not type), names in the site's language by the browser (Intl.DisplayNames),
  // sorted for that language; the Sheet gets the English name
  const COUNTRIES = 'AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HK HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI XK KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG KP MK NO OM PK PW PS PA PG PY PE PH PL PT PR QA RE RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA KR SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW GP MQ GF YT NC PF'.split(' ');
  const countrySel = document.getElementById('collabCountry');
  const countryName = (code, lang) => { try { return new Intl.DisplayNames([lang], { type: 'region' }).of(code) || code; } catch (e) { return code; } };
  function fillCountries() {
    const lang = (window.I18N && I18N.lang) || 'en';
    const picked = countrySel.value;
    const list = COUNTRIES.map(c => [c, countryName(c, lang)]).sort((a, b) => a[1].localeCompare(b[1], lang));
    countrySel.innerHTML = '';
    countrySel.add(new Option(t('Choose'), '', true, !picked));
    countrySel.options[0].disabled = true;
    list.forEach(([c, n]) => countrySel.add(new Option(n, c, false, c === picked)));
  }
  fillCountries();
  document.addEventListener('localechange', fillCountries);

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
      if (!f.creator.value.trim()) { showError(t('Please fill in all the fields.'), f.creator); return false; }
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
    if (!f.email.value.trim() || !f.email.checkValidity()) { showError(t('Please enter a valid email.'), f.email); return false; }
    if (!f.country.value) { showError(t('Choose your country.'), f.country); return false; }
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

  // The message box grows with the text (browsers without CSS field-sizing)
  const msg = f.message;
  if (!(window.CSS && CSS.supports('field-sizing', 'content'))) {
    msg.addEventListener('input', () => {
      const y = scrollY;
      msg.style.height = 'auto';
      msg.style.height = msg.scrollHeight + msg.offsetHeight - msg.clientHeight + 'px';
      if (scrollY !== y) scrollTo({ top: y, behavior: 'instant' });
    });
  }

  const btn = form.querySelector('button[type=submit]');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (current === 0) { if (checkStep(0)) go(1); return; }
    errorEl().hidden = true;
    if (!checkStep(1)) return;

    // Visible "working" state (user, 2026-12-09: the button looked frozen): spinner + "Sending…"
    const label = btn.querySelector('span');
    const idle = label.textContent;
    const reset = () => { btn.disabled = false; btn.classList.remove('is-sending'); label.textContent = idle; btn.removeAttribute('aria-busy'); };
    btn.disabled = true;
    btn.classList.add('is-sending');
    btn.setAttribute('aria-busy', 'true');
    label.textContent = t('Sending…');
    try {
      const r = await fetch('/api/collab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: f.creator.value, platforms: checked('platforms'),
          links: Object.fromEntries(checked('platforms').map(p => [p, f['link_' + p].value])), views: checked('views')[0],
          email: f.email.value, country: countryName(f.country.value, 'en'),
          message: f.message.value, website: f.website.value, consent: f.consent.checked,
          elapsed: Date.now() - opened, lang: (window.I18N && I18N.lang) || 'en',
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.ok) throw new Error(data.error || 'Sending failed. Please try again in a moment.');
      if (typeof gtag === 'function') gtag('event', 'collab_request', { platforms: checked('platforms').join(' '), views: checked('views')[0], transport_type: 'beacon' });
      const slug = sessionStorage.getItem('partnerSlug');
      location.assign('/collab/thanks' + (slug ? '/' + slug : ''));
    } catch (err) {
      showError(t(err.message === 'Failed to fetch' ? 'Sending failed. Please try again in a moment.' : err.message));
      reset();
    }
    resetSend = reset;
  });
  let resetSend = null;
  // Coming back with the browser's back button: the button works again
  addEventListener('pageshow', () => { if (resetSend) resetSend(); else { btn.disabled = false; btn.classList.remove('is-sending'); } });
})();
