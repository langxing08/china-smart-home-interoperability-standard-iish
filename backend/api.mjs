// This site's Worker API, per .shipsite/plan/backend-contract.md.
// The site sells its paid plans (pricing contract monetization/1.3) through
// its own /api/pay routes on the owner's Waffo account: until the payment
// keys for this environment are bound the pay routes answer their honest
// payments_not_ready state, and once they are bound checkout opens the
// provider's hosted page. Google sign-in runs the OAuth code flow directly
// with the owner's own client (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET,
// owner-accounts.md, "Sign-in") whenever the pair is on the Worker, and
// keeps the visitors' sessions in this site's D1; without the pair the auth
// routes keep their honest not-configured state and the header shows the
// coming-soon state. Contact and change-alert signups are stored in the
// site's own D1 database (binding DB).

import { WaffoPancake, verifyWebhook } from "@waffo/pancake-ts";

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
// Owner's final pricing (2026-12-10): Basic (tier pro) $19 monthly / $190
// yearly, Pro (tier team) $79 monthly / $790 yearly. Tier ids stay pro/team;
// display names changed 2026-12-10 (orq_r12e1mig14). The one-time SKUs
// (single-part, all-five-parts) stay removed and Free needs no checkout.
const SUBSCRIPTION_TIERS = new Set(["pro", "pro-annual", "team", "team-annual"]);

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
    "pro-annual": env.WAFFO_PRODUCT_PRO_YEARLY ?? "",
    team: env.WAFFO_PRODUCT_TEAM ?? "",
    "team-annual": env.WAFFO_PRODUCT_TEAM_YEARLY ?? "",
  };
}

// plan id -> the tier (and so the product) being bought. Yearly billing is a
// contract tier (owner, 2026-12-10): pro-annual and team-annual are their own
// tiers, and the removed one-time SKUs (single-part, all-five-parts) resolve
// to null and are rejected.
function resolveTier(plan) {
  const id = String(plan ?? "").trim();
  if (id === "pro" || id === "professional") return "pro";
  if (id === "pro-annual" || id === "pro-yearly" || id === "professional-annual") return "pro-annual";
  if (id === "team") return "team";
  if (id === "team-annual" || id === "team-yearly") return "team-annual";
  return SUBSCRIPTION_TIERS.has(id) ? id : null;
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
  // Free reading needs no account: a signed-out visitor reads on the free
  // tier. A signed-in visitor reads on their plan (owner-accounts.md:
  // every route that answers entitlements answers them from the session).
  // The answer keeps the contract's response schema (tier, entitlements,
  // plans, sign_in_ready).
  const session = await readSession(env, request);
  const { plan } = await visitorPlan(env, session?.email ?? "");
  const tier = plans[plan] ? plan : "free";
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

// The checkout route the pricing page's purchase buttons POST to. While the
// payment platform is not connected for this environment it answers 503
// payments_not_ready (the honest waiting-for-the-owner answer, never a raw
// 5xx); a browser that lands on it directly is sent back to the pricing
// page. Once connected, it opens the provider's hosted checkout for the
// tier the visitor picked.
async function handlePayCheckout(request, env) {
  const wantsHtml = (request.headers.get("Accept") ?? "").includes("text/html");
  if (request.method !== "POST" && request.method !== "GET") {
    return json({ error: "method_not_allowed" }, 405);
  }
  const isNav = request.method === "GET" && wantsHtml;
  const pay = paymentClient(env);
  if (!pay) {
    if (isNav) return redirect("/pricing/?payment=not_connected");
    return json({ error: "payments_not_ready" }, 503);
  }
  const body = request.method === "POST"
    ? await readJson(request)
    : Object.fromEntries(new URL(request.url).searchParams);
  const tier = resolveTier(body.plan ?? body.tier);
  if (!tier) {
    if (isNav) return redirect("/pricing/?payment=invalid_plan");
    return json({ error: "invalid_plan", ok: false }, 400);
  }
  const productId = productTierMap(env)[tier];
  if (!productId) {
    if (isNav) return redirect("/pricing/?payment=not_connected");
    return json({ error: "payments_not_ready" }, 503);
  }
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
    // A visitor who clicked the pricing page's button lands here as a browser
    // navigation: send them straight on to the provider's hosted checkout,
    // never a raw JSON answer. The page's own fetch calls (POST, or a GET
    // without an HTML Accept) keep getting the JSON.
    if (isNav) return redirect(checkoutUrl);
    return json({ ok: true, checkoutUrl, sessionId });
  } catch (error) {
    console.warn(`checkout-failed:${tier}: ${error?.message ?? error}`);
    if (isNav) return redirect("/pricing/?payment=failed");
    return json({ error: "checkout_failed", ok: false }, 502);
  }
}

/** A literal-relative-or-provider-hosted-checkout redirect for browser
 *  navigations that hit an API route (never for data fetches). */
function redirect(location) {
  return new Response(null, { status: 302, headers: { Location: location } });
}

// Back from the provider's hosted checkout. There is no entitlement to
// grant here (reading stays free; the webhook records the purchase), so the
// visitor lands back on the pricing page with a quiet marker.
async function handlePayReturn(request, env) {
  if ((request.headers.get("Accept") ?? "").includes("text/html")) {
    // Free-first launch: checkout is not connected, so this branch only runs
    // once payments go live. The cookie is what lets a clause page report
    // first_paid_use (selling-funnel.v1) on the visitor's first look back.
    return new Response(null, { status: 302, headers: {
      Location: "/pricing/?payment=returned",
      "Set-Cookie": "shipsite_paid=1; Path=/; Max-Age=31536000; SameSite=Lax; Secure",
    } });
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

// Real proof for the pricing page (owner, 2026-12): how many clause searches
// the tool answered with results in the past 7 days, counted from this
// site's own shipsite_events log — the clause_search rows the browser
// writes when a submitted search shows results. No number is invented here:
// the answer is the SQL count, whatever it is, and 0 is a true 0.
async function handleStats(env) {
  const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const since = nowIso();
  let results7d = 0;
  try {
    const row = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM shipsite_events WHERE name = ? AND occurred_at >= ?"
    ).bind("clause_search", new Date(Date.now() - 7 * 24 * 3600_000).toISOString().replace(/\.\d{3}Z$/, "Z")).first();
    results7d = row?.n ?? 0;
  } catch (error) {
    console.warn(`stats-query-failed: ${error?.message ?? error}`);
    return json({ error: "stats_unavailable", ok: false }, 503, { "Cache-Control": "no-store" });
  }
  return json({ ok: true, results7d, since }, 200, { "Cache-Control": "no-store" });
}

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

// ---------------------------------------------------------------------------
// Google sign-in (owner-accounts.md, "Sign-in"): the site's own OAuth 2.0
// authorization-code flow with the owner's own client (GOOGLE_CLIENT_ID /
// GOOGLE_CLIENT_SECRET). When the pair is on the Worker the routes run it;
// visitors' accounts and sessions live in this site's D1 (shipsite_accounts,
// shipsite_sessions, shipsite_auth_states). Without the pair the routes keep
// their honest not-configured state and the header shows coming soon — the
// same code turns Google sign-in on by itself once the owner's client lands
// on the Worker as secrets.

const SESSION_COOKIE = "shipsite_session";
const SESSION_HINT_COOKIE = "shipsite_session_hint";
const SESSION_MAX_AGE_S = 30 * 24 * 3600;
const AUTH_STATE_MAX_AGE_S = 10 * 60;

// P51: every redirect target is a literal same-site relative path. A
// returnTo that is not one falls back to "/".
function safeReturnTo(value) {
  const raw = String(value ?? "");
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || raw.includes("://") || raw.length > 512) {
    return "/";
  }
  return raw;
}

function randomToken() {
  return [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function nowIso() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
}

function readCookie(request, name) {
  const header = request.headers.get("Cookie") ?? "";
  for (const part of header.split(/;\s*/)) {
    const eq = part.indexOf("=");
    if (eq > 0 && part.slice(0, eq) === name) return part.slice(eq + 1);
  }
  return "";
}

function sessionCookie(token) {
  return `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${SESSION_MAX_AGE_S}; HttpOnly; Secure; SameSite=Lax`;
}

function sessionHintCookie() {
  // Readable by the page (no HttpOnly): a fallback when /api/auth/me 401s.
  return `${SESSION_HINT_COOKIE}=1; Path=/; Max-Age=${SESSION_MAX_AGE_S}; Secure; SameSite=Lax`;
}

function clearedCookie(name, httpOnly) {
  return `${name}=; Path=/; Max-Age=0; ${httpOnly ? "HttpOnly; " : ""}Secure; SameSite=Lax`;
}

// The session the request's cookie names, if it exists and has not expired.
// The row joins to shipsite_accounts for the profile fields; a session row
// written without an account still signs the visitor in (email only).
async function readSession(env, request) {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return null;
  try {
    const tokenHash = await sha256Hex(token);
    const row = await env.DB.prepare(
      "SELECT user_sub, user_email FROM shipsite_sessions WHERE token_hash = ? AND expires_at > ?"
    ).bind(tokenHash, nowIso()).first();
    if (!row) return null;
    const account = await env.DB.prepare(
      "SELECT email, name, picture FROM shipsite_accounts WHERE user_sub = ?"
    ).bind(row.user_sub).first();
    return {
      userSub: row.user_sub,
      email: account?.email || row.user_email || "",
      name: account?.name || "",
      picture: typeof account?.picture === "string" && account.picture.startsWith("https://") ? account.picture : "",
    };
  } catch (error) {
    console.warn(`session-read-failed: ${error?.message ?? error}`);
    return null;
  }
}

// The visitor's plan: the latest paid order on their email, or free. The
// one-time SKUs stay removed; an order row on a removed tier answers free.
async function visitorPlan(env, email) {
  if (!email) return { plan: "free", subscription: false };
  try {
    const row = await env.DB.prepare(
      "SELECT tier_id, status FROM orders WHERE email = ? AND status = 'paid' ORDER BY created_at DESC LIMIT 1"
    ).bind(email).first();
    if (!row) return { plan: "free", subscription: false };
    const tier = resolveTier(row.tier_id) ?? "free";
    return { plan: tier, subscription: true };
  } catch (error) {
    console.warn(`plan-read-failed: ${error?.message ?? error}`);
    return { plan: "free", subscription: false };
  }
}

async function handleGoogleStart(request, env) {
  const url = new URL(request.url);
  const wantsHtml = (request.headers.get("Accept") ?? "").includes("text/html");
  if (!authReady(env)) {
    if (wantsHtml) return redirect("/?sign_in=google_auth_not_configured");
    return json({ error: "google_auth_not_configured" }, 409);
  }
  const state = randomToken();
  const nonce = randomToken();
  const returnTo = safeReturnTo(url.searchParams.get("returnTo"));
  const now = nowIso();
  try {
    await env.DB.prepare("DELETE FROM shipsite_auth_states WHERE expires_at <= ?").bind(now).run();
    await env.DB.prepare(
      "INSERT INTO shipsite_auth_states (state, nonce, return_to, created_at, expires_at) VALUES (?, ?, ?, ?, ?)"
    ).bind(state, nonce, returnTo, now, new Date(Date.now() + AUTH_STATE_MAX_AGE_S * 1000).toISOString().replace(/\.\d{3}Z$/, "Z")).run();
  } catch (error) {
    console.warn(`auth-state-write-failed: ${error?.message ?? error}`);
    if (wantsHtml) return redirect("/?sign_in=google_failed");
    return json({ error: "google_auth_unavailable", ok: false }, 503);
  }
  const authorizeUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorizeUrl.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  authorizeUrl.searchParams.set("redirect_uri", `${url.origin}/api/auth/google/callback`);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("scope", "openid email profile");
  authorizeUrl.searchParams.set("state", state);
  authorizeUrl.searchParams.set("nonce", nonce);
  return new Response(null, { status: 302, headers: { Location: authorizeUrl.toString() } });
}

// Google's code-flow token answer arrives over TLS straight from the token
// endpoint (the code was exchanged with the client secret), so per Google's
// guidance the id_token is checked on its claims — issuer, audience, expiry
// and the nonce bound to the state row — not re-fetched against the JWKS.
function decodeIdTokenPayload(idToken) {
  const parts = String(idToken ?? "").split(".");
  if (parts.length !== 3) return null;
  const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64.length % 4 ? "=".repeat(4 - (b64.length % 4)) : "";
  try {
    return JSON.parse(atob(b64 + pad));
  } catch {
    return null;
  }
}

async function handleGoogleCallback(request, env) {
  const url = new URL(request.url);
  const wantsHtml = (request.headers.get("Accept") ?? "").includes("text/html");
  if (!authReady(env)) {
    if (wantsHtml) return redirect("/?sign_in=google_auth_not_configured");
    return json({ error: "google_auth_not_configured", ok: false }, 409);
  }
  // A visitor opening the callback directly (or a cancelled consent) is sent
  // home quietly; a script gets an honest JSON answer, never a raw 5xx.
  const fail = (reason, status = 401) => {
    if (wantsHtml) return redirect(`/?sign_in=${reason}`);
    return json({ error: reason, ok: false }, status);
  };
  const error = url.searchParams.get("error");
  if (error) return fail(error === "access_denied" ? "google_cancelled" : "google_failed");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) return fail("google_failed");
  let stateRow;
  try {
    stateRow = await env.DB.prepare(
      "SELECT nonce, return_to FROM shipsite_auth_states WHERE state = ? AND expires_at > ?"
    ).bind(state, nowIso()).first();
    if (stateRow) {
      await env.DB.prepare("DELETE FROM shipsite_auth_states WHERE state = ?").bind(state).run();
    }
  } catch (stateError) {
    console.warn(`auth-state-read-failed: ${stateError?.message ?? stateError}`);
    return fail("google_failed", 503);
  }
  if (!stateRow) return fail("google_state_expired");

  let tokenData;
  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: `${url.origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });
    if (!tokenResponse.ok) throw new Error(`token endpoint answered ${tokenResponse.status}`);
    tokenData = await tokenResponse.json();
  } catch (tokenError) {
    console.warn(`google-token-exchange-failed: ${tokenError?.message ?? tokenError}`);
    return fail("google_failed", 502);
  }
  const claims = decodeIdTokenPayload(tokenData?.id_token);
  if (!claims) return fail("google_failed");
  const issuedAtMs = Number(claims.exp) * 1000;
  if (
    claims.aud !== env.GOOGLE_CLIENT_ID ||
    !["https://accounts.google.com", "accounts.google.com"].includes(String(claims.iss ?? "")) ||
    !Number.isFinite(issuedAtMs) ||
    issuedAtMs < Date.now() ||
    String(claims.nonce ?? "") !== String(stateRow.nonce)
  ) {
    return fail("google_token_invalid");
  }
  const email = String(claims.email ?? "").trim();
  if (!email || claims.email_verified === false) return fail("google_email_unverified");
  const userSub = String(claims.sub ?? "");
  if (!userSub) return fail("google_failed");

  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_S * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
  try {
    await env.DB.prepare(
      `INSERT INTO shipsite_accounts (user_sub, email, name, picture, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (user_sub) DO UPDATE SET email = excluded.email, name = excluded.name,
         picture = excluded.picture, updated_at = excluded.updated_at`
    ).bind(userSub, email, String(claims.name ?? "").slice(0, 200), String(claims.picture ?? "").slice(0, 500), nowIso()).run();
    await env.DB.prepare(
      "INSERT INTO shipsite_sessions (id, token_hash, user_sub, user_email, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(crypto.randomUUID(), await sha256Hex(token), userSub, email, nowIso(), expiresAt).run();
    await env.DB.prepare("DELETE FROM shipsite_sessions WHERE expires_at <= ?").bind(nowIso()).run();
  } catch (sessionError) {
    console.warn(`session-write-failed: ${sessionError?.message ?? sessionError}`);
    return fail("google_failed", 503);
  }
  // 303: the browser ends up on the page it started from, signed in.
  return new Response(null, {
    status: 303,
    headers: {
      Location: safeReturnTo(stateRow.return_to),
      "Set-Cookie": [sessionCookie(token), sessionHintCookie()],
    },
  });
}

async function handleAuthMe(request, env) {
  const session = await readSession(env, request);
  if (!session) {
    return json({ signedIn: false, sign_in_ready: authReady(env) }, 401, { "Cache-Control": "no-store" });
  }
  const { plan, subscription } = await visitorPlan(env, session.email);
  return json({
    signedIn: true,
    user: { email: session.email, name: session.name || null, picture: session.picture || null },
    plan,
    subscription,
  }, 200, { "Cache-Control": "no-store" });
}

async function handleLogout(request, env) {
  const token = readCookie(request, SESSION_COOKIE);
  const clearHeaders = { "Set-Cookie": [clearedCookie(SESSION_COOKIE, true), clearedCookie(SESSION_HINT_COOKIE, false)] };
  if (token) {
    try {
      await env.DB.prepare("DELETE FROM shipsite_sessions WHERE token_hash = ?").bind(await sha256Hex(token)).run();
    } catch (error) {
      console.warn(`session-delete-failed: ${error?.message ?? error}`);
    }
    // The page's fetch sign-out (it marks itself x-requested-with: fetch) keeps
    // its JSON answer; a browser navigation with a session cookie lands on the
    // home page signed out. A tokenless call (no session to end) answers JSON
    // in place — a redirect to / would 500 in an assets-less environment.
    const isFetch = (request.headers.get("x-requested-with") ?? "").toLowerCase() === "fetch";
    if (!isFetch) {
      return new Response(null, { status: 303, headers: { Location: "/", ...clearHeaders } });
    }
  }
  return json({ ok: true, signed_in: false }, 200, clearHeaders);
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
  if (pathname === "/api/auth/google/start") return handleGoogleStart(request, env);
  if (pathname === "/api/auth/google/callback") return handleGoogleCallback(request, env);
  if (pathname === "/api/auth/me") return handleAuthMe(request, env);
  if (pathname === "/api/auth/logout" && request.method === "POST") return handleLogout(request, env);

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
  if (pathname === "/api/_site/stats") {
    if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405);
    return corsSameOrigin(await handleStats(env));
  }
  if (pathname === "/api/alerts/subscribe") {
    return corsSameOrigin(await handleAlerts(request, env));
  }

  return json({ error: "not_found" }, 404);
}
