// Ensures this site's four subscription SKUs exist in the site's one Waffo
// store (backend/api.mjs names this script: the product ids it prints are what
// wrangler.toml's WAFFO_PRODUCT_* vars point at).
//
//   node scripts/waffo-setup.mjs            # ensure everywhere (test first)
//   node scripts/waffo-setup.mjs checkout   # real create-checkout-session probe
//
// Pattern (owner-accounts.md "Waffo: the site's one store"): list stores first,
// never make one; list products and reuse only ones that carry this project's
// metadata AND the exact price we sell at; create the rest with an
// idempotency key so a retry never doubles a product. Historical products in
// the store whose price or tier does not match the pricing contract are never
// reused — they stay as they are, untouched.

import { createHash, createPrivateKey, createSign } from "node:crypto";
import { readFileSync } from "node:fs";

const env = process.env;
const project = env.SHIPSITE_PROJECT_ID || "";
if (!project) throw new Error("waffo-setup: SHIPSITE_PROJECT_ID is required");

const CATALOG = [
  { tier: "pro",          name: "IISH Homes Basic",          billingPeriod: "monthly", usd: "19.00" },
  { tier: "pro-annual",   name: "IISH Homes Basic (yearly)", billingPeriod: "yearly",  usd: "190.00" },
  { tier: "team",         name: "IISH Homes Pro",            billingPeriod: "monthly", usd: "79.00" },
  { tier: "team-annual",  name: "IISH Homes Pro (yearly)",   billingPeriod: "yearly",  usd: "790.00" },
];

const pick = (...names) => { for (const n of names) if (env[n]) return env[n]; return ""; };
const test = {
  mode: "test",
  merchant: pick("SHIPSITE_SECRET_PAYMENT_TEST_MERCHANT_ID", "PAYMENT_TEST_MERCHANT_ID"),
  pem: pick("SHIPSITE_SECRET_PAYMENT_TEST_PRIVATE_KEY", "PAYMENT_TEST_PRIVATE_KEY"),
};
const live = {
  mode: "live",
  merchant: pick("SHIPSITE_SECRET_PAYMENT_MERCHANT_ID", "PAYMENT_MERCHANT_ID"),
  pem: pick("SHIPSITE_SECRET_PAYMENT_PRIVATE_KEY", "PAYMENT_PRIVATE_KEY"),
};
const contexts = [test, live].filter((c) => c.merchant && c.pem);
if (!contexts.length) throw new Error("waffo-setup: a Waffo merchant id and private key are needed");
if (test.merchant && live.merchant && test.merchant !== live.merchant) {
  throw new Error("waffo-setup: Waffo test and live merchant mismatch");
}
for (const c of contexts) {
  const pem = c.pem.replace(/\\n/g, "\n").trim();
  if (pem.includes("-----")) { c.signer = createPrivateKey(pem); continue; }
  const der = Buffer.from(pem.replace(/\s+/g, ""), "base64");
  try { c.signer = createPrivateKey({ key: der, format: "der", type: "pkcs8" }); }
  catch { c.signer = createPrivateKey({ key: der, format: "der", type: "pkcs1" }); }
}

// The checkout probe's return URLs: the site's own configured origin, read
// from the environment or from wrangler.toml's [env.production.vars] — never
// a hard-coded host.
function siteOrigin() {
  if (env.NEXT_PUBLIC_SITE_URL) return env.NEXT_PUBLIC_SITE_URL;
  try {
    const sections = readFileSync("wrangler.toml", "utf8").split(/^[ \t]*\[/m);
    const section = sections.find((part) => part.startsWith("env.production.vars]")) || "";
    const match = section.match(/^\s*NEXT_PUBLIC_SITE_URL\s*=\s*"(https:\/\/[^"]+)"/m);
    if (match) return match[1];
  } catch {}
  throw new Error("waffo-setup: no NEXT_PUBLIC_SITE_URL for the checkout probe's return URLs");
}

// Raw signed POST (same scheme as the store command in owner-accounts.md).
async function waffo(ctx, path, payload, idempotencyKey) {
  const body = JSON.stringify(payload);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const digest = createHash("sha256").update(body).digest("base64");
  const headers = { "content-type": "application/json", "x-merchant-id": ctx.merchant, "x-timestamp": timestamp };
  headers["x-signature"] = createSign("RSA-SHA256").update("POST\n" + path + "\n" + timestamp + "\n" + digest).sign(ctx.signer, "base64");
  if (idempotencyKey) headers["x-idempotency-key"] = idempotencyKey;
  const response = await fetch("https://api.waffo.ai" + path, { method: "POST", headers, body });
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = JSON.stringify(answer.errors || answer.error || answer).slice(0, 300);
    throw new Error(`Waffo ${ctx.mode} ${response.status} on ${path}: ${detail}`);
  }
  // A 200 with GraphQL errors is handed to graphql(), which narrows the query.
  if (Array.isArray(answer.errors) && answer.errors.length) {
    return { ...(answer.data || {}), errors: answer.errors };
  }
  return answer.data || {};
}

async function graphql(ctx, query, variables) {
  const data = await waffo(ctx, "/v1/graphql", { query, variables });
  if (data && data.errors && data.errors.length) {
    const error = new Error("graphql: " + JSON.stringify(data.errors).slice(0, 300));
    error.graphql = true;
    throw error;
  }
  return data;
}

// The store: the one whose name carries this project id (the store command's
// rule). Never created here and never renamed — list only, and stop if it is
// not exactly the one.
function carries(name) {
  for (let at = name.indexOf(project); at >= 0; at = name.indexOf(project, at + 1)) {
    if (!/[\w-]/.test(name[at - 1] || " ") && !/[\w-]/.test(name[at + project.length] || " ")) return true;
  }
  return false;
}

async function resolveStore(ctx) {
  const { stores } = await graphql(ctx, "query { stores { id name status prodEnabled } }", {});
  const mine = stores.filter((store) => carries(store.name));
  if (mine.length !== 1) throw new Error(`waffo-setup: expected exactly one store named for ${project}, found ${mine.length}: ${stores.map((s) => s.id).join(", ")}`);
  return mine[0];
}

async function listProducts(ctx, storeId) {
  // prices is an object list ([SubscriptionCurrencyPrice!]!) and needs a
  // selection of subfields; try the richest shape first and narrow on schema
  // errors until one works.
  const queries = [
    "query($id: String!) { subscriptionProducts(storeId: $id, limit: 50) { id name billingPeriod status metadata prices { currency priceInfo { amount trialAmount } } createdAt } }",
    "query($id: String!) { subscriptionProducts(storeId: $id, limit: 50) { id name billingPeriod status metadata createdAt } }",
  ];
  for (let attempt = 0; attempt < queries.length; attempt += 1) {
    try {
      const { subscriptionProducts } = await graphql(ctx, queries[attempt], { id: storeId });
      return subscriptionProducts || [];
    } catch (error) {
      if (!error.graphql || attempt === queries.length - 1) throw error;
    }
  }
  return [];
}

function priceUsd(prices) {
  if (prices == null) return "";
  if (typeof prices === "string") { try { prices = JSON.parse(prices); } catch { return ""; } }
  // GraphQL shape: [SubscriptionCurrencyPrice!]! — each entry is
  // { currency, priceInfo { amount } }; the SDK echo may flatten it.
  const list = Array.isArray(prices)
    ? prices
    : Object.entries(prices).map(([currency, value]) => ({ currency, priceInfo: { amount: value && typeof value === "object" ? value.amount : value } }));
  for (const entry of list) {
    if (String(entry?.currency ?? "").toUpperCase() !== "USD") continue;
    const amount = entry?.priceInfo?.amount ?? entry?.amount;
    if (amount != null) return String(amount);
  }
  return "";
}

const sameMoney = (a, b) => Number.parseFloat(a) === Number.parseFloat(b);

// Waffo lists metadata as a JSON-encoded string; the create echo returns it as
// an object. Accept both.
function metaOf(entry) {
  const meta = entry?.metadata;
  if (meta && typeof meta === "object") return meta;
  if (typeof meta === "string") {
    try {
      const parsed = JSON.parse(meta);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch { return {}; }
  }
  return {};
}

// A stored product is reused only when it is one of ours (project + tier
// metadata), its billing period and USD price match the pricing contract, and
// it is active. Anything else (the store's historical inactive leftovers with
// mismatched prices) is left alone and never charged with.
function reusable(entry, wanted) {
  const meta = metaOf(entry);
  if (meta.shipsite_project_id !== project || meta.shipsite_tier_id !== wanted.tier) return false;
  if (String(entry.billingPeriod ?? "").toLowerCase() !== wanted.billingPeriod) return false;
  const usd = priceUsd(entry.prices);
  if (!usd || !sameMoney(usd, wanted.usd)) return false;
  return String(entry.status ?? "").toLowerCase() === "active";
}

async function ensure(ctx, store) {
  console.log(`\n== ensure (${ctx.mode}) in ${store.id} (prodEnabled=${store.prodEnabled}) ==`);
  const listed = await listProducts(ctx, store.id);
  const { WaffoPancake } = await import("@waffo/pancake-ts");
  const client = new WaffoPancake({ merchantId: ctx.merchant, privateKey: ctx.pem.replace(/\\n/g, "\n").trim() });
  const made = [];
  const result = {};
  for (const wanted of CATALOG) {
    const existing = listed.find((entry) => reusable(entry, wanted));
    if (existing) {
      result[wanted.tier] = existing.id;
      console.log(`= ${wanted.tier}: reuse ${existing.id} (${existing.name}, ${wanted.usd} USD/${wanted.billingPeriod})`);
      continue;
    }
    const stale = listed.filter((entry) => {
      const meta = metaOf(entry);
      return meta.shipsite_project_id === project && meta.shipsite_tier_id === wanted.tier;
    });
    if (stale.length) {
      console.log(`! ${wanted.tier}: ${stale.length} tagged product(s) exist but none matches (${stale.map((s) => `${s.id}:${priceUsd(s.prices) || "?"} USD/${String(s.status)}`).join(", ")}) — creating a fresh one`);
    }
    const product = await client.subscriptionProducts.create({
      storeId: store.id,
      name: wanted.name,
      billingPeriod: wanted.billingPeriod,
      prices: { USD: { amount: wanted.usd, taxCategory: "saas" } },
      metadata: { shipsite_project_id: project, shipsite_tier_id: wanted.tier },
    }, { idempotencyKey: `shipsite-${project}-${wanted.tier}-${ctx.mode}` });
    const created = product?.product ?? product ?? {};
    const id = created?.id ?? created?.productId ?? product?.id ?? product?.productId ?? "";
    if (!id || !id.startsWith("PROD_")) throw new Error(`waffo-setup: create for ${wanted.tier} returned no product id (${JSON.stringify(product).slice(0, 200)})`);
    if (String(created?.status ?? "").toLowerCase() !== "active") {
      await client.subscriptionProducts.updateStatus({ id, status: "active" });
    }
    result[wanted.tier] = id;
    made.push(id);
    console.log(`+ ${wanted.tier}: created ${id} (${wanted.name}, ${wanted.usd} USD/${wanted.billingPeriod})`);
  }
  return { result, made, client };
}

// A product created in the test environment lives there until published; the
// production Worker charges with the live key, so every created product is
// published and the result is re-read under the other key when both exist.
async function publishAll(ctx, client, ids) {
  for (const id of ids) {
    try {
      await client.subscriptionProducts.publish({ id });
      console.log(`^ published ${id} to production`);
    } catch (error) {
      console.log(`! publish ${id}: ${String(error?.message ?? error).slice(0, 200)}`);
    }
  }
}

async function verifyOther(other, store) {
  const listed = await listProducts(other, store.id);
  const found = {};
  for (const wanted of CATALOG) {
    const entry = listed.find((item) => reusable(item, wanted));
    found[wanted.tier] = entry?.id ?? "(missing)";
  }
  return found;
}

async function checkoutProbe(ctx, store, productId) {
  const { WaffoPancake } = await import("@waffo/pancake-ts");
  const client = new WaffoPancake({ merchantId: ctx.merchant, privateKey: ctx.pem.replace(/\\n/g, "\n").trim() });
  const origin = siteOrigin();
  const session = await client.checkout.anonymous.create({
    productId,
    currency: "USD",
    successUrl: `${origin}/api/pay/return`,
    cancelUrl: `${origin}/pricing/?payment=cancelled`,
    metadata: { shipsite_project_id: project, shipsite_tier_id: "pro", shipsite_plan: "pro" },
  });
  const url = session?.checkoutUrl ?? session?.checkout_url ?? "";
  if (!url) throw new Error(`waffo-setup: checkout session for ${productId} returned no url (${JSON.stringify(session).slice(0, 200)})`);
  const host = new URL(url).host;
  console.log(`WAFFO_CHECKOUT_${ctx.mode.toUpperCase()}=ok product=${productId} session=${session?.sessionId ?? session?.session_id ?? "?"} hosted=${host} url=${url}`);
  return url;
}

const arg = (env.WAFFO_SETUP_MODE || process.argv[2] || "").toLowerCase();
const store = await resolveStore(contexts[0]);

// The live webhook: read the store's webhooks first and add one only when
// none already points at the live site's own /api/pay/webhook in live mode
// (owner-accounts.md "Waffo webhooks"). This command never updates or removes
// a webhook — not ours, not another site's.
if (arg === "webhooks") {
  const liveCtx = contexts.find((c) => c.mode === "live");
  if (!liveCtx) throw new Error("waffo-setup: webhooks needs the live keys");
  const target = siteOrigin() + "/api/pay/webhook";
  const queries = [
    "query($id: String!) { store(id: $id) { storeWebhooks { id url channel testMode enabled status events } } }",
    "query($id: String!) { store(id: $id) { storeWebhooks { id url channel testMode } } }",
  ];
  let hooks = null;
  for (let attempt = 0; attempt < queries.length; attempt += 1) {
    try {
      const data = await graphql(liveCtx, queries[attempt], { id: store.id });
      hooks = data?.store?.storeWebhooks ?? [];
      break;
    } catch (error) {
      if (!error.graphql || attempt === queries.length - 1) throw error;
    }
  }
  console.log("== storeWebhooks (every mode, listed only) ==");
  for (const hook of hooks ?? []) {
    console.log(`${hook.id} ${hook.url} testMode=${hook.testMode} enabled=${hook.enabled ?? "?"} status=${hook.status ?? "?"}`);
  }
  const mine = (hooks ?? []).filter((hook) => !hook.testMode && hook.url === target);
  if (mine.length >= 1) {
    console.log("LIVE_WEBHOOK=present " + JSON.stringify(mine.map((hook) => hook.id)));
  } else {
    // Exactly the events backend/api.mjs's handleWebhook acts on.
    const events = [
      "order.completed",
      "subscription.activated",
      "subscription.payment_succeeded",
      "subscription.renewed",
      "subscription.recovered",
      "subscription.canceled",
      "subscription.canceling",
      "refund.succeeded",
    ];
    const { WaffoPancake } = await import("@waffo/pancake-ts");
    const client = new WaffoPancake({ merchantId: liveCtx.merchant, privateKey: liveCtx.pem.replace(/\\n/g, "\n").trim() });
    const { webhook } = await client.webhooks.add({ storeId: store.id, channel: "http", url: target, events, testMode: false });
    console.log(`LIVE_WEBHOOK=added ${webhook?.id ?? "?"} url=${target} events=${events.length}`);
  }
  process.exit(0);
}
console.log(`WAFFO_STORE_ID=${store.id} (${store.name})`);

if (arg === "list") {
  for (const ctx of contexts) {
    console.log(`\n== list (${ctx.mode}) ==`);
    console.log(JSON.stringify(await listProducts(ctx, store.id), null, 1));
  }
  process.exit(0);
}

// Publishing (below) gives the live side its own product ids — the live
// mirror of each test product. The live key never creates here: an earlier
// version did and left duplicate products that publish never touched.
// retireStrays walks the store with the live key and judges by metadata:
// whatever matches the contract's tier, period and price stays active (the
// live mirrors included), only true strays — mismatched price, period or
// tier — go inactive. An id never decides.
async function retireStrays(live, store) {
  const listed = await listProducts(live, store.id);
  const { WaffoPancake } = await import("@waffo/pancake-ts");
  const client = new WaffoPancake({ merchantId: live.merchant, privateKey: live.pem.replace(/\\n/g, "\n").trim() });
  const mine = listed.filter((entry) => metaOf(entry).shipsite_project_id === project);
  // An id set cannot tell a stray from a live mirror: publishing gives the
  // live side its own product ids, so strays are judged by catalog fit
  // (tier + period + price), never by id. A fit that is inactive is brought
  // back (an earlier id-based pass retired the live mirrors); a mismatch that
  // is active (historical leftovers at wrong prices) is retired.
  let retired = 0;
  let revived = 0;
  for (const entry of mine) {
    const wanted = CATALOG.find((w) => {
      const meta = metaOf(entry);
      if (meta.shipsite_tier_id !== w.tier) return false;
      if (String(entry.billingPeriod ?? "").toLowerCase() !== w.billingPeriod) return false;
      const usd = priceUsd(entry.prices);
      return !!usd && sameMoney(usd, w.usd);
    });
    const active = String(entry.status ?? "").toLowerCase() === "active";
    if (wanted && !active) {
      try {
        await client.subscriptionProducts.updateStatus({ id: entry.id, status: "active" });
        revived += 1;
        console.log(`+ reactivated ${entry.id} (${entry.name ?? wanted.name}) -> active`);
      } catch (error) {
        console.log(`! reactivate ${entry.id}: ${String(error?.message ?? error).slice(0, 200)}`);
      }
    } else if (!wanted && active) {
      try {
        await client.subscriptionProducts.updateStatus({ id: entry.id, status: "inactive" });
        retired += 1;
        console.log(`- retired stray ${entry.id} (${entry.name ?? "?"}) -> inactive`);
      } catch (error) {
        console.log(`! retire ${entry.id}: ${String(error?.message ?? error).slice(0, 200)}`);
      }
    }
  }
  if (!retired && !revived) console.log("no active stray products to retire");
}

const ids = {};
const testCtx = contexts.find((c) => c.mode === "test") || contexts[0];
const liveCtx = contexts.find((c) => c.mode === "live");
const { result, made, client } = await ensure(testCtx, store);
ids[testCtx.mode] = result;
if (made.length) await publishAll(testCtx, client, made);
if (liveCtx) {
  console.log(`\n== verify (live, same store seen with the live key) ==`);
  ids.live = await verifyOther(liveCtx, store);
  console.log(JSON.stringify(ids.live, null, 1));
  await retireStrays(liveCtx, store);
}
if (arg === "checkout") {
  const ctx = contexts.find((c) => c.mode === "test") || contexts[0];
  const productId = ids[ctx.mode]?.pro ?? "";
  if (!productId) throw new Error("waffo-setup: no pro product id to probe checkout with");
  await checkoutProbe(ctx, store, productId);
}
console.log("WAFFO_PRODUCT_IDS=" + JSON.stringify(ids));
