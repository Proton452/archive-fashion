/* Sends one email through Zoho Mail's SMTP server (no-reply@loviofind.com, user, 2026-12-09), without
   any dependency: a small SMTP client over TLS (port 465). Used by api/collab.js for the "we got your
   request" email.
   Vercel env vars: ZOHO_SMTP_USER (the Zoho mailbox the site logs in with), ZOHO_SMTP_PASS (its
   password, or better a Zoho app password), optional ZOHO_SMTP_FROM (sender address when it's an alias
   of that mailbox, e.g. login contact@, send as no-reply@; default = ZOHO_SMTP_USER), optional
   ZOHO_SMTP_HOST (default smtppro.zoho.eu: Zoho's server for organisation (own domain) accounts, EU data centre; smtp.zoho.eu is for personal accounts). SMTP needs a paid Zoho plan
   (Mail Lite or above; Forever Free has no SMTP). SPF + DKIM for loviofind.com are set for Zoho.
   Text and HTML are base64-encoded (UTF-8 safe, no line starting with a dot). */
const tls = require('tls');
const crypto = require('crypto');

const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const wrap = s => s.replace(/.{1,76}/g, '$&\r\n');
const word = s => '=?UTF-8?B?' + b64(s) + '?=';   // non-ASCII header text (subject, sender name)

// inline: images embedded in the email, [{ cid, type, base64, name }], used as <img src="cid:…">
function sendMail({ to, subject, text, html, inline = [], fromName = 'Lovio', timeoutMs = 6000 }) {
  const user = process.env.ZOHO_SMTP_USER, pass = process.env.ZOHO_SMTP_PASS;
  const from = process.env.ZOHO_SMTP_FROM || user;
  const host = process.env.ZOHO_SMTP_HOST || 'smtppro.zoho.eu';
  if (!user || !pass) return Promise.reject(new Error('mail not configured'));
  if (/[\r\n<>]/.test(to)) return Promise.reject(new Error('bad address'));

  const boundary = 'lovio-' + crypto.randomBytes(8).toString('hex');
  const related = 'lovio-rel-' + crypto.randomBytes(8).toString('hex');
  const alternative = [
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrap(b64(text)),
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrap(b64(html)),
    `--${boundary}--`,
  ];
  // text + html as alternatives; with embedded images, both wrapped in multipart/related
  const body = !inline.length ? alternative : [
    `--${related}`,
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    ...alternative,
    ...inline.flatMap(img => [
      `--${related}`,
      `Content-Type: ${img.type}; name="${img.name}"`,
      'Content-Transfer-Encoding: base64',
      `Content-ID: <${img.cid}>`,
      `Content-Disposition: inline; filename="${img.name}"`,
      '',
      wrap(img.base64),
    ]),
    `--${related}--`,
  ];
  const message = [
    `From: ${word(fromName)} <${from}>`,
    `To: <${to}>`,
    `Subject: ${word(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomBytes(12).toString('hex')}@loviofind.com>`,
    'MIME-Version: 1.0',
    'Auto-Submitted: auto-generated',
    inline.length ? `Content-Type: multipart/related; boundary="${related}"` : `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    ...body,
    '',
  ].join('\r\n');

  return new Promise((resolve, reject) => {
    const port = +(process.env.ZOHO_SMTP_PORT || 465);
    const sock = tls.connect({ host, port, servername: host });
    let buf = '', waiting = null, done = false;
    const finish = err => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      sock.destroy();
      err ? reject(err) : resolve();
    };
    const timer = setTimeout(() => finish(new Error('smtp timeout')), timeoutMs);
    sock.on('error', finish);
    // a reply is complete once a line has "code<space>" (multi-line replies use "code-")
    const check = () => {
      const m = buf.match(/(?:^|\r\n)(\d{3}) [^\r\n]*\r\n$/);
      if (m && waiting) { const w = waiting; waiting = null; buf = ''; w(+m[1]); }
    };
    sock.on('data', d => { buf += d.toString('utf8'); check(); });
    const reply = () => new Promise(res => { waiting = res; check(); });
    // label: what the error says (never the line itself: it may hold the password)
    const step = async (line, ok, label) => {
      if (line != null) sock.write(line + '\r\n');
      const code = await reply();
      if (!ok.includes(code)) throw new Error(`smtp ${code} at ${label}`);
    };
    (async () => {
      await step(null, [220], 'greeting');
      await step('EHLO loviofind.com', [250], 'EHLO');
      await step('AUTH LOGIN', [334], 'AUTH');
      await step(b64(user), [334], 'user');
      await step(b64(pass), [235], 'password');
      await step(`MAIL FROM:<${from}>`, [250], 'MAIL FROM');
      await step(`RCPT TO:<${to}>`, [250, 251], 'RCPT TO');
      await step('DATA', [354], 'DATA');
      await step(message + '.', [250], 'message');
      sock.write('QUIT\r\n');
      finish();
    })().catch(finish);
  });
}

module.exports = { sendMail };
