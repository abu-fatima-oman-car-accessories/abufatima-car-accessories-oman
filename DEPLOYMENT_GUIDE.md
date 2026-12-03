# ABF Car Accessories — deployment and operations guide

This repository contains the public ABF Car Accessories website for Barka, Oman.

## Repository and branch

- Repository: https://github.com/abu-fatima-oman-car-accessories/abufatima-car-accessories-oman
- Production branch: `abu-fatima-barka`
- Main page: `index.html`
- Customer sign-in page: `auth.html`

Do not follow older instructions referring to the unrelated `m-website-creation` repository or its `main` branch.

## Automatic checks and deployment

The repository uses GitHub Actions:

1. Every pull request targeting `abu-fatima-barka` runs the **Site checks** workflow.
2. The checks validate required website files, local HTML links and anchors, and JavaScript syntax.
3. After changes are merged or pushed to `abu-fatima-barka`, the **Deploy Jekyll with GitHub Pages dependencies preinstalled** workflow builds and deploys the site.
4. Review both workflows in the repository's **Actions** tab. A successful check does not replace testing the deployed site in a browser.

### GitHub Pages configuration

Open **Settings → Pages** in this repository and confirm that **Build and deployment → Source** is set to **GitHub Actions**. The deployment workflow is configured for the `abu-fatima-barka` branch.

The expected project Pages address follows this format:
`https://abu-fatima-oman-car-accessories.github.io/abufatima-car-accessories-oman/`

Use the actual URL displayed in **Settings → Pages** as the authoritative address. Do not assume a custom domain is active.

## Contact and enquiry handling

The current public website does not contain an email/contact submission form. Enquiries are directed to the published business phone and WhatsApp links. Do not tell customers that an email form is active.

- Phone: +968 9465 2319
- Additional phone: +968 7718 2319
- WhatsApp: https://wa.me/96894652319

If an online form is added later, connect it to a verified form provider or a protected backend, configure spam protection, and test successful and failed submissions before advertising it.

## Supabase authentication

The `auth.html` account page is a foundation only. It remains unavailable until a real Supabase project URL and public publishable/anon key are configured in `supabase-config.js`, and `supabase/schema.sql` has been reviewed and applied in the correct Supabase project.

- Never put a Supabase `service_role` key or any private secret in browser code.
- Configure the exact deployed website URL and `auth.html` redirect URL in Supabase Auth.
- Configure trusted SMTP before relying on customer confirmation and password-reset email delivery.
- Test registration, email confirmation, sign-in, sign-out and password recovery with test accounts.
- Assign owner/staff roles only through trusted administrator access.

See [AUTHENTICATION_SETUP.md](AUTHENTICATION_SETUP.md) for the full setup and security checklist.

## Custom domain

The custom domain `abufatimaoman.com` must not be enabled until GitHub confirms domain ownership and the DNS records are correct. Resolve any existing domain-verification conflict first. Then add the domain in **Settings → Pages**, configure the DNS records GitHub specifies, and verify HTTPS before publishing it.

## Release checklist

- [ ] Open a pull request against `abu-fatima-barka`.
- [ ] Confirm **Site checks** passes.
- [ ] Review the code changes and merge the pull request.
- [ ] Confirm the GitHub Pages deployment workflow succeeds.
- [ ] Open the URL shown in **Settings → Pages**.
- [ ] Test the home page, navigation, phone/WhatsApp links and mobile layout.
- [ ] Test authentication only after completing the Supabase configuration.
- [ ] Check the custom domain separately; do not assume it is configured.

## Updating the website

1. Create a feature branch from `abu-fatima-barka`.
2. Make and review the change.
3. Open a pull request targeting `abu-fatima-barka`.
4. Fix any failed automated checks.
5. Merge only after reviewing the changes.
6. Confirm the production deployment succeeds.
