/* ==============================================
   Lovio chat assistant — floating bubble on every page.
   Talks to /api/chat. Conversation kept in sessionStorage so it
   survives page changes. Product / sign-up links get the partner
   invite code when the visitor came through a creator link.
============================================== */

(function () {
  const ARROW_SVG = '<svg class="btn-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9.5M8.5 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';   // drawn arrow after a button's text (was a → character in the text)
  const STORE_KEY  = 'lgf-chat';
  const MAX_USER_MESSAGES = 20;
  const SIGNUP_URL  = 'https://www.lovegobuy.com/login/signup/?invite_code=500EUROSOFFERED';
  const DISCORD_URL = 'https://discord.gg/5EhjDVZ2x7';
  // Texts follow the site language (js/i18n.js) and are re-read on each render,
  // so a language switch updates the open chat without a reload
  // Assistants' names (user): a new one "joins" when the visitor writes after 20 minutes without
  // messages. Full name in the header and the "joined" line, first name elsewhere. "Lovio assistant"
  // always shows under the name, and the assistant says it's an AI if asked (api/chat.js)
  const AGENTS = [   // mixed origins for a site in 7 languages (user); none of the reviewers' names
    { first: 'Philippe', full: 'Philippe R.', ar: 'فيليب ر.', arFirst: 'فيليب' },
    { first: 'Zalya',    full: 'Zalya H.',    ar: 'زاليا ه.', arFirst: 'زاليا', f: true },
    { first: 'Marco',    full: 'Marco B.',    ar: 'ماركو ب.', arFirst: 'ماركو' },
    { first: 'Elena',    full: 'Elena V.',    ar: 'إيلينا ف.', arFirst: 'إيلينا', f: true },
    { first: 'Jonas',    full: 'Jonas K.',    ar: 'يوناس ك.', arFirst: 'يوناس' },
    { first: 'Amira',    full: 'Amira S.',    ar: 'أميرة س.', arFirst: 'أميرة', f: true },
    { first: 'Diego',    full: 'Diego M.',    ar: 'دييغو م.', arFirst: 'دييغو' },
    { first: 'Nina',     full: 'Nina D.',     ar: 'نينا د.', arFirst: 'نينا', f: true },
    { first: 'Omar',     full: 'Omar H.',     ar: 'عمر ه.', arFirst: 'عمر' },
    { first: 'Sara',     full: 'Sara L.',     ar: 'سارة ل.', arFirst: 'سارة', f: true },
    // names that read the same in every language (user)
    { first: 'Adam',     full: 'Adam K.',     ar: 'آدم ك.', arFirst: 'آدم' },
    { first: 'Emma',     full: 'Emma M.',     ar: 'إيما م.', arFirst: 'إيما', f: true },
    { first: 'Noah',     full: 'Noah S.',     ar: 'نوح س.', arFirst: 'نوح' },
    { first: 'Mia',      full: 'Mia B.',      ar: 'ميا ب.', arFirst: 'ميا', f: true },
    { first: 'Alex',     full: 'Alex V.',     ar: 'أليكس ف.', arFirst: 'أليكس' },
  ];
  const AGENT_KEY = 'lgf-chat-agent';
  const AGENT_MS = 20 * 60 * 1000;
  let agentState = null;   // { i, at }: who answers and when the last message was
  try { agentState = JSON.parse(localStorage.getItem(AGENT_KEY) || 'null'); } catch (e) {}
  let nextAgent = null;    // picked ahead (sent to the API before its "joined" line shows)
  const agentFresh = () => agentState && AGENTS[agentState.i] && Date.now() - agentState.at < AGENT_MS;
  function agentNow() {
    if (agentFresh()) return agentState.i;
    if (nextAgent == null) {
      const prev = agentState ? agentState.i : -1;
      do { nextAgent = Math.floor(Math.random() * AGENTS.length); } while (nextAgent === prev);
    }
    return nextAgent;
  }
  // After 20 minutes without messages, the conversation ends with "X left the chat" (seen when the chat
  // is opened again); the next message brings a new assistant in
  function markLeft() {
    const last = state.messages[state.messages.length - 1];
    if (!state.messages.length || !agentState || agentFresh() || (last && last.role === 'event' && last.kind === 'leave')) return false;
    state.messages.push({ role: 'event', kind: 'leave', agent: agentState.i });
    save();
    return true;
  }
  // Who is in the chat: the last join / leave line is a join, less than 20 minutes ago
  function agentHere() {
    for (let k = state.messages.length - 1; k >= 0; k--) {
      const m = state.messages[k];
      if (m.role !== 'event') continue;
      return m.kind === 'leave' || !AGENTS[m.agent] || !agentFresh() ? null : m.agent;
    }
    return null;
  }
  function touchAgent(i) {
    agentState = { i, at: Date.now() };
    nextAgent = null;
    try { localStorage.setItem(AGENT_KEY, JSON.stringify(agentState)); } catch (e) {}
  }
  const isAr = () => window.I18N && I18N.lang === 'ar';
  const fullName = i => (isAr() ? AGENTS[i].ar : AGENTS[i].full);
  const firstName = i => (isAr() ? AGENTS[i].arFirst : AGENTS[i].first);
  // Text with {name}; a feminine version under "<key> (f)" where the language needs one
  function tn(key, i, name) {
    let v = AGENTS[i].f ? t(key + ' (f)') : key;
    if (v === key + ' (f)' || !AGENTS[i].f) v = t(key);
    return v.split('{name}').join(name);
  }
  // First answer of a conversation: "Philippe R. joined the chat", then a greeting for the time of day
  // ("Bonsoir, je suis Philippe, l'assistant Lovio."), then the answer (user)
  const HELLO = {   // [morning, afternoon, evening] and the hours they start
    en: [['Good morning', 'Good afternoon', 'Good evening'], [12, 18]],
    fr: [['Bonjour', 'Bonjour', 'Bonsoir'], [12, 18]],
    es: [['Buenos días', 'Buenas tardes', 'Buenas noches'], [13, 20]],
    pt: [['Bom dia', 'Boa tarde', 'Boa noite'], [12, 19]],
    de: [['Guten Morgen', 'Guten Tag', 'Guten Abend'], [11, 18]],
    it: [['Buongiorno', 'Buongiorno', 'Buonasera'], [13, 17]],
    nl: [['Goedemorgen', 'Goedemiddag', 'Goedenavond'], [12, 18]],
    ar: [['صباح الخير', 'مساء الخير', 'مساء الخير'], [12, 18]],
    ja: [['おはようございます', 'こんにちは', 'こんばんは'], [11, 18]],
    ko: [['안녕하세요', '안녕하세요', '안녕하세요'], [12, 18]],
  };
  function greeting(i) {
    const [words, [noon, eve]] = HELLO[(window.I18N && I18N.lang) || 'en'] || HELLO.en;
    const h = new Date().getHours();
    const w = h >= 4 && h < noon ? words[0] : h >= noon && h < eve ? words[1] : words[2];
    return w + tn(", I'm {name}, the Lovio assistant.", i, firstName(i));
  }
  let greetBlock = null;   // set while the first answer of a conversation is on its way
  const welcomeText = () => t("Hi! I can help you find items, explain how to order, or track your package. Ask me in any language.");
  // Big one-tap questions on the empty chat: the things people get stuck on
  const suggestions = () => [t('How do I order?'), t('How do I get the 500€ coupons?'), t('Is the quality good?')];
  const placeholder = () => t('Ask your question…');

  // ─── State ────────────────────────────────────
  let state = { open: false, messages: [] };
  try { state = Object.assign(state, JSON.parse(sessionStorage.getItem(STORE_KEY) || '{}')); } catch (e) {}
  // The conversation is also kept 24 h on the device (user): someone who closes the tab, or comes back
  // from Lovegobuy in a new one, finds it again. Whether the window is open stays per tab
  const HISTORY_KEY = 'lgf-chat-history';
  const HISTORY_MS = 24 * 60 * 60 * 1000;
  if (!state.messages.length) {
    try {
      const h = JSON.parse(localStorage.getItem(HISTORY_KEY) || 'null');
      if (h && Date.now() - h.savedAt < HISTORY_MS && Array.isArray(h.messages)) state.messages = h.messages;
      else localStorage.removeItem(HISTORY_KEY);
    } catch (e) {}
  }
  let sending = false;

  function save() {
    try { sessionStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
    try {
      if (state.messages.length) localStorage.setItem(HISTORY_KEY, JSON.stringify({ messages: state.messages, savedAt: Date.now() }));
      else localStorage.removeItem(HISTORY_KEY);   // "new chat" clears it here too
    } catch (e) {}
  }

  function track(name, params) {
    if (typeof gtag === 'function') gtag('event', name, params || {});
  }

  function withPartnerCode(url) {
    // A product link without the invite code (pasted that way in the Google Sheet) still gets it
    if (/lovegobuy\.com\/product/.test(url) && !/[?&]invite_code=/.test(url)) url += (url.includes('?') ? '&' : '?') + 'invite_code=500EUROSOFFERED';
    const code = window.PARTNER_CODE;
    return code ? url.replace(/invite_code=[^&\s]+/, 'invite_code=' + code) : url;
  }

  // ─── DOM helpers ──────────────────────────────
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  // Inline text → safe nodes, with **bold**
  function inline(text) {
    const frag = document.createDocumentFragment();
    text.split(/(\*\*[^*]+\*\*)/).forEach(chunk => {
      if (/^\*\*[^*]+\*\*$/.test(chunk)) frag.append(el('strong', '', chunk.slice(2, -2)));
      else if (chunk) frag.append(document.createTextNode(chunk));
    });
    return frag;
  }

  // Plain text → paragraphs and real lists ("* item", "- item", "1. item")
  function richText(text) {
    const frag = document.createDocumentFragment();
    let list = null, listType = '', para = null;

    text.split('\n').forEach(line => {
      const bullet  = line.match(/^\s*[-*•]\s+(.*)$/);
      const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
      const item = bullet || numbered;

      if (item) {
        const type = bullet ? 'ul' : 'ol';
        if (!list || listType !== type) {
          list = el(type, 'chat-list');
          // Keep the model's numbering if a list resumes after a button or card
          if (numbered && +numbered[0].match(/\d+/)[0] > 1) list.start = +numbered[0].match(/\d+/)[0];
          listType = type;
          frag.append(list);
        }
        const li = el('li');
        li.append(inline(item[1]));
        list.append(li);
        para = null;
        return;
      }

      list = null;
      if (!line.trim()) { para = null; return; }
      if (para) para.append(document.createElement('br'));
      else { para = el('p', 'chat-p'); frag.append(para); }
      para.append(inline(line));
    });
    return frag;
  }

  // Round button, icon only (user: the "AI assistant" pill took too much room on phones): a filled
  // white speech bubble with text lines, on the logo's black
  const ICON_CHAT  = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M21 11.5a8.5 8 0 0 1-12.3 7.2L3.5 20l1.2-4.3A8.5 8 0 1 1 21 11.5z" fill="#fff"/><path d="M8.2 9h7.6M8.2 12h7.6M8.2 15h4.6" stroke="#241B19" stroke-width="1.7" stroke-linecap="round"/></svg>';
  const ICON_CLOSE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  // Default profile picture (Instagram-style silhouette, tinted green in CSS)
  // Assistant picture: the chat button's speech bubble (white, with lines) on the same translucent black
  const AVATAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.5 8 0 0 1-12.3 7.2L3.5 20l1.2-4.3A8.5 8 0 1 1 21 11.5z" fill="#fff"/><path d="M8.2 9h7.6M8.2 12h7.6M8.2 15h4.6" stroke="#241B19" stroke-width="1.7" stroke-linecap="round"/></svg>';
  const ICON_RESET = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>';
  const ICON_SEND  = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  // ─── Build UI ─────────────────────────────────
  const bubble = el('button', 'chat-bubble');
  bubble.type = 'button';
  bubble.innerHTML = ICON_CHAT;

  const panel = el('section', 'chat-panel');
  panel.setAttribute('role', 'dialog');
  panel.hidden = true;

  const header = el('header', 'chat-panel__header');
  const avatar = el('span', 'chat-avatar chat-avatar--header');
  avatar.innerHTML = AVATAR;
  const titleWrap = el('div', 'chat-panel__titles');
  const titleEl = el('p', 'chat-panel__title');
  const subtitleEl = el('p', 'chat-panel__subtitle');
  titleWrap.append(titleEl, subtitleEl);
  // Icon only, so the title fits on one line
  const resetBtn = el('button', 'chat-panel__reset');
  resetBtn.type = 'button';
  resetBtn.innerHTML = ICON_RESET;
  const closeBtn = el('button', 'chat-panel__close');
  closeBtn.type = 'button';
  closeBtn.innerHTML = ICON_CLOSE;
  header.append(avatar, titleWrap, resetBtn, closeBtn);

  const list = el('div', 'chat-panel__messages');
  list.setAttribute('aria-live', 'polite');

  const form = el('form', 'chat-panel__form');
  // Grows with the text (up to a few lines, then scrolls) so a long message stays readable
  const input = el('textarea', 'chat-panel__input');
  input.rows = 1;
  input.maxLength = 500;
  input.autocomplete = 'off';
  const INPUT_MAX_H = 120;
  function fitInput() {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight + 2, INPUT_MAX_H) + 'px';
    input.style.overflowY = input.scrollHeight + 2 > INPUT_MAX_H ? 'auto' : 'hidden';
  }
  input.addEventListener('input', fitInput);
  // Enter sends, Shift+Enter goes to a new line
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      form.requestSubmit ? form.requestSubmit() : send(input.value);
    }
  });
  const sendBtn = el('button', 'chat-panel__send');
  sendBtn.type = 'submit';
  sendBtn.innerHTML = ICON_SEND;

  // Fixed labels of the chat UI, in the site language
  function applyTexts() {
    bubble.setAttribute('aria-label', t('Open chat assistant'));
    bubble.title = t('Lovio assistant');   // the name shows on hover (computers)
    panel.setAttribute('aria-label', t('Lovio assistant'));
    // The assistant is called Philippe (user); "Lovio assistant" stays under the name: an assistant,
    // not a person (the EU AI Act asks that people know they're talking to an AI)
    // Nobody's name before someone joins (user): "Lovio assistant" until the "X joined the chat" line,
    // and again after "X left the chat"
    const ag = agentHere();
    titleEl.textContent = ag == null ? t('Lovio assistant') : fullName(ag);
    subtitleEl.textContent = (ag == null ? '' : tn('Lovio assistant', ag, '') + ' · ') + t('Online');
    resetBtn.title = t('New chat');
    resetBtn.setAttribute('aria-label', t('New chat'));
    closeBtn.setAttribute('aria-label', t('Close chat'));
    input.setAttribute('aria-label', t('Your message'));
    sendBtn.setAttribute('aria-label', t('Send'));
  }
  applyTexts();
  form.append(input, sendBtn);

  panel.append(header, list, form);
  const backdrop = el('div', 'chat-backdrop');
  backdrop.hidden = true;

  document.body.append(bubble, backdrop, panel);

  // ─── Rendering ────────────────────────────────
  function productCard(p) {
    const a = el('a', 'chat-product');
    a.href = withPartnerCode(p.link);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    const img = el('img', 'chat-product__img');
    img.src = p.image;
    img.alt = '';
    img.loading = 'lazy';
    const info = el('span', 'chat-product__info');
    info.append(el('span', 'chat-product__name', p.name), el('span', 'chat-product__price', p.cny != null ? Prices.format(p.cny) : p.price));
    const arrow = el('span', 'chat-product__arrow');
    arrow.innerHTML = ARROW_SVG;
    a.append(img, info, arrow);
    a.addEventListener('click', () => {
      a.href = withPartnerCode(p.link);
      track('chat_product_click', { item_name: p.name });
    });
    return a;
  }

  const BUTTON_LABELS = {   // English; shown through t()
    signup:  'Create my account (500€ in shipping coupons)',
    discord: 'Ask on Discord',
    howto:   'See the full ordering guide',
    faq:     'Read the FAQ',
    collab:  'Apply to collab',
  };

  // Site pages keep the creator slug (/faq/football) like the rest of the site
  function sitePath(page) {
    let slug = null;
    try { slug = sessionStorage.getItem('partnerSlug'); } catch (e) {}
    return '/' + page + (slug ? '/' + slug : '');
  }

  function actionButton(kind) {
    const a = el('a', 'chat-action chat-action--' + kind, t(BUTTON_LABELS[kind]));
    if (kind === 'signup') a.insertAdjacentHTML('beforeend', ARROW_SVG);
    if (kind === 'faq' || kind === 'howto' || kind === 'collab') {
      a.href = sitePath(kind === 'faq' ? 'faq' : kind === 'collab' ? 'collab' : 'how-to-order');
      a.addEventListener('click', () => track('chat_page_link', { page: kind }));
      return a;
    }
    a.href = kind === 'signup' ? withPartnerCode(SIGNUP_URL) : DISCORD_URL;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.addEventListener('click', () => {
      if (kind === 'signup') a.href = withPartnerCode(SIGNUP_URL);
      track(kind === 'signup' ? 'click_signup' : 'click_discord', { click_source: 'chat' });
    });
    return a;
  }

  // Messages are rendered as ordered blocks so cards and buttons appear
  // exactly where the assistant mentions them
  function blocksOf(m) {
    if (m.blocks) return m.blocks;
    const blocks = [];                       // older saved messages
    if (m.text) blocks.push({ type: 'text', text: m.text });
    if (m.products && m.products.length) blocks.push({ type: 'products', items: m.products });
    (m.buttons || []).forEach(kind => blocks.push({ type: 'button', kind }));
    return blocks;
  }

  function blockEl(b, role) {
    if (b.type === 'text') {
      const bubbleEl = el('div', 'chat-msg__bubble');
      bubbleEl.append(role === 'user' ? document.createTextNode(b.text) : richText(b.text));
      return bubbleEl;
    }
    if (b.type === 'products' && b.items && b.items.length) {
      const wrap = el('div', 'chat-msg__products');
      b.items.forEach(p => wrap.append(productCard(p)));
      return wrap;
    }
    if (b.type === 'suggestions') return document.createComment('');   // shown under the last answer, see render()
    if (b.type === 'button' && BUTTON_LABELS[b.kind]) {
      const wrap = el('div', 'chat-msg__actions');
      wrap.append(actionButton(b.kind));
      return wrap;
    }
    return document.createComment('');   // unknown block: keeps the indexes aligned
  }

  function renderMessage(m) {
    if (m.role === 'event') { const i = AGENTS[m.agent] ? m.agent : 0; return el('div', 'chat-event', tn(m.kind === 'leave' ? '{name} left the chat' : '{name} joined the chat', i, fullName(i))); }
    const row = el('div', 'chat-msg chat-msg--' + (m.role === 'user' ? 'user' : 'bot') + (m.error ? ' chat-msg--error' : ''));
    blocksOf(m).forEach(b => row.append(blockEl(b, m.role)));
    return row;
  }

  // Reply being streamed (api/chat.js): updated in place as it grows, so the
  // text already shown and the product photos don't flash on every piece
  let live = null;   // { row, keys: [] }

  // Feels like a person answering (user): after a question nothing shows for a moment (Lovio "reads"),
  // then "Lovio is typing…" for at least a little while, then the reply. The answer is still fetched
  // straight away in the background; what arrives early just waits for its turn
  const READ_MS = 1000;        // pause before "typing" appears
  const TYPING_MIN_MS = 1200;  // "typing" stays at least this long before the first words show
  let phase = null;            // 'reading' → 'typing' → 'live' while sending
  let pendingBlocks = null;    // reply pieces that arrived before their turn
  let releaseAt = 0;
  const phaseTimers = [];
  const SEEN_MS = 600;         // "Read" appears under the question during the pause (iMessage style)
  let seen = true;             // the latest question has been "read"
  let justSeen = false;        // fade "Read" in only on the render that shows it first
  let joinPending = null;       // index of the assistant joining, until its line is shown
  function pushJoin() { if (joinPending != null) { state.messages.push({ role: 'event', agent: joinPending }); joinPending = null; applyTexts(); } }
  const JOIN_MS = 700;          // first message: "Philippe R. joined the chat" shows after this, the rest follows
  function startPhases(join) {
    const d = join ? JOIN_MS + 500 : 0;
    seen = false;
    if (join) phaseTimers.push(setTimeout(() => { pushJoin(); save(); render(); }, JOIN_MS));
    phaseTimers.push(setTimeout(() => { seen = true; justSeen = true; render(); justSeen = false; }, SEEN_MS + d));
    phase = 'reading';
    pendingBlocks = null;
    releaseAt = Date.now() + READ_MS + TYPING_MIN_MS + d;
    phaseTimers.push(setTimeout(() => { if (phase === 'reading') { phase = 'typing'; render(); } }, READ_MS + d));
    phaseTimers.push(setTimeout(() => {
      if (!sending) return;
      phase = 'live';
      if (pendingBlocks) { const bl = pendingBlocks; pendingBlocks = null; updateLive(greetBlock ? bl.slice(1) : bl); }
    }, READ_MS + TYPING_MIN_MS + d));
  }
  function stopPhases() { phaseTimers.splice(0).forEach(clearTimeout); phase = null; pendingBlocks = null; seen = true; }
  const replyTurn = () => new Promise(done => setTimeout(done, Math.max(0, releaseAt - Date.now())));

  // Several messages in one reply arrive one after the other, like a person sending them: the next
  // bubble waits a moment with "Lovio is typing…" under the previous one; a product card or a button
  // follows its text quickly. A block is complete once the next one exists, so pacing never cuts text
  const NEXT_BUBBLE_MS = 1100, NEXT_ITEM_MS = 350;
  // After "Hello, I'm Philippe, the Lovio assistant." a real pause (nothing), then "typing…", then the
  // answer: it came right after the greeting (user). Long answers stay quick: real assistants paste them
  const GREET_PAUSE_MS = 1300, AFTER_GREET_TYPING_MS = 1700;
  let greetPaused = false;
  let liveTarget = [];   // every block received so far
  let liveShown = 0;     // how many are on screen
  let paceTimer = null;
  let waitingNext = false;
  let paceWaiters = [];
  function updateLive(blocks) {
    if (greetBlock) blocks = [greetBlock].concat(blocks);
    if (phase !== 'live') { pendingBlocks = blocks; return; }   // not its turn yet
    liveTarget = blocks;
    if (!liveShown && blocks.length) liveShown = 1;
    renderLive(liveTarget.slice(0, liveShown));
    pace();
  }
  function pace() {
    if (paceTimer) return;
    if (liveShown >= liveTarget.length) { paceWaiters.splice(0).forEach(f => f()); return; }
    const nextIsText = liveTarget[liveShown].type === 'text';
    const afterGreet = greetBlock && liveShown === 1 && nextIsText;
    if (afterGreet && !greetPaused) {   // quiet moment after the greeting, no "typing…" yet
      greetPaused = true;
      paceTimer = setTimeout(() => { paceTimer = null; pace(); }, GREET_PAUSE_MS);
      return;
    }
    if (nextIsText && !waitingNext) { waitingNext = true; render(); }   // "typing…" under the last bubble
    paceTimer = setTimeout(() => {
      paceTimer = null;
      liveShown++;
      const wasWaiting = waitingNext;
      waitingNext = false;
      renderLive(liveTarget.slice(0, liveShown));
      if (wasWaiting) render();
      pace();
    }, afterGreet ? AFTER_GREET_TYPING_MS : nextIsText ? NEXT_BUBBLE_MS : NEXT_ITEM_MS);
  }
  const paceDone = () => new Promise(done => { if (!paceTimer && liveShown >= liveTarget.length) done(); else paceWaiters.push(done); });
  function resetPace() { clearTimeout(paceTimer); paceTimer = null; greetPaused = false; liveTarget = []; liveShown = 0; waitingNext = false; paceWaiters.splice(0).forEach(f => f()); }

  function renderLive(blocks) {
    const first = !live;
    if (first) live = { row: el('div', 'chat-msg chat-msg--bot'), keys: [] };
    const nodes = live.row.childNodes;
    blocks.forEach((b, i) => {
      const key = JSON.stringify(b);
      if (live.keys[i] === key) return;
      const node = blockEl(b, 'model');
      if (nodes[i]) nodes[i].replaceWith(node);
      else live.row.append(node);
      live.keys[i] = key;
    });
    while (nodes.length > blocks.length) live.row.lastChild.remove();
    live.keys.length = blocks.length;
    if (first) render();
    else list.scrollTop = list.scrollHeight;
  }

  // Reads the NDJSON stream; resolves with the final reply as soon as it is complete
  async function readReply(r) {
    const reader = r.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
      const lines = buffer.split('\n');
      buffer = done ? '' : lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const ev = JSON.parse(line);
        if (ev.t === 'blocks') updateLive(ev.blocks);
        else if (ev.t === 'done') return ev;
        else if (ev.t === 'error') throw new Error(ev.error || 'error');
      }
      if (done) throw new Error('error');   // cut before the end
    }
  }

  function render() {
    list.replaceChildren();
    panel.classList.toggle('is-welcome', !state.messages.length && !sending);   // empty chat: window as tall as its content (css)
    resetBtn.hidden = !state.messages.length && !sending;   // "new chat" only once there is something to clear
    // Empty chat: a welcome screen with one-tap questions; once it starts, a short greeting on top
    if (!state.messages.length && !sending) {
      const welcome = el('div', 'chat-welcome');
      welcome.append(el('p', 'chat-welcome__title', t('Hi, how can I help?')));   // no sub-line ("Instant answers." removed, user)
      const quick = el('div', 'chat-quick');
      suggestions().forEach(q => {
        const b = el('button', 'chat-quick__btn');
        b.type = 'button';
        b.append(el('span', 'chat-quick__text', q), el('span', 'chat-quick__chevron', '›'));
        b.addEventListener('click', () => send(q));
        quick.append(b);
      });
      welcome.append(quick);
      list.append(welcome);
    } else if (!greetBlock && !state.messages.some(m => m.role === 'event')) {
      list.append(renderMessage({ role: 'model', text: welcomeText() }));   // conversations saved before the join line
    }

    state.messages.forEach(m => list.append(renderMessage(m)));
    // Follow-up questions under the last answer (from the assistant's [[ask:…]]), as the site's pills;
    // a tap asks it. Only under the latest answer, and not while a reply is coming
    const lastMsg = state.messages[state.messages.length - 1];
    const follow = !sending && lastMsg && lastMsg.role !== 'user' && !lastMsg.error && (lastMsg.blocks || []).find(b => b.type === 'suggestions');
    if (follow && follow.items && follow.items.length && userCount() < MAX_USER_MESSAGES) {
      const row = el('div', 'chat-quick chat-suggest');
      follow.items.forEach(q => {
        const b = el('button', 'chat-quick__btn');
        b.type = 'button';
        b.append(el('span', 'chat-quick__text', q));
        b.addEventListener('click', () => { track('chat_suggestion'); send(q); });
        row.append(b);
      });
      list.append(row);
    }
    // "Read" in small grey under the latest question only, once Lovio has "read" it
    const userRows = list.querySelectorAll('.chat-msg--user');
    if (seen && userRows.length) userRows[userRows.length - 1].append(el('span', 'chat-msg__read' + (justSeen ? ' is-new' : ''), t('Read')));

    if (sending && live) list.append(live.row);
    if (sending && (waitingNext || (!live && phase !== 'reading'))) {
      const typing = el('div', 'chat-msg chat-msg--bot');
      const dots = el('div', 'chat-msg__bubble chat-typing');
      dots.setAttribute('role', 'status');
      // "Lovio is typing…" next to the bouncing dots, like a messaging app (user)
      dots.append(el('span'), el('span'), el('span'), el('em', 'chat-typing__text', tn('{name} is typing…', agentNow(), firstName(agentNow()))));
      typing.append(dots);
      list.append(typing);
    }

    const limitReached = userCount() >= MAX_USER_MESSAGES;
    // Keep the input enabled while sending: disabling it would close the mobile keyboard
    input.disabled = limitReached;
    sendBtn.disabled = sending || limitReached;
    input.placeholder = limitReached ? t('Conversation limit reached, start a new chat') : placeholder();

    list.scrollTop = list.scrollHeight;
  }

  function userCount() {
    return state.messages.filter(m => m.role === 'user').length;
  }

  // ─── Open / close ─────────────────────────────
  // Open and close run the same transition in both directions (CSS .is-open).
  // `animate: false` restores an open chat instantly after a page change.
  const CLOSE_MS = 340;
  let closeTimer = null;

  // Freeze the page behind the mobile sheet (iOS scrolls it when the keyboard opens)
  // and put it back exactly where it was on close.
  let lockedY = null;
  function lockPage(lock) {
    const b = document.body.style;
    if (lock && lockedY === null && window.matchMedia('(max-width: 480px)').matches) {
      lockedY = window.scrollY;
      b.position = 'fixed';
      b.top = -lockedY + 'px';
      b.left = '0';
      b.right = '0';
      b.width = '100%';
    } else if (!lock && lockedY !== null) {
      b.position = b.top = b.left = b.right = b.width = '';
      window.scrollTo({ top: lockedY, behavior: 'instant' });
      lockedY = null;
    }
  }

  function setOpen(open, animate = true) {
    if (open) { markLeft(); applyTexts(); render(); }   // after 20 minutes: "X left the chat", and the header goes back to "Lovio assistant"
    state.open = open;
    save();
    clearTimeout(closeTimer);
    bubble.classList.toggle('is-hidden', open);
    if (open) markOpened();
    document.documentElement.classList.toggle('chat-open', open);
    lockPage(open);

    if (open) {
      if (!animate) {                        // already in the open position before first paint
        panel.classList.add('is-open');
        backdrop.classList.add('is-open');
      }
      panel.hidden = false;
      backdrop.hidden = false;
      render();
      void panel.offsetWidth;                // start the transition from the closed position
      panel.classList.add('is-open');
      backdrop.classList.add('is-open');
      if (window.matchMedia('(hover: hover)').matches) input.focus();
    } else {
      panel.classList.remove('is-open');
      backdrop.classList.remove('is-open');
      if (document.activeElement === input) input.blur();
      closeTimer = setTimeout(() => {
        panel.hidden = true;
        backdrop.hidden = true;
        panel.style.top = panel.style.bottom = panel.style.height = '';
      }, CLOSE_MS);
    }
  }

  backdrop.addEventListener('click', () => setOpen(false));

  // ─── Mobile sheet: drag the handle/header down to close ───
  const isSheet = () => window.matchMedia('(max-width: 480px)').matches;

  // ─── Mobile keyboard: keep the sheet inside the visible area ───
  // When the keyboard opens, the visible viewport shrinks but the page (and 85dvh) don't,
  // so the browser scrolls things around. Pin the sheet right above the keyboard instead.
  function fitToViewport() {
    const vv = window.visualViewport;
    if (!vv || !state.open || !isSheet()) {
      panel.style.top = panel.style.bottom = panel.style.height = '';
      return;
    }
    // Placed from the top of the visible area: with Safari's floating bar, innerHeight doesn't
    // match the real bottom of the screen and a bottom offset pushed the header off screen.
    if (window.innerHeight - vv.height > 80) {
      panel.style.top = Math.round(vv.offsetTop + 8) + 'px';
      panel.style.bottom = 'auto';
      panel.style.height = Math.round(vv.height - 8) + 'px';
      list.scrollTop = list.scrollHeight;
    } else {
      panel.style.top = panel.style.bottom = panel.style.height = '';
    }
  }

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', fitToViewport);
    window.visualViewport.addEventListener('scroll', fitToViewport);
  }
  input.addEventListener('focus', () => setTimeout(fitToViewport, 50));
  input.addEventListener('blur', () => setTimeout(fitToViewport, 50));
  let drag = null;

  header.addEventListener('touchstart', e => {
    if (!isSheet() || e.target.closest('button')) return;
    drag = { startY: e.touches[0].clientY, startT: Date.now(), dy: 0 };
    panel.style.transition = 'none';
    backdrop.style.transition = 'none';
  }, { passive: true });

  header.addEventListener('touchmove', e => {
    if (!drag) return;
    drag.dy = Math.max(0, e.touches[0].clientY - drag.startY);   // only downwards
    panel.style.transform = `translateY(${drag.dy}px)`;
    backdrop.style.opacity = String(Math.max(0, 1 - drag.dy / panel.offsetHeight));
  }, { passive: true });

  header.addEventListener('touchend', () => {
    if (!drag) return;
    const velocity = drag.dy / Math.max(1, Date.now() - drag.startT);   // px per ms
    const shouldClose = drag.dy > panel.offsetHeight * 0.25 || (drag.dy > 30 && velocity > 0.5);
    drag = null;
    // Clearing the inline styles lets the CSS transition run from the finger position
    panel.style.transition = '';
    backdrop.style.transition = '';
    panel.style.transform = '';
    backdrop.style.opacity = '';
    if (shouldClose) setOpen(false);
  });

  bubble.addEventListener('click', () => {
    setOpen(true);
    track('chat_open');
  });
  closeBtn.addEventListener('click', () => setOpen(false));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && state.open) setOpen(false);
  });
  resetBtn.addEventListener('click', () => {
    state.messages = [];
    save();
    render();
  });

  // ─── Send ─────────────────────────────────────
  async function send(text) {
    text = String(text || '').trim().slice(0, 500);
    if (!text || sending || userCount() >= MAX_USER_MESSAGES) return;

    // A new assistant joins on the first message, and after 20 minutes without messages
    markLeft();   // the chat stayed open past the 20 minutes
    const join = !state.messages.length || !agentFresh();
    const ag = agentNow();
    touchAgent(ag);
    joinPending = join ? ag : null;
    greetBlock = join ? { type: 'text', text: greeting(ag) } : null;
    applyTexts();
    state.messages.push({ role: 'user', text });
    input.value = '';
    fitInput();
    sending = true;
    startPhases(join);
    save();
    render();
    track('chat_message');

    try {
      const history = state.messages
        .filter(m => !m.error)
        .map(m => ({ role: m.role === 'user' ? 'user' : 'model', text: m.text || '' }))
        .filter(m => m.text);
      const r = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history, currency: Prices.current(), lang: I18N.lang, agent: AGENTS[agentNow()].first }),
      });
      const streamed = r.ok && (r.headers.get('content-type') || '').includes('ndjson');
      const data = streamed ? await readReply(r) : await r.json().catch(() => ({}));
      if (!r.ok || data.error) throw new Error(data.error || 'error');
      await replyTurn();   // a fast reply still waits for the reading / typing moments
      if (data.blocks && data.blocks.length) { phase = 'live'; updateLive(data.blocks); await paceDone(); }   // its messages one after the other
      pushJoin();   // very fast reply: its line first
      state.messages.push({ role: 'model', text: data.text || '', blocks: (greetBlock ? [greetBlock] : []).concat(data.blocks || []) });
    } catch (err) {
      const msg = err.message && err.message !== 'error' && err.message !== 'Failed to fetch'
        ? t(err.message)
        : t('Connection failed. Please try again.');
      await replyTurn();
      pushJoin();
      state.messages.push({ role: 'model', text: msg, error: true });
    } finally {
      greetBlock = null;
      joinPending = null;
      if (agentState) touchAgent(agentState.i);   // the 20 minutes count from the last message
      stopPhases();
      resetPace();
      sending = false;
      live = null;
      save();
      render();
      if (window.matchMedia('(hover: hover)').matches) input.focus();
    }
  }

  // Tapping send must not take focus from the input, or the mobile keyboard closes and the sheet jumps
  sendBtn.addEventListener('pointerdown', e => {
    if (document.activeElement === input) e.preventDefault();
  });
  sendBtn.addEventListener('mousedown', e => {
    if (document.activeElement === input) e.preventDefault();
  });

  // Any [data-open-chat] on the page (e.g. "Ask Lovio" in the FAQ) opens the chat
  document.addEventListener('click', e => { if (e.target.closest('[data-open-chat]')) { e.preventDefault(); setOpen(true); } });

  form.addEventListener('submit', e => {
    e.preventDefault();
    send(input.value);
  });

  // ─── Teaser: nudge next to the bubble until the visitor opens the chat ───
  // Two triggers: a timer (8s after the first scroll, 3s on the help pages) and coming back from Lovegobuy,
  // where people get stuck. Stays up until the chat is opened (then never again) or
  // dismissed with × (the timer one then stops for this visit).
  const OPENED_KEY    = 'lgf-chat-opened';        // localStorage: chat opened once
  const DISMISSED_KEY = 'lgf-chat-teaser-off';    // sessionStorage: × clicked this visit
  const SHOWN_KEY     = 'lgf-chat-teaser-shown';  // sessionStorage: already shown this visit
  const RETURN_KEY    = 'lgf-chat-teaser-return'; // sessionStorage: "back from Lovegobuy" shown
  const onHelpPage = /^\/(how-to-order|faq)(\/|\.html|$)/.test(location.pathname);
  const TEASER_TEXT = {   // English; shown through t()
    timer:  onHelpPage ? 'Questions? I\'m here to help' : 'Need help ordering?',
    return: 'Stuck on Lovegobuy? Ask me',
  };
  let teaser = null;
  let teaserTimer = null;

  function flag(storage, key, set) {
    try {
      if (set) storage.setItem(key, '1');
      return storage.getItem(key) === '1';
    } catch (e) { return false; }
  }

  function placeTeaser() {
    if (!teaser) return;
    // Sits just left of the bubble, whatever its width; wraps instead of running off narrow screens
    const r = bubble.getBoundingClientRect();
    teaser.style.right = Math.round(window.innerWidth - r.left + 8) + 'px';
    teaser.style.maxWidth = Math.round(r.left - 8 - 12) + 'px';
  }
  window.addEventListener('resize', placeTeaser);

  function hideTeaser() {
    clearTimeout(teaserTimer);
    if (!teaser) return;
    teaser.classList.remove('is-visible');
    const t = teaser;
    teaser = null;
    setTimeout(() => t.remove(), 250);
  }

  function teaserAllowed(trigger) {
    if (state.open || state.messages.length || flag(localStorage, OPENED_KEY)) return false;
    return trigger === 'return' ? !flag(sessionStorage, RETURN_KEY) : !flag(sessionStorage, DISMISSED_KEY);
  }

  function showTeaser(trigger = 'timer') {
    if (!teaserAllowed(trigger)) return;
    // The Lovegobuy text wins: a late timer never replaces it
    if (teaser && (teaser.dataset.trigger === trigger || trigger === 'timer')) return;
    // Wait until the visitor can actually see the tab
    if (document.hidden) {
      document.addEventListener('visibilitychange', () => { teaserTimer = setTimeout(showTeaser, 1500, trigger); }, { once: true });
      return;
    }
    if (teaser) teaser.remove();                  // swap the timer text for the Lovegobuy one
    clearTimeout(teaserTimer);
    flag(sessionStorage, trigger === 'return' ? RETURN_KEY : SHOWN_KEY, true);

    teaser = el('div', 'chat-teaser');
    teaser.dataset.trigger = trigger;
    const open = el('button', 'chat-teaser__text', t(TEASER_TEXT[trigger]));
    open.type = 'button';
    open.addEventListener('click', () => {
      track('chat_teaser_click', { trigger });
      setOpen(true);
      track('chat_open', { click_source: 'teaser', trigger });
    });
    const close = el('button', 'chat-teaser__close');
    close.type = 'button';
    close.setAttribute('aria-label', t('Dismiss'));
    close.innerHTML = ICON_CLOSE;
    close.addEventListener('click', () => {
      flag(sessionStorage, DISMISSED_KEY, true);
      track('chat_teaser_dismiss', { trigger });
      hideTeaser();
    });
    teaser.append(open, close);
    document.body.append(teaser);
    placeTeaser();
    requestAnimationFrame(() => teaser && teaser.classList.add('is-visible'));
    track('chat_teaser_show', { trigger });
    bringBarBack();
  }

  // Phones, chat button beside the bottom bar (html.chat-side, test /3): the message hides with the bar while scrolling
  // down, someone who only goes down would never see it (user, 2026-12-29). Once per visit, as soon as the visitor
  // stops scrolling, the bar comes back with the button and the message; going on down hides them again
  const BAR_BACK_KEY = 'lgf-chat-teaser-bar';
  function bringBarBack() {
    const root = document.documentElement;
    if (!root.classList.contains('chat-side') || !window.matchMedia('(max-width: 599px)').matches || flag(sessionStorage, BAR_BACK_KEY)) return;
    let still = 0;
    const wait = () => { clearTimeout(still); still = setTimeout(show, 700); };
    const show = () => {
      window.removeEventListener('scroll', wait);
      if (!teaser || state.open) return;
      flag(sessionStorage, BAR_BACK_KEY, true);
      root.classList.remove('nav-hidden', 'bar-hidden');   // js/scroll-nav.js hides them again on the way down
    };
    window.addEventListener('scroll', wait, { passive: true });
    wait();
  }

  document.addEventListener('localechange', () => {
    applyTexts();
    render();
    if (teaser) {
      teaser.querySelector('.chat-teaser__text').textContent = t(TEASER_TEXT[teaser.dataset.trigger]);
      teaser.querySelector('.chat-teaser__close').setAttribute('aria-label', t('Dismiss'));
      placeTeaser();
    }
  });

  // Opening the chat (bubble or teaser) retires the teaser for good; called from setOpen
  function markOpened() {
    flag(localStorage, OPENED_KEY, true);
    hideTeaser();
  }

  if (teaserAllowed('timer')) {
    // Already shown earlier this visit: bring it back quickly on the next page
    const delay = flag(sessionStorage, SHOWN_KEY) ? 1500 : onHelpPage ? 3000 : 8000;
    if (onHelpPage) teaserTimer = setTimeout(showTeaser, delay, 'timer');
    else {
      // Shop pages: not before the visitor has scrolled a little (user: it came up on a page nobody
      // had even started to look at). The delay counts from the first real scroll
      const start = () => {
        if (window.scrollY < 300) return;
        window.removeEventListener('scroll', start);
        teaserTimer = setTimeout(showTeaser, delay, 'timer');
      };
      window.addEventListener('scroll', start, { passive: true });
      start();
    }
  }

  // Back from Lovegobuy after a few seconds there. Links open it in a new tab, but in-app
  // browsers (Instagram, TikTok) often open it in the same one and reload this page on the
  // way back, so the departure time is kept in sessionStorage.
  const LEFT_KEY = 'lgf-left-for-lovegobuy';
  function backFromLovegobuy() {
    let left = 0;
    try { left = +sessionStorage.getItem(LEFT_KEY) || 0; sessionStorage.removeItem(LEFT_KEY); } catch (e) {}
    const away = Date.now() - left;
    if (left && away > 5000 && away < 2 * 3600 * 1000) setTimeout(showTeaser, 800, 'return');
  }
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href*="lovegobuy.com"]');
    if (!a || e.defaultPrevented) return;
    try { sessionStorage.setItem(LEFT_KEY, String(Date.now())); } catch (e) {}
    // Microsoft Clarity: tags the session so recordings can be filtered on visitors who
    // went to Lovegobuy (sign-up link vs product link).
    if (typeof window.clarity === 'function') {
      window.clarity('event', 'clic_lovegobuy');
      if (/signup/.test(a.href)) window.clarity('event', 'clic_inscription');
    }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) backFromLovegobuy(); });
  window.addEventListener('pageshow', backFromLovegobuy);   // reloaded or restored from the back cache

  if (state.open) setOpen(true, false);
})();
