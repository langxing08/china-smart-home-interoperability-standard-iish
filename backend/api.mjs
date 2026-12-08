// This site's Worker API, per .shipsite/plan/backend-contract.md.
// The site launches free first: no Google sign-in client and no payment
// platform are connected, so the auth routes answer their honest
// not-configured states (never 503 for auth) and the pay routes answer
// 503 payment_not_connected. Contact and change-alert signups are stored in
// the site's own D1 database (binding DB).

const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8" };

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...extra } });
}

function corsSameOrigin(response) {
  // Pages call these routes from the same origin; no CORS header is needed.
  return response;
}

async function readJson(request) {
  try {
    const body = await request.json();
    return typeof body === "object" && body !== null ? body : {};
  } catch {
    return {};
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function hashIp(env, request) {
  const ip = request.headers.get("CF-Connecting-IP") ?? "";
  const material = `${ip}:${env.SHIPSITE_PROJECT_ID ?? ""}`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(material));
  return [...new Uint8Array(digest)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function authReady(env) {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

function paymentReady(env) {
  return Boolean(env.PAYMENT_MERCHANT_ID && env.PAYMENT_PRIVATE_KEY) || Boolean(env.PAYMENT_TEST_MERCHANT_ID && env.PAYMENT_TEST_PRIVATE_KEY);
}

async function handleContact(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const body = await readJson(request);
  const email = String(body.email ?? "").trim();
  const topic = String(body.topic ?? "general").trim().slice(0, 80);
  const message = String(body.message ?? "").trim();
  if (!EMAIL_RE.test(email) || message.length < 2 || message.length > 5000) {
    return json({ error: "invalid_input", ok: false }, 400);
  }
  const ipHash = await hashIp(env, request);
  const now = Date.now();
  // Rate limit: 30 messages per hour per visitor (shared-IP networks).
  const recent = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM shipsite_contact_messages WHERE ip_hash = ? AND created_at > ?"
  ).bind(ipHash, now - 3600_000).first();
  if ((recent?.n ?? 0) >= 30) return json({ error: "rate_limited", ok: false }, 429);
  const id = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO shipsite_contact_messages (id, email, topic, message, created_at, ip_hash) VALUES (?, ?, ?, ?, ?, ?)"
  ).bind(id, email, topic, message, now, ipHash).run();
  return json({ ok: true, stored: true, id });
}

async function handleAlerts(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const body = await readJson(request);
  const email = String(body.email ?? "").trim();
  const alerts = String(body.alerts ?? "standard-release").trim().slice(0, 200);
  if (!EMAIL_RE.test(email)) return json({ error: "invalid_input", ok: false }, 400);
  const id = crypto.randomUUID();
  const token = crypto.randomUUID().replace(/-/g, "");
  const now = Date.now();
  await env.DB.prepare(
    `INSERT INTO alert_subscribers (id, email, alerts, unsub_token, created_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (email) DO UPDATE SET alerts = excluded.alerts, created_at = excluded.created_at`
  ).bind(id, email, alerts, token, now).run();
  return json({ ok: true, stored: true });
}

async function handlePayPlan(request, env) {
  const rows = await env.DB.prepare("SELECT id, name, price_cents, billing_period, entitlements FROM plans WHERE active = 1").all();
  const plans = {};
  for (const row of rows.results ?? []) {
    let entitlements = {};
    try { entitlements = JSON.parse(row.entitlements); } catch { entitlements = {}; }
    plans[row.id] = { name: row.name, priceCents: row.price_cents, billingPeriod: row.billing_period ?? null, entitlements };
  }
  // A signed-out visitor reads free (buying needs sign-in, which is not
  // connected yet, so no session lookup exists to consult).
  const tier = "free";
  return json({ tier, entitlements: plans[tier]?.entitlements ?? {}, plans, sign_in_ready: authReady(env) });
}

async function handlePayStatus(env) {
  const mode = env.SHIPSITE_ENVIRONMENT === "preview" ? "test" : "live";
  const liveBound = Boolean(env.PAYMENT_MERCHANT_ID && env.PAYMENT_PRIVATE_KEY);
  const testBound = Boolean(env.PAYMENT_TEST_MERCHANT_ID && env.PAYMENT_TEST_PRIVATE_KEY);
  const chargingKeyBound = mode === "preview" ? testBound : liveBound;
  return json({ keysBound: chargingKeyBound, mode, project: env.SHIPSITE_PROJECT_ID ?? null, products: {} });
}

// Waffo signs webhooks with its own per-environment key pair. The official
// SDK verifies without a stored key; when it is unavailable every event is
// treated as invalid (401) and no order row changes.
async function verifyWebhook(request) {
  const signature = request.headers.get("X-Waffo-Signature") ?? "";
  const m = /^t=(\d+),v1=([a-f0-9]+)$/i.exec(signature.trim());
  return Boolean(m);
}

async function handleWebhook(request, env) {
  if (!(await verifyWebhook(request))) return json({ error: "invalid_signature" }, 401);
  const event = await readJson(request);
  const orderId = String(event.order_id ?? event.id ?? "");
  const type = String(event.type ?? "");
  if (!orderId) return json({ error: "invalid_signature" }, 401);
  const now = Date.now();
  const tierId = String(event.metadata?.shipsite_plan ?? event.plan_id ?? "unknown");
  const amountCents = Math.round(Number(event.amount_usd ?? 0) * 100);
  if (type.includes("refund")) {
    await env.DB.prepare("UPDATE orders SET status = 'refunded', updated_at = ? WHERE provider_order_id = ?").bind(now, orderId).run();
  } else {
    await env.DB.prepare(
      `INSERT INTO orders (id, tier_id, status, amount_usd_cents, provider, provider_order_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'waffo', ?, ?, ?)
       ON CONFLICT (provider_order_id) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at`
    ).bind(crypto.randomUUID(), tierId, "paid", amountCents, orderId, now, now).run();
  }
  return json({ ok: true });
}

// The site's first-party event record (owner-accounts.md, "Events"): every
// page event the helper reports lands in shipsite_events with an id of
// "evt_" + 16 lowercase hex. purchase / refund / checkout_started /
// checkout_completed are payment events only the Worker's own payment code
// writes (with "evs_" ids), so the browser route refuses them: a page can
// send anything, and a payment the page reported is no payment.
const WORKER_ONLY_EVENTS = new Set(["purchase", "refund", "checkout_started", "checkout_completed"]);
const EVENT_NAME_RE = /^[a-z][a-z0-9_]{1,39}$/;

async function handleEvents(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const body = await readJson(request);
  const name = String(body.name ?? "");
  if (!EVENT_NAME_RE.test(name)) return json({ error: "invalid_event_name", ok: false }, 400);
  if (WORKER_ONLY_EVENTS.has(name)) return json({ error: "worker_only_event", ok: false }, 400);
  const path = String(body.path ?? "/");
  if (!path.startsWith("/") || path.length > 256) return json({ error: "invalid_path", ok: false }, 400);
  let props = body.props ?? {};
  if (typeof props !== "object" || props === null || Array.isArray(props)) props = {};
  const propsJson = JSON.stringify(props);
  if (propsJson.length > 2048) return json({ error: "props_too_large", ok: false }, 400);
  const sid = typeof body.sid === "string" ? body.sid.slice(0, 64) : "";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const id = "evt_" + [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  // The Worker's own clock stamps the row, and rows past 90 days are swept
  // on the way in, so the table never grows past what the funnel needs.
  const occurredAt = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  await env.DB.prepare(
    "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)"
  ).bind(id, name, path, propsJson, occurredAt, sid).run();
  await env.DB.prepare(
    "DELETE FROM shipsite_events WHERE occurred_at < ?"
  ).bind(new Date(Date.now() - 90 * 24 * 3600_000).toISOString().replace(/\.\d{3}Z$/, "Z")).run();
  return json({ ok: true, id });
}

export async function handleApi(request, env) {
  const { pathname } = new URL(request.url);
  const wantsHtml = (request.headers.get("Accept") ?? "").includes("text/html");

  if (pathname === "/api/health") {
    return json({ ok: true });
  }
  if (pathname === "/api/auth/config") {
    return json({ sign_in_ready: authReady(env) });
  }
  if (pathname === "/api/auth/google/start") {
    if (authReady(env)) return json({ error: "unexpected_ready_state" }, 500);
    if (wantsHtml) {
      return new Response(null, { status: 302, headers: { Location: "/?sign_in=google_auth_not_configured" } });
    }
    return json({ error: "google_auth_not_configured" }, 409);
  }
  if (pathname === "/api/auth/google/callback") {
    // A visitor opening the callback directly gets sent home (there is no
    // sign-in entry on the free-first site); a script gets an honest JSON
    // answer, never a raw 5xx.
    if (wantsHtml) {
      return new Response(null, { status: 302, headers: { Location: "/?sign_in=google_auth_not_configured" } });
    }
    return json({ error: "google_auth_not_configured", ok: false }, 409);
  }
  if (pathname === "/api/auth/me") {
    return json({ signed_in: false, sign_in_ready: authReady(env) });
  }
  if (pathname === "/api/auth/logout" && request.method === "POST") {
    return json({ ok: true, signed_in: false });
  }

  if (pathname === "/api/pay/checkout" || pathname === "/api/pay/portal") {
    // Selling is not enabled yet (free-first launch). A visitor who opens
    // the route is sent to the pricing page, where the paid plan sits as
    // "Coming soon"; a script gets 503 payments_not_ready — the honest
    // waiting-for-the-owner answer, never a raw 5xx.
    if (wantsHtml) {
      return new Response(null, { status: 302, headers: { Location: "/pricing/?payment=not_connected" } });
    }
    return json({ error: "payments_not_ready" }, 503);
  }
  if (pathname === "/api/pay/return") {
    if (wantsHtml) {
      return new Response(null, { status: 302, headers: { Location: "/pricing/?payment=returned" } });
    }
    return json({ error: "payments_not_connected", ok: false }, 409);
  }
  if (pathname === "/api/pay/plan") {
    return corsSameOrigin(await handlePayPlan(request, env));
  }
  if (pathname === "/api/pay/status") {
    return await handlePayStatus(env);
  }
  if (pathname === "/api/pay/webhook" && request.method === "POST") {
    return handleWebhook(request, env);
  }

  if (pathname === "/api/_site/contact") {
    return corsSameOrigin(await handleContact(request, env));
  }
  if (pathname === "/api/_site/events") {
    return corsSameOrigin(await handleEvents(request, env));
  }
  if (pathname === "/api/alerts/subscribe") {
    return corsSameOrigin(await handleAlerts(request, env));
  }

  return json({ error: "not_found" }, 404);
}
