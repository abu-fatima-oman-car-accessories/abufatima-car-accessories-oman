# ABU FATIMA secure authentication setup

The ABF-SMART-PRO Supabase project is created and active. The profile table, signup trigger, and row-level security policy have been applied and verified. The website's Supabase browser configuration is present on the development branch; it is not yet published to the live site.

## Project details

- Supabase project: `ABF-SMART-PRO`
- Project reference: `zuvjvhomjqgyvmutakqu`
- Project URL: `https://zuvjvhomjqgyvmutakqu.supabase.co`
- Browser key: public publishable key in `supabase-config.js` (safe for browser use; never replace it with a secret key).

## Architecture

- Static site: GitHub Pages (public pages remain public).
- Identity provider: Supabase Auth (email + password, email confirmation and password reset).
- Authorization: PostgreSQL Row Level Security (RLS). UI role labels are not security controls.
- Roles: `owner`, `staff`, `customer`. Public sign-up always creates `customer`.
- Database profile: `public.profiles`, keyed to `auth.users.id`.

## 1. Supabase dashboard settings still required

A trusted project administrator / account owner should:

1. Open Supabase **Authentication → URL Configuration**.
2. Set the Site URL to the exact deployed HTTPS website origin.
3. Add the exact full deployed `/auth.html` URL to Redirect URLs. Include the repository path if using GitHub Pages. Do not use a guessed custom domain.
4. Open **Authentication → Providers → Email** and enable email/password and email confirmation.
5. Review **Authentication → Email Templates**. Confirmation links must honor `{{ .RedirectTo }}` when the browser passes `emailRedirectTo`.
6. Configure a trusted custom SMTP provider before production. The built-in sender is rate-limited and is not intended for a production customer workflow.

## 2. Database status

The migration `abf_profiles_auth_foundation` has been applied successfully.

It creates `public.profiles` with:
- UUID primary key referencing `auth.users(id)`
- `full_name`
- role constrained to `owner`, `staff`, or `customer`
- timestamps

RLS is enabled. Signed-in users can read only their own profile. Browser clients have no profile INSERT, UPDATE, or DELETE privileges, preventing self-promotion. A trusted database trigger creates each new user's profile as `customer`.

## 3. Create owner and staff accounts safely

Do not provide a public role selector or public staff registration.

1. In Supabase **Authentication → Users**, invite the owner's email address and complete the invitation.
2. In SQL Editor, confirm the invited user exists, then assign the owner role using the actual Auth user UUID:

```sql
update public.profiles
set role = 'owner', updated_at = now()
where id = 'REPLACE-WITH-AUTH-USER-UUID';
```

3. Repeat for staff accounts with role `staff`.
4. Enable MFA for owner accounts where supported and maintain secure account recovery.

Only a trusted project administrator should run role changes. Never put a service_role key or Supabase secret key in browser code or this repository.

## 4. Shared AI gateway access

The gateway also checks the administrator-managed JWT `app_metadata.abf_apps` claim. After a user is created, a trusted administrator must assign permitted apps through a secure Supabase Admin workflow. Example claim value:

```json
{"abf_apps":["website","smart-pro"]}
```

Use `["*"]` only for a deliberately authorized account. Never write this claim from browser `user_metadata`. The gateway denies requests when the claim is absent.

The app labels are:
- `smart-pro`
- `website`
- `billing-pro`
- `design-cut-pro`
- `business-automation`

See `abf-ai-gateway/README.md` and `abf-ai-gateway/APP_INTEGRATION.md`.

## 5. Publish and test

1. Review the development branch and merge only after checks pass.
2. Wait for GitHub Pages deployment.
3. Open the deployed `/auth.html`.
4. Test customer registration, email confirmation, sign-in, sign-out and password reset.
5. Invite owner and staff separately and verify their assigned roles.
6. Test each role with separate accounts before adding private inventory, invoices, billing, or customer records.

## Request and credential flow

1. The browser loads the Supabase project URL and public publishable key from `supabase-config.js`.
2. Supabase Auth verifies credentials over HTTPS. Passwords are not stored in this website's JavaScript or in the profile table.
3. Supabase issues and refreshes session tokens. The Supabase JS client persists session state in browser storage by default; protect the site against XSS and never insert untrusted HTML.
4. The account page calls `auth.getUser()` and reads the user's own profile. RLS is the enforcement boundary.
5. The AI gateway validates the signed access token and checks the app permission claim before forwarding a request to OpenAI.

## Production security limitations

- This static-site setup uses browser storage, not HttpOnly cookies. For highly sensitive operations, use a server-side backend/BFF with HttpOnly, Secure, SameSite cookies.
- The gateway still requires Cloudflare configuration, an OpenAI API key added as an encrypted Worker secret, a verified JWT JWKS signing configuration, an exact allowed website origin, and rate limiting.
- An adult account owner must manage OpenAI API billing and create the production API key securely. Never paste the key into chat.
- No live authentication, AI gateway, or Windows application integration is claimed until the website is published and end-to-end tests pass.
