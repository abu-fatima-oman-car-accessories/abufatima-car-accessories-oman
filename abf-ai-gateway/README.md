# ABF AI Gateway (staging)

A shared Cloudflare Worker gateway for ABF SMART PRO, the website, Billing PRO, Design & Cut PRO, and Business Automation. It keeps the OpenAI API key server-side and verifies Supabase access tokens before making AI requests.

## Supported app labels

- `smart-pro`
- `website`
- `billing-pro`
- `design-cut-pro`
- `business-automation`

The app label is not proof of app identity. A valid Supabase JWT is required, and each user must also have the requested app in the administrator-managed `app_metadata.abf_apps` claim. User-editable `user_metadata` is never used for authorization.

## Required Cloudflare configuration

The Supabase project URL and model are in `wrangler.toml`. Set this Worker variable in Cloudflare:

- `ALLOWED_ORIGIN`: exact HTTPS origin of the deployed ABF website (scheme + hostname only; no path or trailing slash). Do not guess this value.

Add the OpenAI key as an encrypted Worker secret, never as a variable or repository file:

```sh
npx wrangler secret put OPENAI_API_KEY
```

Use an adult account owner's OpenAI Platform project and billing. The API key must be created and managed by the account owner; never paste it into chat, source code, issues, or GitHub Actions logs.

## Supabase prerequisites

1. The Supabase project is `ABF-SMART-PRO` (`zuvjvhomjqgyvmutakqu`).
2. Confirm the project's JWT signing keys support the JWKS endpoint at `/auth/v1/.well-known/jwks.json`. If the project uses a legacy symmetric signing secret, do not deploy this verifier until an appropriate secure verification approach is configured.
3. After creating an Auth user, a trusted administrator must assign `app_metadata.abf_apps` using Supabase's Admin API/dashboard or a secure admin-only workflow. Example claim value: `["website","smart-pro"]`. Use `["*"]` only for a deliberately authorized owner account. Never let a browser client write this claim.
4. Public sign-ups are customer accounts only. Role and app access assignment are administrator-controlled.

## Install and test locally

```sh
npm install
npx wrangler login
npm run typecheck
npm run dev
```

Deploy first to a dedicated staging Worker only after setting the variables and encrypted secret. Do not deploy to production until the JWT signing algorithm, CORS origin, authorization claims, and rate limiting have been verified.

## API

- `GET /health`: basic health response.
- `POST /api/ai`: requires a valid Supabase access token, allowed origin, known app label, and explicit app permission.

Example request:

```http
POST /api/ai
Authorization: Bearer <SUPABASE_ACCESS_TOKEN>
Content-Type: application/json
X-ABF-App: website

{"message":"What car tint services do you offer?"}
```

The gateway limits message length and request size, enforces a 20-second upstream timeout, uses the OpenAI Responses API with `store: false`, and does not persist prompts.

## Production controls still required

1. Configure Cloudflare rate limiting and abuse protection (per IP and, where possible, per authenticated user).
2. Set an OpenAI usage budget and alerts in the account owner's project.
3. Confirm JWKS verification works for the project's active signing key.
4. Add monitoring and a redacted error log policy.
5. Validate model availability and account billing before production use.
6. Never expose the OpenAI key or any Supabase secret/service-role key to browser JavaScript or Windows executables.
