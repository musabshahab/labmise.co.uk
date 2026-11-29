# labmise.co.uk

Website for LABMISE, hosted on Cloudflare Workers. The site itself is plain HTML, CSS and
JavaScript in `public/`; a small Worker in `src/worker.js` handles the contact form.

## Layout

- `public/index.html` – all page content
- `public/assets/css/styles.css` – design
- `public/assets/js/main.js` – menu, tabs, calculator, contact form, booking
- `public/assets/fonts/` – Geist typeface, self-hosted (SIL Open Font License, see `OFL.txt`)
- `src/worker.js` – `/api/contact`: validates the form and emails the enquiry
- `wrangler.jsonc` – Cloudflare configuration

## Deploying

Cloudflare builds and deploys the live site from the `main` branch. Leave the build command
empty; the deploy command is `npx wrangler deploy`.

- **Production branch must be `main`.** In Cloudflare: Worker → Settings → Build → Branch
  control. Cloudflare picks the repository's default branch when a repo is first connected,
  so check this if the repo is ever reconnected.
- **If a merge does not appear on the live site** within a couple of minutes: Worker →
  Deployments → View Build History. A build for the merge should be listed. If none is,
  Cloudflare is not receiving pushes from GitHub; check that the "Cloudflare Workers and
  Pages" GitHub App has access to this repository (GitHub → Settings → Applications).
  To publish in the meantime, use Retry build on the latest entry.

## Domains

The web addresses are set up in Cloudflare, not in this repository.

- **`labmise.co.uk`** is attached to the Worker as a Custom Domain: Worker → Settings →
  Domains & Routes.
- **`www.labmise.co.uk`** redirects to `labmise.co.uk`, keeping the page and any query string.
  Two things in the `labmise.co.uk` zone make that work, and removing either one breaks `www`:
  - a redirect rule, "Redirect www.labmise.co.uk to labmise.co.uk" (Rules → Redirect Rules);
  - a DNS record the rule needs: type `A`, name `www`, content `192.0.2.0`, proxied. The
    address is a placeholder; visitors are redirected before anything is sent to it.
- **Do not add `route` or `routes` to `wrangler.jsonc`** without care. Once that file lists any
  route, the next deploy switches off the `workers.dev` address unless `"workers_dev": true` is
  also set, and pull-request previews need `"preview_urls": true` set alongside it. Wrangler
  also starts managing the Worker's domain list from then on, so every domain would have to be
  listed there.

## Previews

Cloudflare also builds a preview of every pull request and posts its link on the pull request,
so a change can be checked before it is merged. Previews are public but not indexed by search
engines. The contact form on a preview is switched off on purpose (see the `previews` block in
`wrangler.jsonc`): it answers "not set up yet" and cannot send email.

## Cloudflare settings the contact form needs

1. **DNS** – `labmise.co.uk` must use Cloudflare's nameservers.
2. **Email Service** – in the dashboard, set up Email Routing for the domain and add the inbox
   that should receive enquiries as a *verified destination address*.
3. **Secret `CONTACT_TO`** – on the Worker, under Settings → Variables and Secrets, add a secret
   named `CONTACT_TO` containing that inbox address.
4. *(Optional)* **Turnstile spam check** – create a Turnstile widget, add its secret key as a
   Worker secret named `TURNSTILE_SECRET`, and paste its site key into `data-turnstile-sitekey`
   on the contact form in `public/index.html`. Do both or neither.

Enquiries are sent from `website@labmise.co.uk` (the `CONTACT_FROM` value in `wrangler.jsonc`)
with the visitor's address as reply-to. Until `CONTACT_TO` is set, the form shows a message
asking visitors to email instead.

## Things to edit

- **Contact email** – search `public/` and `src/worker.js` for `hello@labmise.co.uk` and replace
  every occurrence.
- **Booking** – paste your Cal.com or Calendly link into `data-booking-url` on the `#book`
  section of `public/index.html`. The section and its "Book a call" links stay hidden until then.
- **Client testimonials** – in the "In place of testimonials" section, copy one of the
  `<figure class="quote">` cards, replace the text with the client's words, and put it first.
  The dashed "Your testimonial here" card can then be removed.
- **Research figures** – every statistic links to the numbered Sources list at the bottom of
  the page. If you change or add a figure, update its source there.

## Run locally

```bash
npx wrangler dev
```

To exercise the form locally, create a `.dev.vars` file containing `CONTACT_TO=you@example.com`.
Emails are simulated locally, not sent.
