// LABMISE Worker: static site + contact form endpoint.
// Requests that match a file in ./public are served directly by Cloudflare and never reach
// this code. Everything else lands here.

const MAX = { name: 120, company: 160, email: 254, message: 5000 };
const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
// The address visitors are pointed to when the form cannot send. Keep it the same as the one
// shown on the site (public/index.html).
const PUBLIC_EMAIL = 'hello@labmise.co.uk';

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

// Anything that is not text (a missing field, an uploaded file, a JSON object) counts as empty.
const clean = (value, max) =>
  (typeof value === 'string' ? value : '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, max);

// A visitor whose browser is not running the site's script posts the form the classic way and
// would otherwise be shown the raw JSON reply. Such a request asks for a web page (its Accept
// header names text/html; the site's own script does not), so it gets a small page instead.
// Only the fixed messages in this file are ever shown: nothing the visitor typed is echoed.
const wantsPage = (request) => (request.headers.get('accept') || '').includes('text/html');

// Plainer wording for the two technical replies when they are shown to a visitor as a page.
const PAGE_ERRORS = {
  403: 'Please send the form from the LABMISE website.',
  405: 'This address only accepts the contact form.',
};

const page = (status, ok, message) =>
  new Response(
    `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${ok ? 'Message sent' : 'Message not sent'} — LABMISE</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; box-sizing: border-box;
    background: #06070a; color: #eef0f4; font: 1.0625rem/1.6 system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { max-width: 34rem; }
  h1 { margin: 0 0 12px; font-size: 1.8rem; line-height: 1.15; }
  p { margin: 0 0 20px; color: #a2a9b6; }
  a { color: #8cf5c8; }
</style>
</head>
<body>
<main>
  <h1>${ok ? 'Thank you.' : 'Your message was not sent.'}</h1>
  <p>${message}</p>${ok ? '' : `
  <p>Our email address is <a href="mailto:${PUBLIC_EMAIL}">${PUBLIC_EMAIL}</a>.</p>`}
  <p><a href="/#contact">${ok ? 'Back to the LABMISE site' : 'Back to the contact form'}</a></p>
</main>
</body>
</html>
`,
    { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } },
  );

// Header values must be a single line.
const oneLine = (value) => value.replace(/\s+/g, ' ').trim();

async function turnstileOk(token, secret, ip) {
  if (!token) return false;
  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set('remoteip', ip);
  // If the checking service cannot be reached or sends something unreadable, the check counts as
  // not passed (the visitor is asked to try again) instead of the whole request failing.
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    if (!res.ok) return false;
    const data = await res.json();
    return data.success === true;
  } catch (err) {
    console.error('Turnstile check failed:', err && err.message);
    return false;
  }
}

async function handleContact(request, env) {
  if (request.method !== 'POST') return json(405, { ok: false, error: 'Method not allowed.' });

  // Only accept submissions made from this site.
  const origin = request.headers.get('origin');
  if (origin) {
    let originHost = null;
    try {
      originHost = new URL(origin).host;
    } catch {
      // Not a URL (for example the literal "null"): treated as a foreign origin below.
    }
    if (originHost !== new URL(request.url).host) return json(403, { ok: false, error: 'Forbidden.' });
  }

  let data;
  try {
    const type = request.headers.get('content-type') || '';
    data = type.includes('application/json')
      ? await request.json()
      : Object.fromEntries(await request.formData());
  } catch {
    return json(400, { ok: false, error: 'Could not read the form.' });
  }
  if (!data || typeof data !== 'object') return json(400, { ok: false, error: 'Could not read the form.' });

  // Honeypot: real visitors never see or fill this field. Pretend it worked.
  if (clean(data.website, 200)) return json(200, { ok: true });

  const name = oneLine(clean(data.name, MAX.name));
  const company = oneLine(clean(data.company, MAX.company));
  const email = oneLine(clean(data.email, MAX.email));
  const message = clean(data.message, MAX.message);

  if (!name || !message || !EMAIL_RE.test(email)) {
    return json(400, { ok: false, error: 'Please give your name, a valid email address and a message.' });
  }

  if (env.TURNSTILE_SECRET) {
    const token = clean(data['cf-turnstile-response'], 4096);
    const passed = await turnstileOk(token, env.TURNSTILE_SECRET, request.headers.get('cf-connecting-ip'));
    if (!passed) return json(400, { ok: false, error: 'Spam check failed. Please try again.' });
  }

  if (!env.EMAIL || !env.CONTACT_TO || !env.CONTACT_FROM) {
    console.error('Contact form is not configured: need EMAIL binding, CONTACT_TO and CONTACT_FROM.');
    return json(503, { ok: false, error: 'The form is not set up yet. Please email us instead.' });
  }

  try {
    await env.EMAIL.send({
      to: env.CONTACT_TO,
      from: { email: env.CONTACT_FROM, name: 'LABMISE website' },
      replyTo: email,
      subject: `Automation enquiry — ${company || name}`,
      text: `${message}\n\n—\nName: ${name}\nCompany: ${company || '(not given)'}\nEmail: ${email}\n\nSent from the contact form on ${new URL(request.url).host}`,
    });
  } catch (err) {
    console.error('Email send failed:', err && err.code, err && err.message);
    return json(502, { ok: false, error: 'We could not send your message. Please email us instead.' });
  }

  return json(200, { ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/contact') {
      // A browser that merely opens this address (rather than sending the form) goes to the form.
      // The destination is given as a path, so it always stays on the site the visitor is on.
      if (request.method === 'GET' && wantsPage(request)) {
        return new Response(null, { status: 302, headers: { location: '/#contact', 'cache-control': 'no-store' } });
      }
      const res = await handleContact(request, env);
      if (!wantsPage(request)) return res;
      const body = await res.json();
      const ok = body.ok === true;
      return page(res.status, ok, ok ? 'Your message has been sent. We’ll reply by email.' : PAGE_ERRORS[res.status] || body.error);
    }
    // Anything else that is not a file in ./public: let the asset server answer (404).
    return env.ASSETS.fetch(request);
  },
};
