# ABF Car Accessories — Barka, Oman

Official static website for ABF / Abu Fatima Car Accessories. Built with plain HTML, CSS and JavaScript for GitHub Pages.

## Website features

- Premium black-and-gold ABF branding
- Responsive desktop, tablet and mobile layout
- Accessible mobile navigation
- Car tinting and automotive services overview
- Warranty details and FAQs
- Shop contact details, Google Maps directions and WhatsApp links
- Opening-hours indicator using Oman local time (Asia/Muscat)
- SEO metadata and AutoPartsStore structured data
- Existing Supabase sign-in/customer registration page retained separately at `auth.html`

## Main files

| File | Purpose |
| --- | --- |
| `index.html` | Public business website |
| `style.css` | Responsive black-and-gold design |
| `script.js` | Mobile navigation, current year and opening status |
| `auth.html` | Sign-in and customer registration page |
| `auth.js` / `auth.css` | Authentication page behavior and styles |
| `supabase-config.js` | Public Supabase project URL and publishable/anon key |
| `supabase/schema.sql` | Database profile and row-level security setup |
| `AUTHENTICATION_SETUP.md` | Authentication configuration and security instructions |

## Business details currently displayed

- Business: ABF Car Accessories / Abu Fatima Car Accessories
- Location: Barka, near the signal, Sultanate of Oman
- Phone: +968 9465 2319
- Additional phone: +968 7718 2319
- WhatsApp: https://wa.me/96894652319
- Instagram: https://instagram.com/abufatima_store
- Google Maps: https://maps.app.goo.gl/hv8tTYr4PaifNCXJ9
- PO Box 415, Postal Code 132
- C.R. No. 1310549

## GitHub Pages deployment

The repository's default branch is `abu-fatima-barka`. In GitHub, open **Settings → Pages** and verify that the deployment source is configured for the `abu-fatima-barka` branch and the root (`/`) folder, unless the repository has intentionally been switched to a GitHub Actions deployment.

After a commit is published, allow GitHub Pages time to deploy and test the public site on both desktop and mobile.

### Custom domain

Do not add a `CNAME` file or change DNS until the domain is verified and the GitHub Pages custom-domain setting accepts it. The previously discussed `abufatimaoman.com` domain had a GitHub domain-verification conflict; resolve that ownership issue before enabling it here. Once GitHub accepts the domain, add the matching `CNAME` value and configure the DNS records recommended by GitHub Pages.

## Supabase authentication setup

The authentication page is retained, but it is not live until the real Supabase project URL and public publishable/anon key are entered in `supabase-config.js`, and the SQL in `supabase/schema.sql` is applied.

- Use only the public publishable/anon key in browser code.
- Never put the Supabase `service_role` key or any private secret in this repository.
- Public sign-up creates customer accounts only. Owner and staff roles must be assigned by a trusted project administrator.
- Review `AUTHENTICATION_SETUP.md` before enabling customer registration.

## Warranty wording

Warranty periods and exclusions shown on the website are based on the supplied ABF business information. Keep the customer's purchase invoice for warranty claims. Terms and conditions apply.

## Updating the site

1. Edit the relevant HTML, CSS or JavaScript file.
2. Commit changes to `abu-fatima-barka`.
3. Check the GitHub Pages deployment status under **Actions** or **Settings → Pages**.
4. Test the site on a phone and desktop after deployment.

© ABF Car Accessories · Barka, Oman
