// Offline fixture test for the payment chain (offline-checkout.json:
// {"offlineOnly":true,"plans":[],"reject":["missing_price","unknown_plan",
// "wrong_interval"]} — empty plans allow rejection tests only). Runs the
// REAL handlers in backend/api.mjs against local isolated in-memory storage,
// a mock provider (scripts/offline-waffo-mock.mjs, mapped by
// scripts/offline-waffo-loader.mjs) and the network disabled. Deliveries are
// adapted to the real event schema and really signed/verified with the
// fixture HMAC key. Offline success here does not prove hosted fulfillment.
//
// Run: node --import ./scripts/offline-waffo-loader.mjs scripts/offline-waffo.mjs
import { generateKeyPairSync } from "node:crypto";
import assert from "node:assert/strict";
import { handleApi } from "../backend/api.mjs";
import { signFixtureDelivery } from "./offline-waffo-mock.mjs";

// 1. Network disabled: any fetch on this machine fails the run.
globalThis.fetch = async () => {
  throw new Error("NETWORK DISABLED: no network in offline fixture tests");
};

// 2. Local isolated storage: an in-memory D1 stub for exactly the SQL the
// handlers under test use. Anything else fails loudly.
class MemoryD1 {
  constructor() {
    this.orders = [];
    this.events = [];
  }
  prepare(sql) {
    const s = sql.replace(/\s+/g, " ").trim();
    const db = this;
    return {
      bind(...args) {
        return {
          async run() { db.exec(s, args); },
          async first() {
            const rows = db.exec(s, args);
            return rows[0] ?? null;
          },
          async all() {
            return { results: db.exec(s, args) };
          },
        };
      },
    };
  }
  exec(s, args) {
    let m;
    if ((m = s.match(/^INSERT( OR IGNORE)? INTO shipsite_events \(id, name, path, props, occurred_at, sid\) VALUES \(\?, \?, \?, \?, \?, \?\)$/))) {
      const row = { id: args[0], name: args[1], path: args[2], props: args[3], occurred_at: args[4], sid: args[5] };
      if (m[1] && this.events.some((e) => e.id === row.id)) return [];
      this.events.push(row);
      return [];
    }
    if (s === "DELETE FROM shipsite_events WHERE occurred_at < ?") {
      this.events = this.events.filter((e) => e.occurred_at >= args[0]);
      return [];
    }
    if (s === "SELECT COUNT(*) AS n FROM shipsite_events WHERE name = ? AND occurred_at >= ?") {
      return [{ n: this.events.filter((e) => e.name === args[0] && e.occurred_at >= args[1]).length }];
    }
    if (s.startsWith("INSERT INTO orders (")) {
      const row = {
        id: args[0], email: args[1], tier_id: args[2], status: args[3],
        amount_usd_cents: args[4], provider: args[5], provider_order_id: args[6],
        created_at: args[7], updated_at: args[8],
      };
      const existing = this.orders.find((o) => o.provider_order_id === row.provider_order_id);
      if (existing) { existing.status = "paid"; existing.updated_at = row.updated_at; return []; }
      this.orders.push(row);
      return [];
    }
    if ((m = s.match(/^UPDATE orders SET status = '(\w+)', updated_at = \? WHERE provider_order_id = \?$/))) {
      const row = this.orders.find((o) => o.provider_order_id === args[1]);
      if (row) { row.status = m[1]; row.updated_at = args[0]; }
      return [];
    }
    if ((m = s.match(/^SELECT (.+) FROM orders WHERE email = \? ORDER BY created_at DESC LIMIT (\d+)$/))) {
      const limit = Number(m[2]);
      return this.orders
        .filter((o) => o.email === args[0])
        .sort((a, b) => b.created_at - a.created_at)
        .slice(0, limit);
    }
    throw new Error(`offline D1 stub: unsupported SQL: ${s.slice(0, 140)}`);
  }
}

// 3. A throwaway real-format RSA key: proves the client constructor accepts
// key material without touching the network (the live key stays a secret).
const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });

function makeEnv({ withProducts = true } = {}) {
  const env = new MemoryD1();
  Object.assign(env, {
    SHIPSITE_ENVIRONMENT: "preview",
    SHIPSITE_PROJECT_ID: "prj_offline_fixture",
    WAFFO_STORE_ID: "store_offline_fixture",
    PAYMENT_TEST_MERCHANT_ID: "mer_offline_fixture",
    PAYMENT_TEST_PRIVATE_KEY: privateKey.export({ type: "pkcs8", format: "pem" }),
  });
  if (withProducts) Object.assign(env, {
    WAFFO_PRODUCT_PRO: "prod_basic_monthly",
    WAFFO_PRODUCT_PRO_YEARLY: "prod_basic_yearly",
    WAFFO_PRODUCT_TEAM: "prod_pro_monthly",
    WAFFO_PRODUCT_TEAM_YEARLY: "prod_pro_yearly",
  });
  return env;
}

function req(pathname, { method = "POST", body, headers = {} } = {}) {
  return new Request(`https://preview.example.test${pathname}`, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

const ORIGIN = "https://preview.example.test";
const PROJECT = "prj_offline_fixture";

// — offline-checkout.json reject list —
await test("reject: missing_price (no product mapped) → payments_not_ready, nothing recorded", async () => {
  const env = makeEnv({ withProducts: false });
  const res = await handleApi(req("/api/pay/checkout", { body: { plan: "pro" } }), env);
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { error: "payments_not_ready" });
  assert.equal(env.orders.length, 0);
  assert.equal(env.events.length, 0);
});

await test("reject: unknown_plan (removed one-time SKU single-part) → invalid_plan, no checkout event", async () => {
  const env = makeEnv();
  const res = await handleApi(req("/api/pay/checkout", { body: { plan: "single-part" } }), env);
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: "invalid_plan", ok: false });
  assert.equal(env.orders.length, 0);
  assert.equal(env.events.filter((e) => e.name === "checkout_started").length, 0);
});

await test("reject: wrong_interval (pro-weekly / team-monthly are not contract tiers) → invalid_plan", async () => {
  for (const plan of ["pro-weekly", "team-monthly", "basic-weekly", "all-five-parts"]) {
    const env = makeEnv();
    const res = await handleApi(req("/api/pay/checkout", { body: { plan } }), env);
    assert.equal(res.status, 400, plan);
    assert.deepEqual(await res.json(), { error: "invalid_plan", ok: false });
    assert.equal(env.orders.length, 0);
  }
});

// — webhook chain: signed deliveries adapted to the real event schema —
function delivery({ eventType, orderId, email, amount, tier, project = PROJECT, eventId }) {
  return JSON.stringify({
    eventId: eventId ?? `evt_${orderId}_${eventType}`,
    mode: "test",
    eventType,
    data: {
      orderId, buyerEmail: email, amount,
      orderMetadata: { shipsite_project_id: project, shipsite_tier_id: tier, shipsite_plan: tier },
    },
  });
}

await test("reject: webhook signature invalid → 400 invalid_signature, first-touch diagnostics, zero orders", async () => {
  const env = makeEnv();
  const raw = delivery({ eventType: "order.completed", orderId: "ord_bad", email: "buyer@example.com", amount: 19, tier: "pro" });
  const res = await handleApi(req("/api/pay/webhook", { body: raw, headers: { "X-Waffo-Signature": "sha256=deadbeef" } }), env);
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: "invalid_signature" });
  assert.equal(env.orders.length, 0);
  const names = env.events.map((e) => e.name);
  assert.ok(names.includes("webhook_received"), "webhook_received (first touch) recorded before verification");
  assert.ok(names.includes("webhook_sig_invalid"), "webhook_sig_invalid recorded");
  assert.ok(!names.includes("webhook_verified"));
  const reason = JSON.parse(env.events.find((e) => e.name === "webhook_sig_invalid").props);
  assert.ok(reason.reason.length > 0 && reason.reason.length <= 120);
});

await test("grant: valid signed purchase → one paid order, verified diagnostics, purchase + checkout_completed", async () => {
  const env = makeEnv();
  const raw = delivery({ eventType: "order.completed", orderId: "ord_ok_1", email: "buyer@example.com", amount: 19, tier: "pro" });
  const res = await handleApi(req("/api/pay/webhook", { body: raw, headers: { "X-Waffo-Signature": signFixtureDelivery(raw) } }), env);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal(env.orders.length, 1);
  assert.equal(env.orders[0].status, "paid");
  assert.equal(env.orders[0].tier_id, "pro");
  assert.equal(env.orders[0].email, "buyer@example.com");
  const names = env.events.map((e) => e.name);
  for (const n of ["webhook_received", "webhook_verified", "purchase", "checkout_completed"]) {
    assert.ok(names.includes(n), n);
  }
  const verified = JSON.parse(env.events.find((e) => e.name === "webhook_verified").props);
  assert.equal(verified.type, "order.completed");
  assert.equal(verified.order_id, "ord_ok_1");
  assert.equal(verified.test, true);
});

await test("grant: duplicate delivery (same order) is idempotent — still one order", async () => {
  const env = makeEnv();
  const raw = delivery({ eventType: "order.completed", orderId: "ord_ok_2", email: "buyer@example.com", amount: 79, tier: "team" });
  const sig = signFixtureDelivery(raw);
  for (let i = 0; i < 2; i += 1) {
    const res = await handleApi(req("/api/pay/webhook", { body: raw, headers: { "X-Waffo-Signature": sig } }), env);
    assert.equal(res.status, 200);
  }
  assert.equal(env.orders.length, 1);
});

await test("reject: foreign project metadata → acknowledged, no order, no funnel event", async () => {
  const env = makeEnv();
  const raw = delivery({ eventType: "order.completed", orderId: "ord_foreign", email: "x@example.com", amount: 19, tier: "pro", project: "prj_someone_else" });
  const res = await handleApi(req("/api/pay/webhook", { body: raw, headers: { "X-Waffo-Signature": signFixtureDelivery(raw) } }), env);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, ignored: "foreign_project" });
  assert.equal(env.orders.length, 0);
  assert.ok(!env.events.some((e) => e.name === "purchase"));
});

await test("grant: refund delivery marks the order refunded, refund event recorded", async () => {
  const env = makeEnv();
  const bought = delivery({ eventType: "order.completed", orderId: "ord_refund", email: "r@example.com", amount: 19, tier: "pro" });
  await handleApi(req("/api/pay/webhook", { body: bought, headers: { "X-Waffo-Signature": signFixtureDelivery(bought) } }), env);
  const refund = delivery({ eventType: "refund.succeeded", orderId: "ord_refund", email: "r@example.com", amount: 19, tier: "pro" });
  await handleApi(req("/api/pay/webhook", { body: refund, headers: { "X-Waffo-Signature": signFixtureDelivery(refund) } }), env);
  assert.equal(env.orders.length, 1);
  assert.equal(env.orders[0].status, "refunded");
  assert.ok(env.events.some((e) => e.name === "refund"));
});

await test("reject: unrelated signed event (payout.paid) → acknowledged, no side effects", async () => {
  const env = makeEnv();
  const raw = delivery({ eventType: "payout.paid", orderId: "po_1", email: "p@example.com", amount: 100, tier: "pro" });
  const res = await handleApi(req("/api/pay/webhook", { body: raw, headers: { "X-Waffo-Signature": signFixtureDelivery(raw) } }), env);
  assert.equal(res.status, 200);
  assert.equal(env.orders.length, 0);
  assert.ok(!env.events.some((e) => e.name === "purchase"));
});

// — forge protection: the browser events route must refuse the worker-only
// diagnostic names a page could otherwise fake a delivery with —
await test("forge: POST /api/_site/events with webhook_received / webhook_verified → worker_only_event", async () => {
  const env = makeEnv();
  for (const name of ["webhook_received", "webhook_verified", "webhook_sig_invalid", "purchase", "checkout_completed"]) {
    const res = await handleApi(req("/api/_site/events", { body: { name, path: "/pricing/", props: {} } }), env);
    assert.equal(res.status, 400, name);
    assert.deepEqual(await res.json(), { error: "worker_only_event", ok: false }, name);
  }
  assert.equal(env.events.length, 0);
});

// — return → lookup chain: no session, no login anywhere between —
await test("return: ?payment=return redirect needs no session and records no order", async () => {
  const env = makeEnv();
  const res = await handleApi(req("/api/pay/return", {
    method: "GET",
    headers: { Accept: "text/html" }, // no cookies at all: no session, no sign-in
  }), env);
  assert.equal(res.status, 302);
  assert.equal(res.headers.get("Location"), "/pricing/?payment=returned");
  assert.equal(env.orders.length, 0);
  assert.equal(env.events.length, 0);
});

await test("lookup: /api/account/restore by email — no session, contract display names, masked order ref", async () => {
  const env = makeEnv();
  const res1 = await handleApi(req("/api/account/restore", { body: { email: "buyer@example.com" } }), env);
  assert.equal(res1.status, 200);
  assert.deepEqual(await res1.json(), { ok: true, orders: [] });

  const bought = delivery({ eventType: "subscription.activated", orderId: "ord_lookup", email: "buyer@example.com", amount: 190, tier: "pro-annual" });
  await handleApi(req("/api/pay/webhook", { body: bought, headers: { "X-Waffo-Signature": signFixtureDelivery(bought) } }), env);

  const res2 = await handleApi(req("/api/account/restore", { body: { email: "Buyer@Example.com" } }), env);
  assert.equal(res2.status, 200);
  const data = await res2.json();
  assert.equal(data.ok, true);
  assert.equal(data.orders.length, 1);
  assert.equal(data.orders[0].tier, "Basic (1 seat)");
  assert.equal(data.orders[0].status, "paid");
  assert.equal(data.orders[0].billing_period, "yearly");
  assert.equal(data.orders[0].amount_usd_cents, 19000);
  assert.match(data.orders[0].order_ref, /^···\w{8}$/);
  const text = JSON.stringify(data);
  assert.ok(!text.includes("ord_lookup"), "raw provider order id never leaves the Worker");
});

await test("lookup: invalid email → 400 invalid_email; wrong email sees no orders", async () => {
  const env = makeEnv();
  const res = await handleApi(req("/api/account/restore", { body: { email: "not-an-email" } }), env);
  assert.equal(res.status, 400);
  const res2 = await handleApi(req("/api/account/restore", { body: { email: "stranger@example.com" } }), env);
  assert.deepEqual(await res2.json(), { ok: true, orders: [] });
});

await test("ungranted state: pending/unpaid orders never exist to grant — only settled rows are written", async () => {
  const env = makeEnv();
  // The only write path is a verified purchase event; there is no code path
  // that creates a pending row from a session id or a success URL. Prove the
  // lookup answers an empty list rather than inferring from anything else.
  const res = await handleApi(req("/api/account/restore", { body: { email: "buyer@example.com" } }), env);
  assert.deepEqual(await res.json(), { ok: true, orders: [] });
  assert.equal(env.orders.length, 0);
});

console.log(`\n${passed} offline fixture tests passed (rejection list of offline-checkout.json + webhook chain), network disabled, isolated storage.`);
