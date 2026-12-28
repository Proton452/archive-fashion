/* Collab requests from /collab (user, 2026-12-04): the form's answers become a row in a Google Sheet.
   The Sheet's Apps Script (scripts/collab-sheet.gs) is published as a web app; its address goes in the
   Vercel env var COLLAB_SHEET_URL. Nothing is stored here.
   2 steps since 2026-12-04 (user): a username, not a real name; several platforms; average views instead of followers; one box for #ad + privacy.
   Spam: a hidden field people don't see ("website") and a minimum time on the page; both make the
   request look sent, without saving it.
   Once saved, the creator gets a "we got your request" email from no-reply@loviofind.com (below). */

const { sendMail } = require('./_lib/mail');
const LOGO = require('./_lib/email-logo');

// "We got your request" email (casual but clean, wording chosen with the user 2026-12-09), with the
// Lovio logo (assets/lovio-email-logo.png, PNG: mail apps don't show SVG), in the site language the creator used (user, 2026-12-09). From
// no-reply@loviofind.com (Zoho, api/_lib/mail.js). Fixed text + their username only: never their
// message, so the form can't be used to send someone else words from our address.
const CONFIRM = {
  en: { subject: "Your Lovio collab request is in", hi: "Hello {name},", body: ["Thanks for your collab request with Lovio, it came through.", "We'll look at your profile and get back to you by email in the next few days."], bye: "Talk soon,", team: 'The Lovio team', auto: 'This email was sent automatically, please don’t reply to it.' },
  fr: { subject: "Ta demande de collab Lovio est bien arrivée", hi: "Hello {name},", body: ["Merci pour ta demande de collab avec Lovio, elle est bien arrivée.", "On regarde ton profil et on revient vers toi par e-mail dans les prochains jours."], bye: "À très vite,", team: 'L’équipe Lovio', auto: 'Cet e-mail est envoyé automatiquement, merci de ne pas y répondre.' },
  es: { subject: "Tu solicitud de colaboración con Lovio ha llegado", hi: "Hola {name},", body: ["Gracias por tu solicitud de colaboración con Lovio, ya nos ha llegado.", "Vamos a ver tu perfil y te escribiremos por correo en los próximos días."], bye: "¡Hasta pronto!", team: 'El equipo de Lovio', auto: 'Este correo se envía automáticamente, por favor no respondas.' },
  pt: { subject: "O teu pedido de colaboração com a Lovio chegou", hi: "Olá {name},", body: ["Obrigado pelo teu pedido de colaboração com a Lovio, já chegou até nós.", "Vamos ver o teu perfil e respondemos-te por e-mail nos próximos dias."], bye: "Até breve,", team: 'A equipa Lovio', auto: 'Este e-mail é enviado automaticamente, por favor não respondas.' },
  de: { subject: "Deine Collab-Anfrage bei Lovio ist angekommen", hi: "Hallo {name},", body: ["Danke für deine Collab-Anfrage bei Lovio, sie ist gut angekommen.", "Wir schauen uns dein Profil an und melden uns in den nächsten Tagen per E-Mail bei dir."], bye: "Bis bald,", team: 'Dein Lovio-Team', auto: 'Diese E-Mail wurde automatisch versendet, bitte antworte nicht darauf.' },
  it: { subject: "La tua richiesta di collab con Lovio è arrivata", hi: "Ciao {name},", body: ["Grazie per la tua richiesta di collab con Lovio, è arrivata.", "Diamo un’occhiata al tuo profilo e ti rispondiamo via email nei prossimi giorni."], bye: "A presto,", team: 'Il team Lovio', auto: 'Questa email è inviata automaticamente, per favore non rispondere.' },
  nl: { subject: "Je collab-aanvraag bij Lovio is binnen", hi: "Hoi {name},", body: ["Bedankt voor je collab-aanvraag bij Lovio, hij is goed binnengekomen.", "We bekijken je profiel en laten binnen een paar dagen per e-mail van ons horen."], bye: "Tot snel,", team: 'Het Lovio-team', auto: 'Deze e-mail is automatisch verzonden, je kunt er niet op antwoorden.' },
  ar: { subject: "وصل طلب التعاون الخاص بك مع Lovio", hi: "مرحبًا {name}،", body: ["شكرًا على طلب التعاون مع Lovio، وقد وصل إلينا.", "سنطّلع على حسابك ونرد عليك عبر البريد الإلكتروني خلال الأيام القادمة."], bye: "إلى اللقاء،", team: 'فريق Lovio', auto: 'تم إرسال هذا البريد تلقائيًا، يُرجى عدم الرد عليه.' },
  ja: { subject: "Lovio へのコラボのお申し込みを受け付けました", hi: "{name} さん、こんにちは。", body: ["Lovio へのコラボのお申し込みありがとうございます。無事に受け付けました。", "プロフィールを確認し、数日以内にメールでご連絡します。"], bye: "どうぞよろしくお願いします。", team: 'Lovio チーム', auto: 'このメールは自動送信されています。返信はご遠慮ください。' },
  ko: { subject: "Lovio 콜라보 신청이 접수되었어요", hi: "{name} 님, 안녕하세요.", body: ["Lovio 콜라보 신청 감사합니다. 잘 접수되었어요.", "프로필을 확인한 뒤 며칠 안에 이메일로 연락드릴게요."], bye: "곧 다시 연락드릴게요.", team: 'Lovio 팀', auto: '이 메일은 자동으로 발송되었어요. 회신하지 말아 주세요.' },
};
const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function confirmEmail(name, lang) {
  const c = CONFIRM[lang] || CONFIRM.en;
  const rtl = lang === 'ar';
  const hi = c.hi.replace('{name}', name);
  const text = [hi, '', ...c.body, '', c.bye, c.team, 'loviofind.com', '', c.auto].join('\n');
  const p = t => `<p style="margin:0 0 14px">${t}</p>`;
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="margin:0;padding:24px;background:#F7F5F5">
<div dir="${rtl ? 'rtl' : 'ltr'}" style="max-width:480px;margin:0 auto;background:#fff;border-radius:18px;padding:28px 26px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Arial,sans-serif;font-size:15px;line-height:1.55;color:#241B19">
<img src="cid:lovio-logo" width="138" height="35" alt="Lovio" style="display:block;border:0;outline:none;margin:0 0 24px">
${p(esc(hi))}${c.body.map(b => p(esc(b))).join('')}${p(esc(c.bye) + '<br>' + esc(c.team))}
<p style="margin:22px 0 0"><a href="https://loviofind.com" style="color:#EB2D2A;font-weight:600;text-decoration:none">loviofind.com</a></p>
<p style="margin:18px 0 0;font-size:12px;color:#8A8180">${esc(c.auto)}</p>
</div></body></html>`;
  return { subject: c.subject, text, html };
}

// Best effort against misuse (per server instance): at most 3 confirmation emails per IP per hour,
// and one per address per day
const mailedIp = new Map(), mailedTo = new Map();
function mayMail(ip, to) {
  const now = Date.now();
  const recent = (mailedIp.get(ip) || []).filter(t => now - t < 3600e3);
  if (recent.length >= 3 || now - (mailedTo.get(to) || 0) < 86400e3) return false;
  recent.push(now); mailedIp.set(ip, recent); mailedTo.set(to, now);
  if (mailedIp.size > 5000) mailedIp.clear();
  if (mailedTo.size > 5000) mailedTo.clear();
  return true;
}

const PLATFORMS = ['TikTok', 'Instagram', 'Snapchat', 'YouTube', 'Reddit', 'X', 'Discord', 'Other'];
const VIEWS = ['< 1k', '1k – 5k', '5k – 20k', '20k – 100k', '100k +'];   // average views per video, last 30 days (sets the price better than followers; finer at the bottom, where most creators are)

const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
// A Sheet treats text starting with = + - @ as a formula: keep it as text
const cell = v => (/^[=+\-@]/.test(v) ? "'" + v : v);

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }
  let body = {};
  try { body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}); } catch (e) {}

  if (body.website || Number(body.elapsed) < 3000) { res.status(200).json({ ok: true }); return; }   // bot

  const platforms = Array.isArray(body.platforms) ? [...new Set(body.platforms.map(p => clean(p, 20)))] : [];
  const links = body.links && typeof body.links === 'object' ? body.links : {};
  const linkList = platforms.map(p => [p, clean(links[p], 300)]);   // one link per platform ticked
  const d = {
    username:  clean(body.username, 60),
    email:     clean(body.email, 120),
    platforms: platforms.join(', '),
    views:     clean(body.views, 20),
    country:   clean(body.country, 60),
    message:   clean(body.message, 1000),
    lang:      clean(body.lang, 5),
  };
  const ok = d.username && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email) && platforms.length && platforms.every(p => PLATFORMS.includes(p)) &&
    linkList.every(([, l]) => /^https?:\/\/\S+\.\S+/.test(l)) && VIEWS.includes(d.views) && d.country && body.consent === true;
  if (!ok) { res.status(400).json({ error: 'Please check the form.' }); return; }

  const url = process.env.COLLAB_SHEET_URL;
  if (!url) { res.status(503).json({ error: 'Sending is unavailable right now. Please try again later.' }); return; }

  const row = {
    date: new Date().toISOString(),
    username: cell(d.username), email: cell(d.email), platforms: d.platforms, links: linkList.map(([p, l]) => p + ': ' + l).join('\n'), views: d.views,
    country: cell(d.country), message: cell(d.message), lang: d.lang,
  };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    // Apps Script answers with a redirect: follow it, then read its JSON
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(row), redirect: 'follow', signal: controller.signal });
    const out = await r.json().catch(() => ({}));
    if (!r.ok || !out.ok) throw new Error('sheet');
    // Saved: confirmation email. Its failure never fails the request (the row is in the Sheet)
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    const to = d.email.toLowerCase();
    if (mayMail(ip, to)) {
      const m = confirmEmail(d.username, d.lang);
      const mail = sendMail({ to: d.email, subject: m.subject, text: m.text, html: m.html,
        inline: [{ cid: 'lovio-logo', type: 'image/png', name: 'lovio.png', base64: LOGO }] })
        .catch(err => console.error('collab confirmation email:', err.message));
      // Answer right away and let Vercel finish the email after the response (waitUntil, the same hook
      // @vercel/functions uses); where it doesn't exist (local tests), wait for the email first
      const ctx = globalThis[Symbol.for('@vercel/request-context')];
      const waitUntil = ctx && ctx.get && ctx.get() && ctx.get().waitUntil;
      if (typeof waitUntil === 'function') waitUntil(mail); else await mail;
    }
    res.status(200).json({ ok: true });
  } catch (e) {
    res.status(502).json({ error: 'Sending failed. Please try again in a moment.' });
  } finally {
    clearTimeout(timer);
  }
};
