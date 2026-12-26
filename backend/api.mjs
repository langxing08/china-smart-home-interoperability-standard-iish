// This site's Worker API, per .shipsite/plan/backend-contract.md.
// The site sells its paid plans (pricing contract monetization/1.3) through
// its own /api/pay routes on the owner's Waffo account: until the payment
// keys for this environment are bound the pay routes answer their honest
// payments_not_ready state, and once they are bound checkout opens the
// provider's hosted page. Google sign-in (the pricing contract's visitor
// accounts) is a real OAuth 2.0 authorization-code flow through Google's
// own endpoints: /api/auth/google/start sends the visitor to
// accounts.google.com, /api/auth/google/callback exchanges the code and
// stores a signed session cookie, /api/auth/me reads it. Until the
// GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET pair is on the Worker the auth
// routes answer their honest not-configured states. Contact and
// change-alert signups are stored in the site's own D1 database (binding DB).

import { WaffoPancake, verifyWebhook } from "@waffo/pancake-ts";
import { TRIAL_TASK_EVENT } from "./trial-task.mjs";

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

// ---- Google sign-in (OAuth 2.0 authorization-code flow) --------------------
// A visitor the pricing contract sells accounts to signs in with Google:
// start sends them to Google's own authorization endpoint, callback trades
// the code for an id_token and stores the identity in an HMAC-signed
// session cookie. The cookie is verified on every read; nothing about the
// visitor's identity is trusted from the request itself.

const SESSION_COOKIE = "shipsite_session";
const SESSION_HINT_COOKIE = "shipsite_session_hint";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days
const GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const GOOGLE_SCOPE = "openid email profile";

// P51: a redirect target is never taken from user-controlled data. The only
// place a query value is honoured is the literal same-site relative path
// signed into the state row; anything else falls back to the home page.
function sameSitePath(value, fallback = "/") {
  const path = String(value ?? "");
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return fallback;
  if (path.length > 512) return fallback;
  return path;
}

function b64urlEncodeString(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecodeToString(text) {
  let padded = String(text ?? "").replace(/-/g, "+").replace(/_/g, "/");
  while (padded.length % 4) padded += "=";
  return atob(padded);
}

async function sessionHmac(env, body) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(env.GOOGLE_CLIENT_SECRET),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function issueSessionToken(env, user) {
  const body = b64urlEncodeString(JSON.stringify({ ...user, exp: Date.now() + SESSION_MAX_AGE * 1000 }));
  return `${body}.${await sessionHmac(env, body)}`;
}

function sessionCookie(value, maxAge) {
  return `${SESSION_COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

function hintCookie(maxAge) {
  // Readable (no HttpOnly): the page asks /api/auth/me only when the hint
  // says a session is stored, so a signed-out visit logs no 401.
  return `${SESSION_HINT_COOKIE}=1; Path=/; Max-Age=${maxAge}; Secure; SameSite=Lax`;
}

function clearSessionCookies() {
  return [sessionCookie("", 0), hintCookie(0)];
}

async function readSession(request, env) {
  const header = request.headers.get("Cookie") ?? "";
  const match = header.match(/(?:^|;\s*)shipsite_session=([^;]+)/);
  if (!match) return null;
  const dot = match[1].lastIndexOf(".");
  if (dot < 1) return null;
  const body = match[1].slice(0, dot);
  const expected = await sessionHmac(env, body);
  const given = match[1].slice(dot + 1);
  if (given.length !== expected.length) return null;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  if (diff !== 0) return null;
  try {
    const payload = JSON.parse(b64urlDecodeToString(body));
    if (typeof payload.exp !== "number" || payload.exp < Date.now()) return null;
    if (typeof payload.email !== "string") return null;
    return payload;
  } catch {
    return null;
  }
}

// The sign-in hand-off state lives in the site's own D1: the visitor's
// callback must present the same random state the start route stored, so a
// forged callback cannot mint a session. Rows expire after 15 minutes.
async function storeAuthState(env, state, returnTo) {
  await env.DB.prepare(
    "INSERT INTO auth_states (id, return_to, created_at) VALUES (?, ?, ?)"
  ).bind(state, returnTo, Date.now()).run();
  await env.DB.prepare("DELETE FROM auth_states WHERE created_at < ?").bind(Date.now() - 15 * 60_000).run();
}

async function takeAuthState(env, state) {
  const row = await env.DB.prepare("SELECT id, return_to, created_at FROM auth_states WHERE id = ?").bind(state).first();
  if (!row) return null;
  await env.DB.prepare("DELETE FROM auth_states WHERE id = ?").bind(state).run();
  if (row.created_at < Date.now() - 15 * 60_000) return null;
  return row;
}

function cookieHeader(headers) {
  const existing = headers.get("Set-Cookie");
  return existing ? `${existing}, ${headers.get("Set-Cookie")}` : headers.get("Set-Cookie");
}

async function handleGoogleStart(request, env) {
  const wantsHtml = (request.headers.get("Accept") ?? "").includes("text/html");
  if (!authReady(env)) {
    if (wantsHtml) {
      return new Response(null, { status: 302, headers: { Location: "/?sign_in=google_auth_not_configured" } });
    }
    return json({ error: "google_auth_not_configured" }, 409);
  }
  const url = new URL(request.url);
  const returnTo = sameSitePath(url.searchParams.get("returnTo"));
  const state = crypto.randomUUID().replace(/-/g, "");
  try {
    await storeAuthState(env, state, returnTo);
  } catch (error) {
    console.warn(`auth-state-store-failed: ${error?.message ?? error}`);
    if (wantsHtml) return new Response(null, { status: 302, headers: { Location: "/?sign_in=google_auth_failed" } });
    return json({ error: "sign_in_unavailable" }, 503);
  }
  const authorizeUrl = new URL(GOOGLE_AUTH_ENDPOINT);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  authorizeUrl.searchParams.set("redirect_uri", `${url.origin}/api/auth/google/callback`);
  authorizeUrl.searchParams.set("scope", GOOGLE_SCOPE);
  authorizeUrl.searchParams.set("state", state);
  authorizeUrl.searchParams.set("prompt", "select_account");
  return new Response(null, { status: 302, headers: { Location: authorizeUrl.toString(), "Cache-Control": "no-store" } });
}

async function handleGoogleCallback(request, env) {
  const wantsHtml = (request.headers.get("Accept") ?? "").includes("text/html");
  const land = (path, extraHeaders = []) => {
    const headers = new Headers({ Location: path, "Cache-Control": "no-store" });
    for (const cookie of extraHeaders) headers.append("Set-Cookie", cookie);
    return new Response(null, { status: 303, headers });
  };
  if (!authReady(env)) return land("/?sign_in=google_auth_not_configured");
  const url = new URL(request.url);
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  if (url.searchParams.get("error") || !code || !state) {
    return land("/?sign_in=google_auth_failed");
  }
  // A state the visitor cannot prove (unknown, expired, or the D1 read
  // failing) is a failed sign-in, never an error page or a 5xx: the
  // handler lands at the same sign_in=google_auth_failed state.
  let stored = null;
  try {
    stored = await takeAuthState(env, state);
  } catch (error) {
    console.warn(`auth-state-lookup-failed: ${error?.message ?? error}`);
    return land("/?sign_in=google_auth_failed");
  }
  if (!stored) return land("/?sign_in=google_auth_failed");
  const returnTo = sameSitePath(stored.return_to);
  let tokenResponse;
  try {
    tokenResponse = await fetch(GOOGLE_TOKEN_ENDPOINT, {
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
  } catch (error) {
    console.warn(`google-token-exchange-failed: ${error?.message ?? error}`);
    return land(`${returnTo}${returnTo.includes("?") ? "&" : "?"}sign_in=google_auth_failed`);
  }
  if (!tokenResponse.ok) {
    console.warn(`google-token-exchange-status: ${tokenResponse.status}`);
    return land(`${returnTo}${returnTo.includes("?") ? "&" : "?"}sign_in=google_auth_failed`);
  }
  const tokens = await tokenResponse.json().catch(() => ({}));
  const idToken = String(tokens.id_token ?? "");
  const parts = idToken.split(".");
  let claims = null;
  try {
    claims = JSON.parse(b64urlDecodeToString(parts[1]));
  } catch { claims = null; }
  const email = typeof claims?.email === "string" ? claims.email : "";
  const subject = typeof claims?.sub === "string" ? claims.sub : "";
  if (!email || !subject || claims.email_verified === false) {
    return land(`${returnTo}${returnTo.includes("?") ? "&" : "?"}sign_in=google_auth_failed`);
  }
  const user = {
    sub: subject,
    email,
    name: typeof claims.name === "string" ? claims.name : null,
    picture: typeof claims.picture === "string" ? claims.picture : null,
  };
  const token = await issueSessionToken(env, user);
  return land(returnTo, [sessionCookie(token, SESSION_MAX_AGE), hintCookie(SESSION_MAX_AGE)]);
}

// {signedIn: true, user, plan, subscription} for a session (the shape the
// header's account area reads); 401 without one — a signed-out visitor is
// not signed in, never silently "free".
async function handleAuthMe(request, env) {
  const user = await readSession(request, env);
  if (!user) return json({ signedIn: false, sign_in_ready: authReady(env) }, 401);
  let plan = "free";
  let subscription = false;
  try {
    const row = await env.DB.prepare(
      "SELECT tier_id, status FROM orders WHERE email = ? ORDER BY created_at DESC LIMIT 1"
    ).bind(user.email).first();
    if (row && row.status === "paid") {
      plan = String(row.tier_id ?? "free");
      subscription = true;
    }
  } catch (error) {
    console.warn(`auth-me-plan-lookup-failed: ${error?.message ?? error}`);
  }
  return json({
    signedIn: true,
    user: { email: user.email, name: user.name ?? null, picture: user.picture ?? null },
    plan,
    subscription,
  });
}

// The account page's order history: every `orders` row for the session's
// own email — real rows only, never fabricated, never another visitor's.
async function handleAccountOrders(request, env) {
  const user = await readSession(request, env);
  if (!user) return json({ signedIn: false, sign_in_ready: authReady(env) }, 401);
  let orders = [];
  try {
    const rows = await env.DB.prepare(
      "SELECT id, tier_id, status, amount_usd_cents, provider, created_at, updated_at FROM orders WHERE email = ? ORDER BY created_at DESC LIMIT 100"
    ).bind(user.email).all();
    orders = rows.results ?? [];
  } catch (error) {
    console.warn(`account-orders-lookup-failed: ${error?.message ?? error}`);
    return json({ error: "lookup_failed", ok: false }, 500);
  }
  return json({ signedIn: true, email: user.email, orders });
}

// Guest recovery: checkout stores only the email for guests, so a visitor can
// look up the orders a given address bought (to bind or recover entitlements
// after signing in with that address). Only rows whose `email` column matches
// the submitted address are ever returned — nothing else is exposed.
async function handleAccountRestore(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const body = await readJson(request);
  const email = String(body.email ?? "").trim();
  if (!EMAIL_RE.test(email)) return json({ error: "invalid_input", ok: false }, 400);
  let orders = [];
  try {
    const rows = await env.DB.prepare(
      "SELECT id, tier_id, status, amount_usd_cents, provider, created_at, updated_at FROM orders WHERE email = ? ORDER BY created_at DESC LIMIT 100"
    ).bind(email).all();
    orders = rows.results ?? [];
    if (!orders.length && email !== email.toLowerCase()) {
      const lower = await env.DB.prepare(
        "SELECT id, tier_id, status, amount_usd_cents, provider, created_at, updated_at FROM orders WHERE email = ? ORDER BY created_at DESC LIMIT 100"
      ).bind(email.toLowerCase()).all();
      orders = lower.results ?? [];
    }
  } catch (error) {
    console.warn(`account-restore-lookup-failed: ${error?.message ?? error}`);
    return json({ error: "lookup_failed", ok: false }, 500);
  }
  // Worker-only funnel event (no address in the props — only the match count).
  await recordWorkerEvent(env, "account_restore_lookup", "/account", { matched: orders.length });
  return json({ ok: true, email, orders });
}

// A fetch (the account menu's Sign out button sends X-Requested-With: fetch)
// keeps the JSON answer; a browser navigation (form post or link) is sent
// home with 303, never left on a raw JSON page.
async function handleLogout(request) {
  const wantsHtml = (request.headers.get("Accept") ?? "").includes("text/html");
  const isFetch = request.headers.get("X-Requested-With") === "fetch";
  const headers = new Headers();
  for (const cookie of clearSessionCookies()) headers.append("Set-Cookie", cookie);
  if (wantsHtml && !isFetch) {
    headers.set("Location", "/");
    return new Response(null, { status: 303, headers });
  }
  return json({ ok: true, signed_in: false }, 200, { "Set-Cookie": cookieHeader(headers) ?? "" });
}

// The paid plans sell through the owner's Waffo account. The Worker picks
// its keys and product ids by the environment it runs in — test keys and
// test products on the preview, live keys and live products in production —
// never by which keys it happens to find (owner-accounts.md, "Payments").
// Product ids are created once by scripts/waffo-setup.mjs (each tagged with
// this project's and the tier's id) and carried to the Worker as
// WAFFO_PRODUCT_* vars in wrangler.toml.
// Pricing (owner contract, pricing.md): tier ids follow the contract —
	// pro $19/month (displayed as Pro), pro-annual $190/year, team $79/month
	// 5 seats (displayed as Team), team-annual $790/year. The four active SKUs
	// carry metadata shipsite_tier_id pro / pro-annual / team / team-annual;
	// WAFFO_PRODUCT_PRO / _TEAM point at the $19 / $79 products. migration 0016
	// renames the DB plans rows onto the contract ids and 0017 aligns their
	// display names with the contract; pre-rename plan ids still resolve in
	// resolveTier().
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
// contract tier: pro-annual and team-annual are their own tiers, and the
// removed one-time SKUs (single-part, all-five-parts) resolve to null and
// are rejected. Pre-contract ids keep resolving by what they charged
// (basic / professional -> pro, basic-annual / professional-annual ->
// pro-annual), never by their name.
function resolveTier(plan) {
  const id = String(plan ?? "").trim();
  if (SUBSCRIPTION_TIERS.has(id)) return id;
  if (id === "basic" || id === "professional") return "pro";
  if (id === "basic-annual" || id === "basic-yearly" || id === "professional-annual" || id === "professional-yearly") return "pro-annual";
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
  const rows = await env.DB.prepare("SELECT id, name, price_cents, billing_period, entitlements FROM plans WHERE active = 1 OR id = 'free'").all();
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
  // The return origin: on the preview the configured NEXT_PUBLIC_SITE_URL is a
  // placeholder domain, so the buyer must come back to the request's own
  // (verified preview) origin. Production keeps the configured site origin,
  // falling back to the request's.
  const requestOrigin = new URL(request.url).origin;
  const origin = env.SHIPSITE_ENVIRONMENT === "preview"
    ? requestOrigin
    : (env.NEXT_PUBLIC_SITE_URL || requestOrigin);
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
      cancelUrl: `${origin}/pricing/?payment=cancelled`,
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

// Billing management for a subscriber: a session email with a paid order is
// sent to the payment platform's hosted customer portal (change or cancel a
// subscription, invoices). Everything short of that degrades honestly, never
// with a raw error: a signed-out visitor is asked to sign in first, an
// account without a paid order is pointed at the plans page, and a store
// that is not connected yet says plainly that payment is being set up.
async function handlePayPortal(request, env) {
  const wantsHtml = (request.headers.get("Accept") ?? "").includes("text/html");
  const notice = (title, body) => {
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} — China Smart Home Interoperability Standard IISH</title><style>body{font-family:system-ui,sans-serif;max-width:38rem;margin:4rem auto;padding:0 1rem;line-height:1.6;color:#1c2624}a{color:#0d6f64}</style></head><body><h1>${title}</h1><p>${body}</p></body></html>`;
    return new Response(html, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
  };
  const user = await readSession(request, env);
  if (!user) {
    if (wantsHtml) return redirect("/account/?sign-in=1");
    return json({ ok: false, error: "sign_in_required" }, 401);
  }
  const pay = paymentClient(env);
  if (!pay || !env.WAFFO_STORE_ID) {
    if (wantsHtml) return notice("Payment service is being set up", "Subscription management opens here once the store is connected. Your plan and order history stay on your <a href=\"/account/\">account page</a>, and the <a href=\"/pricing/\">plans page</a> shows what each tier includes.");
    return json({ ok: false, error: "payments_setting_up" }, 503);
  }
  let paid = 0;
  try {
    const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE email = ? AND status = 'paid'").bind(user.email).first();
    paid = row?.n ?? 0;
  } catch (error) {
    console.warn(`pay-portal-lookup-failed: ${error?.message ?? error}`);
    if (wantsHtml) return notice("Something went wrong", "We could not look up your orders just now. Please try again in a moment, or write to us from the <a href=\"/contact/\">contact form</a>.");
    return json({ ok: false, error: "lookup_failed" }, 500);
  }
  if (!paid) {
    if (wantsHtml) return notice("No active subscription", "This account has no paid plan to manage. The <a href=\"/pricing/\">plans page</a> shows what each tier includes, and a purchase made with another address can be recovered from your <a href=\"/account/\">account page</a>.");
    return json({ ok: false, error: "no_subscription" }, 404);
  }
  try {
    const portal = await pay.auth.createCustomerPortalLink({ storeId: env.WAFFO_STORE_ID, buyerIdentity: user.email });
    const url = portal?.portalUrl;
    if (!url) throw new Error("portal_url_missing");
    if (wantsHtml) return redirect(url);
    return json({ ok: true, url });
  } catch (error) {
    console.warn(`pay-portal-link-failed: ${error?.message ?? error}`);
    if (wantsHtml) return notice("Could not open the billing portal", "The payment platform did not return a billing session just now. Please try again in a moment, or write to us from the <a href=\"/contact/\">contact form</a> with the order id on your receipt.");
    return json({ ok: false, error: "portal_unavailable" }, 502);
  }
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
// send anything, and a payment the page reported is no payment. trial_task
// is server-only too (backend/trial-task.mjs): a browser cannot settle a job,
// so the browser route refuses it.
const WORKER_ONLY_EVENTS = new Set(["purchase", "refund", "checkout_started", "checkout_completed", TRIAL_TASK_EVENT]);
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
    return await handleGoogleStart(request, env);
  }
  if (pathname === "/api/auth/google/callback") {
    return await handleGoogleCallback(request, env);
  }
  if (pathname === "/api/auth/me") {
    return await handleAuthMe(request, env);
  }
  if (pathname === "/api/auth/logout" && request.method === "POST") {
    return await handleLogout(request, env);
  }

  if (pathname === "/api/account/orders") {
    return await handleAccountOrders(request, env);
  }
  if (pathname === "/api/account/restore" && request.method === "POST") {
    return await handleAccountRestore(request, env);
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
  if (pathname === "/api/_site/stats") {
    if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405);
    return corsSameOrigin(await handleStats(env));
  }
  if (pathname === "/api/alerts/subscribe") {
    return corsSameOrigin(await handleAlerts(request, env));
  }

  return json({ error: "not_found" }, 404);
}
