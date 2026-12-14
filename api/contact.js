// Vercel serverová funkce: přijme poptávku z generace.work, ověří antispam
// (honeypot, minimální čas, Cloudflare Turnstile) a odešle e-mail přes Resend.
//
// Proměnné prostředí (Vercel → Settings → Environment Variables):
//   RESEND_API_KEY      API klíč z resend.com
//   TURNSTILE_SECRET    Secret key z Cloudflare Turnstile
//   MAIL_TO             komu poptávky chodí (výchozí vancurova@nezzazvoni.cz)
//   MAIL_FROM           odesílatel, musí být z ověřené domény v Resendu
//                       (např. "Formulář generace.work <formular@nezzazvoni.cz>")

const MIN_FILL_MS = 20000;
const MAX = { name: 120, company: 160, role: 120, email: 160, message: 4000 };
const INTERESTS = ['keynote', 'workshop', 'konzultace', 'audit', 'nevim'];

const clean = (v, max) =>
  (typeof v === 'string' ? v : '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);

const json = (res, status, body) => {
  res.status(status).setHeader('Cache-Control', 'no-store').json(body);
};

module.exports = async (req, res) => {
  if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method' });

  const b = req.body && typeof req.body === 'object' ? req.body : {};

  // 1) Honeypot: robot vyplnil skryté pole. Tvářit se, že je vše v pořádku, a nic neposílat.
  if (clean(b._gotcha, 200)) return json(res, 200, { ok: true });

  // 2) Minimální čas od načtení stránky (klient posílá čas načtení v ms)
  const loadedAt = Number(b._t);
  if (!Number.isFinite(loadedAt) || Date.now() - loadedAt < MIN_FILL_MS) {
    return json(res, 400, { ok: false, error: 'too-fast' });
  }

  // 3) Cloudflare Turnstile
  const token = clean(b['cf-turnstile-response'], 4096);
  if (!token) return json(res, 400, { ok: false, error: 'captcha' });
  try {
    const params = new URLSearchParams({ secret: process.env.TURNSTILE_SECRET || '', response: token });
    const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (ip) params.set('remoteip', ip);
    const v = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: params });
    const vr = await v.json();
    if (!vr.success) return json(res, 400, { ok: false, error: 'captcha' });
  } catch {
    return json(res, 502, { ok: false, error: 'captcha-unavailable' });
  }

  // 4) Validace polí
  const name = clean(b.name, MAX.name);
  const email = clean(b.email, MAX.email);
  const company = clean(b.company, MAX.company);
  const role = clean(b.role, MAX.role);
  const message = clean(b.message, MAX.message);
  const rawInterest = Array.isArray(b.interest) ? b.interest : b.interest ? [b.interest] : [];
  const interest = rawInterest.filter((x) => INTERESTS.includes(x));

  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return json(res, 400, { ok: false, error: 'invalid' });
  }
  // Hrubý filtr zjevného spamu: odkazy ve jménu, firmě a pozici
  if (/https?:\/\/|www\./i.test(name + ' ' + company + ' ' + role)) {
    return json(res, 200, { ok: true });
  }

  // 5) Odeslání e-mailu
  const text = [
    `Jméno: ${name}`,
    `Firma: ${company || '-'}`,
    `Pozice: ${role || '-'}`,
    `E-mail: ${email}`,
    `Zájem: ${interest.length ? interest.join(', ') : '-'}`,
    '',
    'Zpráva:',
    message || '-',
  ].join('\n');

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.MAIL_FROM,
        to: [process.env.MAIL_TO || 'vancurova@nezzazvoni.cz'],
        reply_to: email,
        subject: `Poptávka z generace.work: ${name}${company ? ' (' + company + ')' : ''}`,
        text,
      }),
    });
    if (!r.ok) return json(res, 502, { ok: false, error: 'mail' });
  } catch {
    return json(res, 502, { ok: false, error: 'mail' });
  }
  return json(res, 200, { ok: true });
};
