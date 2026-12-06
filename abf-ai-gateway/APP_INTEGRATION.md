# Connect an ABF application to the shared AI gateway

The shared gateway endpoint is deployed only after an adult account owner completes Cloudflare setup. Do not call it from an app until the Worker URL is known and production controls are enabled.

## Browser JavaScript example

Use the existing Supabase client and the access token from the current signed-in session. The app slug must match one of the supported values exactly.

```js
async function askAbfAi({ supabase, gatewayUrl, appSlug, message }) {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  const accessToken = data.session?.access_token;
  if (!accessToken) throw new Error("Please sign in first.");

  const response = await fetch(new URL("/api/ai", gatewayUrl), {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-ABF-App": appSlug
    },
    body: JSON.stringify({ message })
  });

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || "AI request failed.");
  }
  return result.response;
}
```

## App slugs

| ABF application | Slug |
| --- | --- |
| ABF SMART PRO | `smart-pro` |
| ABF website | `website` |
| ABU FATIMA BILLING PRO | `billing-pro` |
| ABU FATIMA DESIGN & CUT PRO | `design-cut-pro` |
| ABF Business Automation | `business-automation` |

## Important

- The gateway URL is a deployment value; do not invent or hardcode a placeholder as a working URL.
- The user must be signed in with Supabase.
- A trusted administrator must assign the app slug in the user's Supabase `app_metadata.abf_apps` claim. Example: `["website","smart-pro"]`.
- Do not use user-editable `user_metadata` for authorization.
- Never put an OpenAI API key in a browser app, GitHub repository, or Windows executable.
- Do not send passwords, payment card data, or other highly sensitive customer information to the AI endpoint.
- Apply per-app access checks and server-side business rules before allowing AI output to trigger business actions.
