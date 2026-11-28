# ABU FATIMA secure authentication setup

This change adds a Supabase Auth sign-in/customer registration screen and a database-backed role profile foundation. It does **not** make authentication live until the Supabase project is configured and the SQL is applied.

## Architecture

- Static site: GitHub Pages (public pages remain public).
- Identity provider: Supabase Auth (email + password, email confirmation and password reset).
- Authorization: PostgreSQL Row Level Security (RLS) in Supabase. UI role labels are not security controls.
- Roles: `owner`, `staff`, `customer`. Public sign-up always creates `customer`.
- Database profile: `public.profiles`, keyed to `auth.users.id`.

## 1. Create/configure Supabase

1. Create a Supabase project in the Supabase dashboard.
2. Open **Project Settings → API** and copy the Project URL and publishable (or legacy anon/public) key.
3. Edit `supabase-config.js` and replace both placeholders.
4. The publishable/anon key is designed to be public in browser code. **Never use the service_role/secret key** in this repository, HTML, JavaScript, or GitHub Pages.
5. In **Authentication → URL Configuration**, set the Site URL to your deployed website origin and add the exact deployed `/auth.html` URL to Redirect URLs.
6. In **Authentication → Providers → Email**, enable email/password and email confirmation. Configure SMTP before production so confirmation/reset emails reliably reach customers.

## 2. Create the database profile and RLS

Open Supabase **SQL Editor**, review and run `supabase/schema.sql`.

The trigger creates a profile with role `customer` for every new Auth user. The only profile read policy lets a user read their own row. There are intentionally no browser-side profile insert/update/delete policies, so a customer cannot change their role to owner or staff.

## 3. Create owner and staff accounts safely

Do not provide a public role selector or public staff registration.

1. In Supabase **Authentication → Users**, invite the owner's email address. Complete the invite.
2. In SQL Editor, confirm the invited user exists, then assign the owner role using the actual Auth user UUID:

```sql
update public.profiles
set role = 'owner', updated_at = now()
where id = 'REPLACE-WITH-AUTH-USER-UUID';
```

3. Repeat for staff accounts, using role `staff`. Invite staff from the dashboard; never share an owner password.
4. Keep at least two trusted owner recovery methods and enable MFA for owner accounts in Supabase Auth where supported.

Only a trusted project administrator should run role changes. Do not expose a role-management query or Supabase service key to the browser.

## 4. Publish and test

1. Commit these files to the repository and merge the feature branch after review.
2. Wait for GitHub Pages deployment.
3. Open `https://YOUR-DOMAIN/auth.html`.
4. Test customer registration, email confirmation, sign-in, sign-out and password reset.
5. Invite owner and staff separately and verify their profile roles.
6. Test access using separate customer/staff/owner accounts before adding private inventory, billing or customer data.

## Request and credential flow

1. The browser loads Supabase's public URL and publishable/anon key from `supabase-config.js`.
2. Supabase Auth receives sign-in/sign-up requests over HTTPS and verifies passwords. Passwords are not stored in this website's JavaScript or database tables.
3. Supabase issues and refreshes the user's session tokens. The Supabase JS client persists the session in browser storage by default; this is convenient for a static site but tokens are accessible to same-origin JavaScript. Protect the site against XSS and never place untrusted HTML into the page.
4. After sign-in, the app calls `auth.getUser()` and reads the user's own profile. Database RLS is the enforcement boundary.
5. Each future private table must have RLS enabled with role-aware policies. Hiding a button or page is not authorization.

## Important production security limitation

This is a browser-based Supabase integration. Supabase JS stores session state in browser storage by default, not in HttpOnly cookies. For stronger protection of highly sensitive business operations, add a server-side backend/BFF that uses HttpOnly, Secure, SameSite cookies and keeps privileged secrets server-side. The Supabase service_role key must never be shipped to GitHub Pages.

## What this first phase does not yet include

- Private inventory, invoices, customer records or staff management tables.
- A role-specific owner/staff dashboard or server-side privileged user invitation workflow.
- Rate limiting beyond Supabase Auth's provider controls, audit reporting, or a custom backend.
- Automatic production configuration: project URL/key and email provider must be supplied by the repository owner.

The customer account form cannot create owner/staff users. Role assignment is intentionally an administrator-only operation.
