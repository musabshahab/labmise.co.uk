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

The contact form emails each enquiry using Cloudflare **Email Sending**, which is one part of
Cloudflare's Email Service. Email Sending only *sends* email. It plays no part in *receiving*
email: the mailboxes for `labmise.co.uk` are hosted by Microsoft 365, and setting up the form
must not change that.

> [!WARNING]
> **Never switch on Email Routing for `labmise.co.uk`.** Email Routing is the other part of
> Email Service. It takes over a domain's *incoming* email, and to do that it needs the DNS
> records that deliver the domain's email (the `MX` records) to point to Cloudflare instead of
> Microsoft 365. Cloudflare's documentation says it cannot be used on a domain whose email is
> with another provider.
>
> - Email Sending and Email Routing each have their own page in the dashboard, and each page
>   has an **Onboard Domain** button. Only ever use the one on the **Email Sending** page.
> - While the Microsoft 365 records exist, Cloudflare refuses to switch Email Routing on and
>   shows error 2008, "Non-Cloudflare MX records exist". That refusal is the safeguard. Do not
>   delete or change a Microsoft 365 record to get past it: the mailbox would stop receiving
>   email.

### Setting it up

1. **DNS** – `labmise.co.uk` must use Cloudflare's nameservers.
2. **Email Sending** – this allows the website to send from `website@labmise.co.uk`. In the
   Cloudflare dashboard go to Compute → Email Service → **Email Sending**
   ([direct link](https://dash.cloudflare.com/?to=/:account/email-service/sending)), select
   **Onboard Domain**, choose `labmise.co.uk` and select **Done**. It usually takes effect
   within 15 minutes and can take up to a day.
   - Cloudflare adds DNS records of its own, all under the name `cf-bounce`: three `MX` records
     and one `TXT` record named `cf-bounce`, and one `TXT` record named `cf-bounce._domainkey`.
     They sit beside the Microsoft 365 records and replace none of them.
   - The page can show the records it is going to add before you confirm. If it lists an `MX`
     record for `labmise.co.uk` itself, rather than for `cf-bounce`, you are on the Email
     Routing page: leave without confirming.
   - Do not touch the existing `TXT` record that starts `v=spf1` and mentions
     `spf.protection.outlook.com`. Nothing has to be added to it or merged with it. Cloudflare
     keeps its own `v=spf1` record under the separate name `cf-bounce`, and the rule of one
     `v=spf1` record applies to each name separately. Afterwards the list shows two such
     records, one for each name, and that is correct.
   - Leave the existing `_dmarc` record as it is (`p=none`), and do not delete it before this
     step. Cloudflare keeps a `_dmarc` record that already exists. Only when a domain has none
     does it add a strict one (`p=reject`), and Cloudflare's own advice is to relax that to
     `p=none` when another service, here Microsoft 365, also sends email for the domain.
3. **Verify the inbox** – on Cloudflare's free Workers plan, Email Sending delivers only to
   addresses that have been verified in the Cloudflare account. Go to Compute → Email Service →
   Email Routing → **Destination Addresses**
   ([direct link](https://dash.cloudflare.com/?to=/:account/email-service/routing)) and enter
   the inbox that should receive enquiries. Cloudflare emails that inbox; open the email and
   select **Verify email address**.
   - The list of destination addresses belongs to the Cloudflare account, not to the domain. It
     is kept under the Email Routing heading, but adding an address to it does not switch Email
     Routing on and changes no DNS record. Do not select **Onboard Domain** on that page.
   - Cloudflare's documentation says an address can be added without onboarding a domain there.
     If the page will not let you, stop instead of onboarding the domain.
   - On the paid Workers plan, Email Sending can deliver to any address, so this step is
     optional there. Emails to a verified address are free on both plans.
4. **Secret `CONTACT_TO`** – on the Worker, under Settings → Variables and Secrets, add a secret
   named `CONTACT_TO` containing that inbox address, typed exactly as it was verified in step 3,
   then select **Deploy**.
5. *(Optional)* **Turnstile spam check** – create a Turnstile widget, add its secret key as a
   Worker secret named `TURNSTILE_SECRET`, and paste its site key into `data-turnstile-sitekey`
   on the contact form in `public/index.html`. Do both or neither.

Enquiries are sent from `website@labmise.co.uk` (the `CONTACT_FROM` value in `wrangler.jsonc`)
with the visitor's address as reply-to. That address does not need a mailbox of its own; it
only has to be on the domain set up in step 2. Until steps 2 to 4 are done, the form shows a
message asking visitors to email instead.

To undo step 2: Email Sending → select the domain → Settings → **Remove Domain**. That removes
the records Cloudflare added in step 2 and stops the form sending.

### Checking that it worked

Do both checks after the setup, and again after any later change to the domain's email or DNS.

**Microsoft 365 email is untouched**

1. In Cloudflare, open `labmise.co.uk` → DNS → Records and check that:
   - there is still exactly one `MX` record named `labmise.co.uk`, and it points to
     `labmise-co-uk.mail.protection.outlook.com`;
   - there is still exactly one `TXT` record named `labmise.co.uk` that starts `v=spf1`, and it
     still contains `include:spf.protection.outlook.com`;
   - the `TXT` record starting `MS=`, the `_dmarc` record, and the `autodiscover`,
     `enterpriseenrollment` and `enterpriseregistration` records are all still there;
   - the only new records are the ones named `cf-bounce` and `cf-bounce._domainkey`.
2. From an email account outside the domain (a personal one, for example), send an email to the
   Microsoft 365 mailbox and check that it arrives. Reply from the mailbox and check that the
   reply arrives too.
3. In the Microsoft 365 admin centre, open the Domains page and check that `labmise.co.uk` shows
   no problem in the Status column. If it does, select the three dots beside it and choose
   **Check health**.

**The contact form delivers**

1. On the live site, send a message through the contact form, giving an email address that is
   not the enquiries inbox. The form should answer "Thanks — your message has been sent."
2. The message should arrive in the enquiries inbox, from "LABMISE website" with a subject that
   starts "Automation enquiry". Look in the Junk Email folder too; if it is there, mark it as
   not junk.
3. Press Reply on it. The reply should be addressed to the address typed into the form, not to
   `website@labmise.co.uk`.
4. Cloudflare keeps its own record under Email Sending → Activity log, where the message should
   be marked **Delivered**.

If the form shows an error instead:

| The form says | What it means | What to do |
| --- | --- | --- |
| "The form is not set up yet." | The `CONTACT_TO` secret is missing. | Step 4. |
| "We could not send your message." | Cloudflare refused the email. | Open the Worker → Observability and find the line starting "Email send failed", which gives a code (below). |

| Code | What it means | What to do |
| --- | --- | --- |
| `E_SENDER_DOMAIN_NOT_AVAILABLE` or `E_SENDER_DOMAIN_NOT_CONFIGURED` | The domain is not set up for Email Sending. | Step 2. |
| `E_EMAIL_SENDING_NOT_READY` | Step 2 has not finished taking effect. | Wait and try again. |
| `E_RECIPIENT_NOT_ALLOWED` | The domain is not set up for Email Sending and the `CONTACT_TO` address is not a verified address. | Steps 2 and 3. |
| `E_RECIPIENT_PLAN_RESTRICTED` | On the free plan, the `CONTACT_TO` address is not a verified address. | Step 3, and check that `CONTACT_TO` matches it exactly. |

These steps were checked on 30 November 2026 against Cloudflare's documentation for
[Email Sending](https://developers.cloudflare.com/email-service/get-started/send-emails/),
[the DNS records it uses](https://developers.cloudflare.com/email-service/configuration/domains/),
[destination addresses](https://developers.cloudflare.com/email-service/configuration/destination-addresses/)
and [limits](https://developers.cloudflare.com/email-service/platform/limits/), and against
Microsoft's page on
[checking a domain's health](https://learn.microsoft.com/en-us/microsoft-365/admin/get-help-with-domains/find-and-fix-issues).
They were not carried out on the live account. Cloudflare's menu names change from time to
time, so use the direct links if a menu is not where these steps say.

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
