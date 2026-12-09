// This site's Worker API, per .shipsite/plan/backend-contract.md.
// The site sells its paid plans (pricing contract monetization/1.3) through
// its own /api/pay routes on the owner's Waffo account: until the payment
// keys for this environment are bound the pay routes answer their honest
// payments_not_ready state, and once they are bound checkout opens the
// provider's hosted page. Google sign-in is not connected (free-first
// launch): the auth routes answer their honest not-configured states.
// Contact and change-alert signups are stored in the site's own D1
// database (binding DB).

import { WaffoPancake, verifyWebhook } from "@waffo/pancake-ts";
import clauseLibrary from "../lib/datasets/clause-library.json" with { type: "json" };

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

// The paid plans sell through the owner's Waffo account. The Worker picks
// its keys and product ids by the environment it runs in — test keys and
// test products on the preview, live keys and live products in production —
// never by which keys it happens to find (owner-accounts.md, "Payments").
// Product ids are created once by scripts/waffo-setup.mjs (each tagged with
// this project's and the tier's id) and carried to the Worker as
// WAFFO_PRODUCT_* vars in wrangler.toml.
// The catalog the pricing contract sells: Free $0; Pro $79/mo (+$790/yr);
// Team $199/mo (+$1990/yr); Single Part $99 once; All Five Parts $395 once.
const SUBSCRIPTION_TIERS = new Set(["pro", "team"]);
const ONE_TIME_TIERS = new Set(["single-part", "all-five-parts"]);

function paymentClient(env) {
  const preview = env.SHIPSITE_ENVIRONMENT === "preview";
  const merchantId = preview ? env.PAYMENT_TEST_MERCHANT_ID : env.PAYMENT_MERCHANT_ID;
  const privateKey = preview ? env.PAYMENT_TEST_PRIVATE_KEY : env.PAYMENT_PRIVATE_KEY;
  if (!merchantId || !privateKey) return null;
  return new WaffoPancake({ merchantId, privateKey });
}

function productTierMap(env) {
  return {
    pro: env.WAFFO_PRODUCT_PRO ?? "",
    "pro-annual": env.WAFFO_PRODUCT_PRO_ANNUAL ?? "",
    team: env.WAFFO_PRODUCT_TEAM ?? "",
    "team-annual": env.WAFFO_PRODUCT_TEAM_ANNUAL ?? "",
    "single-part": env.WAFFO_PRODUCT_SINGLE_PART ?? "",
    "all-five-parts": env.WAFFO_PRODUCT_ALL_FIVE_PARTS ?? "",
  };
}

// plan id -> the tier (and so the product) being bought.
function resolveTier(plan) {
  const id = String(plan ?? "").trim();
  if (id === "professional") return "pro";
  if (SUBSCRIPTION_TIERS.has(id) || ONE_TIME_TIERS.has(id) || id.endsWith("-annual")) return id;
  return null;
}

// Payment-funnel events are written by the Worker only ("evs_" ids); the
// checkout handler starts them, the webhook completes them. A delivery that
// carries an event id writes under that id, so a redelivery is a no-op.
async function recordWorkerEvent(env, name, path, props) {
  try {
    const id = props.event_id
      ? `evs_${name}_${String(props.event_id).slice(0, 40)}`
      : "evs_" + [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const occurredAt = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
    await env.DB.prepare(
      "INSERT OR IGNORE INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(id, name, path, JSON.stringify(props), occurredAt, "").run();
  } catch (error) {
    console.warn(`event-write-failed:${name}: ${error?.message ?? error}`);
  }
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
  // Free reading needs no account: a signed-out visitor (there is no
  // sign-in on this site) reads on the free tier. The answer keeps the
  // contract's response schema (tier, entitlements, plans, sign_in_ready);
  // the free tier's own entitlements carry what reading allows.
  const tier = "free";
  const entitlements = plans[tier]?.entitlements ?? {};
  return json({
    tier,
    entitlements,
    plans,
    sign_in_ready: authReady(env),
  });
}

async function handlePayStatus(env) {
  const preview = env.SHIPSITE_ENVIRONMENT === "preview";
  const mode = preview ? "test" : "live";
  const keysBound = preview
    ? Boolean(env.PAYMENT_TEST_MERCHANT_ID && env.PAYMENT_TEST_PRIVATE_KEY)
    : Boolean(env.PAYMENT_MERCHANT_ID && env.PAYMENT_PRIVATE_KEY);
  const products = {};
  for (const [tier, id] of Object.entries(productTierMap(env))) {
    if (id) products[tier] = id;
  }
  return json({ keysBound, mode, project: env.SHIPSITE_PROJECT_ID ?? null, products });
}

// The checkout route the pricing page's purchase buttons use (POST from the
// page's own script, GET from the anchor). While the payment platform is not
// connected for this environment it answers 503 payments_not_ready (the
// honest waiting-for-the-owner answer, never a raw 5xx); a browser that
// lands on it directly is sent back to the pricing page. Once connected, it
// opens the provider's hosted checkout for the tier the visitor picked.
async function handlePayCheckout(request, env) {
  const wantsHtml = (request.headers.get("Accept") ?? "").includes("text/html");
  if (request.method !== "POST" && request.method !== "GET") {
    return json({ error: "method_not_allowed" }, 405);
  }
  const pay = paymentClient(env);
  if (!pay) {
    if (request.method === "GET" && wantsHtml) {
      return new Response(null, { status: 302, headers: { Location: "/pricing/?payment=not_connected" } });
    }
    return json({ error: "payments_not_ready" }, 503);
  }
  const body = request.method === "POST"
    ? await readJson(request)
    : Object.fromEntries(new URL(request.url).searchParams);
  const tier = resolveTier(body.plan ?? body.tier);
  if (!tier) return json({ error: "invalid_plan", ok: false }, 400);
  const productId = productTierMap(env)[tier];
  if (!productId) return json({ error: "payments_not_ready" }, 503);
  const origin = env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
  const ref = {};
  for (const key of ["sfr", "offer", "variant", "moment"]) {
    const value = String(body[key] ?? "").trim().slice(0, 64);
    if (value) ref[key] = value;
  }
  try {
    const session = await pay.checkout.anonymous.create({
      productId,
      currency: "USD",
      successUrl: `${origin}/api/pay/return`,
      metadata: {
        shipsite_project_id: env.SHIPSITE_PROJECT_ID ?? "",
        shipsite_tier_id: tier,
        shipsite_plan: tier,
        ...ref,
      },
    });
    const checkoutUrl = session?.checkoutUrl ?? session?.checkout_url ?? "";
    const sessionId = session?.sessionId ?? session?.session_id ?? "";
    if (!checkoutUrl) throw new Error("no checkout url in provider answer");
    await recordWorkerEvent(env, "checkout_started", "/pricing", { plan: tier, session_id: sessionId });
    // A browser that followed the pricing page's checkout link lands on the
    // provider's hosted page; a script gets the checkout URL as JSON.
    if (request.method === "GET" && wantsHtml) {
      return new Response(null, { status: 302, headers: { Location: checkoutUrl } });
    }
    return json({ ok: true, checkoutUrl, sessionId });
  } catch (error) {
    console.warn(`checkout-failed:${tier}: ${error?.message ?? error}`);
    if (request.method === "GET" && wantsHtml) {
      return new Response(null, { status: 302, headers: { Location: "/pricing/?payment=checkout_failed" } });
    }
    return json({ error: "checkout_failed", ok: false }, 502);
  }
}

// Back from the provider's hosted checkout. There is no entitlement to
// grant here (reading stays free; the webhook records the purchase), so the
// visitor lands back on the pricing page with a quiet marker.
async function handlePayReturn(request, env) {
  if ((request.headers.get("Accept") ?? "").includes("text/html")) {
    return new Response(null, { status: 302, headers: { Location: "/pricing/?payment=returned" } });
  }
  return json({ error: "payments_not_connected", ok: false }, 409);
}

// Billing management for a past purchase. There is no sign-in on this site
// (free-first launch), so recovery and cancellation go through the contact
// form with the order id on the receipt — a page that says how, never an
// error.
async function handlePayPortal(request, env) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Manage your purchase — China Smart Home Interoperability Standard IISH</title><style>body{font-family:system-ui,sans-serif;max-width:38rem;margin:4rem auto;padding:0 1rem;line-height:1.6;color:#1c2624}a{color:#0d6f64}</style></head><body><h1>Manage your purchase</h1><p>Use the order id printed on your receipt and write to us from the address the receipt was sent to, and we look the purchase up on the payment platform for you — to restore access, change or cancel a subscription, or refund it.</p><p><a href="/contact/">Open the contact form</a></p></body></html>`;
  if ((request.headers.get("Accept") ?? "").includes("text/html")) {
    return new Response(html, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
  return json({ ok: true, how: "contact", contact: "/contact/" });
}

// Waffo signs each webhook delivery with its own RSA key pair; the SDK's
// verifyWebhook checks the X-Waffo-Signature header against the built-in
// public key, so no secret of ours is stored. A delivery whose signature
// does not verify is answered 400 and changes nothing (owner-accounts.md).
const PURCHASE_EVENT_TYPES = new Set([
  "order.completed",
  "subscription.activated",
  "subscription.payment_succeeded",
  "subscription.renewed",
  "subscription.recovered",
]);
const RENEWAL_EVENT_TYPES = new Set(["subscription.renewed", "subscription.recovered"]);

async function handleWebhook(request, env) {
  const pay = paymentClient(env);
  if (!pay) return json({ error: "payments_not_ready" }, 503);
  const raw = await request.text();
  const signature = request.headers.get("X-Waffo-Signature") ?? "";
  let event;
  try {
    event = verifyWebhook(raw, signature);
  } catch (error) {
    console.warn(`webhook-signature-invalid: ${error?.message ?? error}`);
    return json({ error: "invalid_signature" }, 400);
  }
  const type = String(event?.eventType ?? event?.type ?? "");
  const data = event?.data ?? {};
  const orderId = String(data.orderId ?? "");
  if (!type || !orderId) return json({ error: "invalid_signature" }, 400);
  const now = Date.now();
  const tierId = String(data.orderMetadata?.shipsite_tier_id ?? data.orderMetadata?.planId ?? "unknown");
  const amount = Number(data.amount ?? 0);
  const amountCents = Math.round(amount * 100);
  const eventId = String(event?.eventId ?? "");
  const test = event?.mode === "test";
  if (type === "refund.succeeded") {
    await env.DB.prepare("UPDATE orders SET status = 'refunded', updated_at = ? WHERE provider_order_id = ?").bind(now, orderId).run();
    await recordWorkerEvent(env, "refund", "/api/pay/webhook", { plan: tierId, order_id: orderId, event_id: eventId, test });
    return json({ ok: true });
  }
  if (type === "subscription.canceled" || type === "subscription.canceling") {
    await env.DB.prepare("UPDATE orders SET status = 'canceled', updated_at = ? WHERE provider_order_id = ?").bind(now, orderId).run();
    return json({ ok: true });
  }
  if (PURCHASE_EVENT_TYPES.has(type)) {
    await env.DB.prepare(
      `INSERT INTO orders (id, email, tier_id, status, amount_usd_cents, provider, provider_order_id, created_at, updated_at)
       VALUES (?, ?, ?, 'paid', ?, 'waffo', ?, ?, ?)
       ON CONFLICT (provider_order_id) DO UPDATE SET status = 'paid', updated_at = excluded.updated_at`
    ).bind(crypto.randomUUID(), String(data.buyerEmail ?? ""), tierId, amountCents, orderId, now, now).run();
    // purchase is the money event; checkout_completed is the funnel step
    // that closes the checkout the pricing page started.
    await recordWorkerEvent(env, "purchase", "/pricing", { plan: tierId, amount_usd: amount, test, event_id: eventId });
    if (!RENEWAL_EVENT_TYPES.has(type)) {
      await recordWorkerEvent(env, "checkout_completed", "/pricing", { plan: tierId, amount_usd: amount, test, event_id: eventId });
    }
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

// A signed-in visitor's entitlements live in the entitlements table (a
// subscription seat). The
// session cookie is the same one the auth routes would set once Google
// sign-in is configured; with no session the draft interpretations are
// simply locked, which is the honest free-layer answer.
async function sessionAccountId(env, request) {
  const cookie = request.headers.get("Cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)shipsite_session=([A-Za-z0-9_-]{8,128})/);
  if (!match) return null;
  try {
    const row = await env.DB.prepare("SELECT account_id, expires_at FROM sessions WHERE id = ?").bind(match[1]).first();
    if (!row?.account_id) return null;
    if (row.expires_at && Number(row.expires_at) < Date.now()) return null;
    return row.account_id;
  } catch {
    return null;
  }
}

const WHOLE_LIBRARY_PRODUCTS = new Set(["pro", "team"]);

async function draftPartUnlocked(env, accountId, part) {
  if (!accountId) return false;
  try {
    const rows = await env.DB.prepare("SELECT product, active_until FROM entitlements WHERE account_id = ?").bind(accountId).all();
    const nowIso = new Date().toISOString();
    for (const row of rows.results ?? []) {
      if (row.active_until && String(row.active_until) < nowIso) continue;
      const product = String(row.product ?? "");
      if (WHOLE_LIBRARY_PRODUCTS.has(product)) return true;
      if (product === part) return true;
    }
  } catch {}
  return false;
}

// Draft clause detail (backend-contract.md, 付费内容交付). The published
// series' interpretations are pre-rendered into the static pages; this route
// delivers the five mandatory drafts' full English interpretation and diff
// notes when the visitor's entitlement covers that part, and a locked
// payload (the LimitCard exit points at Pro)
// otherwise. An unknown clause id answers 404 clause_not_found.
async function handleClause(request, env, clauseId) {
  const records = clauseLibrary.records ?? [];
  const record = records.find((r) => r.clauseId === clauseId || r.recordKey === clauseId);
  if (!record) return json({ error: "clause_not_found" }, 404);
  const base = {
    clause_id: record.clauseId,
    part: record.part,
    status: record.status,
    title: record.title,
    excerpt_zh: record.excerptZh,
    checked_date: record.checkedDate,
  };
  const full = { interpretation_en: record.interpretationEn, diff_notes: record.diffNotes, locked: false };
  if (record.status !== "draft") return json({ ...base, ...full });
  const accountId = await sessionAccountId(env, request);
  if (await draftPartUnlocked(env, accountId, record.part)) return json({ ...base, ...full });
  return json({ ...base, interpretation_en: "", diff_notes: null, locked: true });
}

// The in-site draft-change alert feed for a signed-in visitor (contract:
// email delivery for 48-hour alerts is a later version; this ships in-site
// notifications only). Without a session the answer is 401 not_signed_in.
async function handleAlertsList(request, env) {
  if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405);
  const accountId = await sessionAccountId(env, request);
  if (!accountId) return json({ error: "not_signed_in" }, 401);
  const rows = await env.DB.prepare(
    "SELECT id, clause_id, part, summary, noticed_at FROM shipsite_change_alerts ORDER BY noticed_at DESC LIMIT 100"
  ).all();
  return json({ alerts: rows.results ?? [] });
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

  if (pathname === "/api/pay/checkout") return await handlePayCheckout(request, env);
  if (pathname === "/api/pay/return") return handlePayReturn(request, env);
  if (pathname === "/api/pay/portal") return handlePayPortal(request, env);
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
  if (pathname.startsWith("/api/clauses/") && request.method === "GET") {
    const clauseId = decodeURIComponent(pathname.slice("/api/clauses/".length));
    return await handleClause(request, env, clauseId);
  }
  if (pathname === "/api/alerts" && request.method === "GET") {
    return await handleAlertsList(request, env);
  }
  if (pathname === "/api/alerts/subscribe") {
    return corsSameOrigin(await handleAlerts(request, env));
  }

  return json({ error: "not_found" }, 404);
}
