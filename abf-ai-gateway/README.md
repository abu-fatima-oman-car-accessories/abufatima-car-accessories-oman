# ABF AI Gateway (staging)

This is an isolated Cloudflare Worker scaffold for the ABF applications. It does not modify the live GitHub Pages website or any Windows application.

## Supported app labels

- `smart-pro`
- `website`
- `billing-pro`
- `design-cut-pro`
- `business-automation`

The app label is for routing/audit only; it is **not** proof of app identity. Access is controlled by a valid Supabase authenticated-user JWT.

## Required Cloudflare configuration

Set these Worker variables in the Cloudflare dashboard:

- `SUPABASE_URL`: Supabase project URL (not an email address).
- `ALLOWED_ORIGIN`: exact HTTPS origin of the deployed ABF website, e.g. `https://your-domain.example` (no path or trailing slash).

Add the OpenAI key as an encrypted Worker secret, never as a variable or repository file:

```sh
npx wrangler secret put OPENAI_API_KEY
```

Use an adult account owner's OpenAI Platform project and billing. Do not paste credentials into chat, issues, source code, or GitHub Actions logs.

## Install and test locally

```sh
npm install
npx wrangler login
npm run dev
```

Before deployment, configure the required secrets and variables in a dedicated staging Worker. Do not deploy to production until authentication, CORS, and rate limiting have been reviewed.

## API

- `GET /health`: basic health response.
- `POST /api/ai`: requires an authenticated Supabase access token and `X-ABF-App` header.

Example request:

```http
POST /api/ai
Authorization: Bearer <SUPABASE_ACCESS_TOKEN>
Content-Type: application/json
X-ABF-App: website

{"message":"What car tint services do you offer?"}
```

The gateway limits message length, uses the OpenAI Responses API with `store: false`, and does not persist prompts. Configure Cloudflare rate limiting and abuse protection before exposing the endpoint publicly.

## Important limitations before production

1. Confirm the Supabase project's JWT signing configuration supports JWKS at `/auth/v1/.well-known/jwks.json`. If the project uses a legacy symmetric signing secret, implement server-side token verification with the appropriate secure method before deployment; never put the JWT secret in browser code.
2. Add Cloudflare rate limiting (per IP and, where available, authenticated user) and a spend/usage budget.
3. Add an explicit server-side authorization policy for which authenticated users may access each app. The app header is not a security boundary.
4. Add request timeouts, structured redacted logs, and monitoring.
5. Validate the selected model against the adult owner's OpenAI project access.
6. Never expose the OpenAI key to browser JavaScript or package it in Windows executables.
