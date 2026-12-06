import { createRemoteJWKSet, jwtVerify } from "jose";

interface Env {
  OPENAI_API_KEY: string;
  SUPABASE_URL: string;
  ALLOWED_ORIGIN: string;
  OPENAI_MODEL?: string;
}

const ALLOWED_APPS = new Set([
  "smart-pro",
  "website",
  "billing-pro",
  "design-cut-pro",
  "business-automation",
]);
const MAX_MESSAGE_CHARS = 6000;
const MAX_REQUEST_BYTES = 16_384;
const UPSTREAM_TIMEOUT_MS = 20_000;

let jwksCache: ReturnType<typeof createRemoteJWKSet> | undefined;

function getJwks(issuer: string) {
  if (!jwksCache) {
    jwksCache = createRemoteJWKSet(new URL(issuer + "/.well-known/jwks.json"));
  }
  return jwksCache;
}

function responseHeaders(origin: string, env: Env): HeadersInit {
  const allowed = origin === env.ALLOWED_ORIGIN;
  return {
    "Access-Control-Allow-Origin": allowed ? origin : "null",
    "Access-Control-Allow-Methods": "POST, OPTIONS, GET",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, X-ABF-App",
    "Vary": "Origin",
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  };
}

function json(data: unknown, status: number, headers: HeadersInit): Response {
  return new Response(JSON.stringify(data), { status, headers });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get("Origin") ?? "";
    const headers = responseHeaders(origin, env);
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      if (!env.ALLOWED_ORIGIN || origin !== env.ALLOWED_ORIGIN) {
        return new Response(null, { status: 403 });
      }
      return new Response(null, { status: 204, headers });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json({ ok: true, service: "abf-ai-gateway" }, 200, headers);
    }

    if (url.pathname !== "/api/ai" || request.method !== "POST") {
      return json({ error: "Not found" }, 404, headers);
    }

    if (!env.OPENAI_API_KEY || !env.SUPABASE_URL || !env.ALLOWED_ORIGIN) {
      return json({ error: "Gateway configuration incomplete" }, 503, headers);
    }
    if (origin !== env.ALLOWED_ORIGIN) {
      return json({ error: "Origin not allowed" }, 403, headers);
    }

    const app = request.headers.get("X-ABF-App") ?? "";
    if (!ALLOWED_APPS.has(app)) {
      return json({ error: "Unknown application" }, 400, headers);
    }

    const authorization = request.headers.get("Authorization") ?? "";
    if (!authorization.startsWith("Bearer ")) {
      return json({ error: "Sign-in required" }, 401, headers);
    }

    const issuer = env.SUPABASE_URL.replace(/\/$/, "") + "/auth/v1";
    let claims: Record<string, unknown>;
    try {
      const verified = await jwtVerify(
        authorization.slice(7),
        getJwks(issuer),
        { issuer, audience: "authenticated" },
      );
      claims = verified.payload as Record<string, unknown>;
    } catch {
      return json({ error: "Invalid or expired sign-in session" }, 401, headers);
    }

    if (claims.role !== "authenticated" || typeof claims.sub !== "string") {
      return json({ error: "Invalid user session" }, 401, headers);
    }

    // App permissions must be assigned by a trusted administrator in Supabase
    // app_metadata. User-editable user_metadata is deliberately never trusted.
    const appMetadata = claims.app_metadata;
    const permittedApps =
      appMetadata && typeof appMetadata === "object"
        ? (appMetadata as Record<string, unknown>).abf_apps
        : undefined;
    if (
      !Array.isArray(permittedApps) ||
      !(permittedApps.includes(app) || permittedApps.includes("*"))
    ) {
      return json({ error: "This account is not enabled for this ABF application" }, 403, headers);
    }

    const contentLength = Number(request.headers.get("Content-Length") ?? "0");
    if (contentLength > MAX_REQUEST_BYTES) {
      return json({ error: "Request is too large" }, 413, headers);
    }

    let body: { message?: unknown };
    try {
      body = await request.json() as { message?: unknown };
    } catch {
      return json({ error: "Invalid JSON request" }, 400, headers);
    }

    if (typeof body.message !== "string" || body.message.trim().length === 0) {
      return json({ error: "A message is required" }, 400, headers);
    }
    if (body.message.length > MAX_MESSAGE_CHARS) {
      return json({ error: "Message is too long" }, 413, headers);
    }

    try {
      const upstream = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + env.OPENAI_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: env.OPENAI_MODEL || "gpt-4.1-mini",
          input: body.message,
          max_output_tokens: 700,
          store: false,
        }),
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });

      if (!upstream.ok) {
        return json({ error: "AI service request failed" }, 502, headers);
      }

      const result = await upstream.json() as { output_text?: string };
      return json({
        ok: true,
        app,
        response: result.output_text ?? "",
      }, 200, headers);
    } catch {
      return json({ error: "AI service temporarily unavailable" }, 502, headers);
    }
  },
};
