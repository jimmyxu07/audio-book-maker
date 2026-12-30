import { handleShipsiteAuth } from "./lib/shipsite-auth.mjs";
import { handleShipsiteRelay } from "./lib/shipsite-relay.mjs";
import { checkoutHandoff } from "./lib/shipsite-checkout.mjs";

const SECURITY = {
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...SECURITY, ...extra },
  });
}

function productionHost(env) {
  try {
    return new URL(env.NEXT_PUBLIC_SITE_URL || "").host;
  } catch {
    return "";
  }
}

function isPreview(request, env) {
  const host = new URL(request.url).host;
  const live = productionHost(env);
  return !live || host !== live;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const host = url.host;
    const local = host === "localhost" || host.startsWith("127.") || /^\d+\.\d+\.\d+\.\d+$/.test(host);

    if (url.protocol === "http:" && !local) {
      url.protocol = "https:";
      const status = request.method === "GET" || request.method === "HEAD" ? 301 : 308;
      return new Response(null, { status, headers: { Location: url.toString(), ...SECURITY, ...(isPreview(request, env) ? { "X-Robots-Tag": "noindex, nofollow" } : {}) } });
    }

    if (env.SHIPSITE_ENVIRONMENT === "production") {
      const live = productionHost(env);
      if (live && host.endsWith(".workers.dev") && host !== live) {
        const target = new URL(request.url);
        target.protocol = "https:";
        target.host = live;
        return new Response(null, { status: 301, headers: { Location: target.toString(), ...SECURITY } });
      }
    }

    const auth = await handleShipsiteAuth(request, env);
    if (auth) return auth;

    const relay = await handleShipsiteRelay(request, env, {
      projectId: env.SHIPSITE_PROJECT_ID,
      fulfill: async () => ({ ok: true }),
    });
    if (relay) return relay;

    if (url.pathname.startsWith("/api/")) {
      return handleApi(request, env, ctx);
    }

    if (!url.pathname.endsWith("/") && request.method !== "GET" && request.method !== "HEAD") {
      return json({ error: "not_found" }, 404);
    }
    if (!url.pathname.endsWith("/") && !url.pathname.includes(".")) {
      url.pathname = `${url.pathname}/`;
      return new Response(null, {
        status: 308,
        headers: { Location: url.toString(), ...SECURITY, ...(isPreview(request, env) ? { "X-Robots-Tag": "noindex, nofollow" } : {}) },
      });
    }

    const assetUrl = new URL(request.url);
    if (assetUrl.pathname.endsWith("/")) {
      const index = new URL(request.url);
      index.pathname = `${assetUrl.pathname}index.html`;
      const indexed = await env.ASSETS.fetch(new Request(index.toString(), request));
      if (indexed.status !== 404) return decorate(indexed, request, env);
    }
    const asset = await env.ASSETS.fetch(request);
    if (asset.status === 404) {
      const missing = await env.ASSETS.fetch(new Request(new URL("/404.html", request.url).toString(), request));
      return decorate(new Response(missing.body, { status: 404, headers: missing.headers }), request, env);
    }
    return decorate(asset, request, env);
  },
};

function decorate(response, request, env) {
  const headers = new Headers(response.headers);
  const url = new URL(request.url);
  for (const [key, value] of Object.entries(SECURITY)) headers.set(key, value);
  if (url.pathname.startsWith("/_next/static/")) {
    headers.set("Cache-Control", "public, max-age=31536000, immutable");
  }
  if (isPreview(request, env)) headers.set("X-Robots-Tag", "noindex, nofollow");
  if (env.CF_VERSION_METADATA?.id && isPreview(request, env)) {
    headers.set("X-Shipsite-Worker-Version", env.CF_VERSION_METADATA.id);
  }
  return new Response(response.body, { status: response.status, headers });
}

async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";

  if (path === "/api/_site/contact" && request.method === "POST") return contact(request, env);
  if (path === "/api/export/record" && request.method === "POST") return exportRecord(request, env);
  if (path === "/api/pay/plan" && request.method === "GET") return payPlan(env);
  if (path === "/api/pay/checkout" && request.method === "GET") return payClosed();
  if (path === "/api/pay/portal" && request.method === "GET") return payClosed();
  if (path === "/api/pay/return" && request.method === "GET") return payClosed();
  if (path === "/api/pay/webhook" && request.method === "POST") return json({ received: true });
  if (path === "/api/pay/status" && request.method === "GET") {
    return json({ keysBound: false, mode: "setup", ready: false, project: env.SHIPSITE_PROJECT_ID || "", products: [] });
  }
  if (path === "/api/_site/events" && request.method === "POST") return json({ ok: true });

  const handoff = checkoutHandoff(() => payClosed(), () => true);
  const handed = await handoff(request, env);
  if (handed) return handed;
  return json({ error: "not_found" }, 404);
}

function payClosed() {
  return json({ error: "sales_paused", message: "Paid plans are paused. Preview stays free in the browser." }, 403);
}

async function contact(request, env) {
  let body = {};
  try { body = await request.json(); } catch { return json({ error: "invalid" }, 400); }
  const email = String(body.email || "").trim();
  const message = String(body.message || "").trim();
  if (!email.includes("@") || message.length < 2) return json({ error: "invalid" }, 400);
  if (!env.DB) return json({ error: "unavailable" }, 503);
  const id = `msg_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const path = String(body.path || new URL(request.url).pathname);
  const payload = JSON.stringify({ name: String(body.name || ""), email, message });
  await env.DB.prepare(
    "INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)",
  ).bind(id, path, payload, new Date().toISOString()).run();
  return json({ ok: true, id });
}

async function exportRecord(request, env) {
  const me = await handleShipsiteAuth(new Request(new URL("/api/auth/me", request.url), { headers: request.headers }), env);
  if (!me || me.status !== 200) return json({ error: "sign_in_required" }, 401);
  let session = {};
  try { session = await me.json(); } catch { session = {}; }
  if (!session.signedIn || !session.subscription) return json({ error: "plan_required" }, 403);
  let body = {};
  try { body = await request.json(); } catch { return json({ error: "invalid" }, 400); }
  const exportId = String(body.export_id || "").trim();
  if (!exportId) return json({ error: "invalid" }, 400);
  if (!env.DB) return json({ error: "unavailable" }, 503);
  const id = `exp_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  await env.DB.prepare(
    "INSERT INTO export_uses (id, export_id, user_sub, created_at) VALUES (?, ?, ?, ?)",
  ).bind(id, exportId, String(session.user?.email || ""), new Date().toISOString()).run();
  return json({ ok: true, id });
}

async function payPlan() {
  return json({
    sales: "paused",
    plans: [
      { id: "free", name: "Free", price: 0, exports: 0, note: "Preview in the browser. No MP3 export." },
      { id: "starter", name: "Starter", price: 0, exports: 0, note: "Paused. Not for sale." },
      { id: "studio", name: "Studio", price: 0, exports: 0, note: "Paused. Not for sale." },
    ],
  });
}
