function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...extra,
    },
  });
}

export async function recordExport(request) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad_json" }, 400);
  }
  const voice = typeof body.voice === "string" ? body.voice.slice(0, 40) : "";
  const words = Number.isFinite(body.words) ? Math.max(0, Math.round(body.words)) : 0;
  const seconds = Number.isFinite(body.seconds) ? Math.max(0, Math.round(body.seconds)) : 0;
  const peakDb = Number.isFinite(body.peakDb) ? body.peakDb : null;
  const kind = typeof body.kind === "string" ? body.kind.slice(0, 20) : "";
  return json({ ok: true, recorded: true, voice, words, seconds, peakDb, kind });
}

export async function storeContact(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  let body;
  const type = request.headers.get("content-type") || "";
  try {
    if (type.includes("application/json")) body = await request.json();
    else body = Object.fromEntries(await request.formData());
  } catch {
    return json({ error: "bad_body" }, 400);
  }
  const email = String(body.email || "").trim().slice(0, 200);
  const message = String(body.message || "").trim().slice(0, 8000);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 2) {
    return json({ ok: false, error: "missing_fields" }, 400);
  }
  if (!env.DB) return json({ ok: false, error: "storage_unavailable" }, 503);
  await env.DB.prepare(
    "INSERT INTO contact_messages (email, message, page) VALUES (?, ?, ?)",
  ).bind(email, message, String(body.page || "/contact/").slice(0, 200)).run();
  return json({ ok: true, stored: true });
}

export function payClosed() {
  return json({
    error: "sales_closed",
    reason: "no_domain",
    message: "Paid plans are not open yet. Preview stays free in the browser.",
  }, 503);
}

export function payPlan() {
  return json({
    project: null,
    sales: "closed",
    plans: [
      { id: "free", price: 0, exports: "preview only", mp3: false },
      { id: "export-pass", price: 9, period: "month", exports: 8, mp3: true },
      { id: "author", price: 19, period: "month", exports: 40, mp3: true },
    ],
  });
}
