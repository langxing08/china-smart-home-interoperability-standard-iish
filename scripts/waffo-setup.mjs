// Setup of what this site sells on the owner's Waffo account: this site's own
// store per environment, the five products of the pricing contract
// (monetization/1.3) in the test portal (the preview charges with these, via
// the PAYMENT_TEST_* keys) and in the prod portal (the live PAYMENT_* keys),
// plus the one live-mode webhook at the production site's own
// /api/pay/webhook. Every product is tagged with the project and tier id so
// later runs find and reuse them instead of creating duplicates. Ids land in
// scripts/waffo-products.json and are carried to the Worker as
// WAFFO_PRODUCT_* vars in wrangler.toml ([env.preview.vars] = test ids,
// [env.production.vars] = live ids). Re-runnable: existing matching products
// are reused, an existing webhook is not added twice.
import { WaffoPancake } from "@waffo/pancake-ts";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const projectId = process.env.SHIPSITE_PROJECT_ID ?? "";
if (!projectId) throw new Error("SHIPSITE_PROJECT_ID missing");
const storeName = `IISH Homes (${projectId})`;
const PROD_WEBHOOK_URL = "https://iish.homes/api/pay/webhook";
const WEBHOOK_EVENTS = [
  "order.completed",
  "checkout.completed",
  "subscription.activated",
  "subscription.payment_succeeded",
  "subscription.renewed",
  "subscription.recovered",
  "subscription.canceled",
  "refund.succeeded",
];

const TIERS = [
  { id: "pro", kind: "subscription", name: "IISH Homes Professional", amount: "19.00", billingPeriod: "monthly", taxCategory: "saas" },
  { id: "pro-annual", kind: "subscription", name: "IISH Homes Professional (annual)", amount: "192.00", billingPeriod: "yearly", taxCategory: "saas" },
  { id: "team", kind: "subscription", name: "IISH Homes Team", amount: "79.00", billingPeriod: "monthly", taxCategory: "saas" },
  { id: "team-annual", kind: "subscription", name: "IISH Homes Team (annual)", amount: "792.00", billingPeriod: "yearly", taxCategory: "saas" },
  { id: "draft-series-report", kind: "onetime", name: "IISH Homes Draft Series Report", amount: "149.00", taxCategory: "digital_goods" },
];

const outPath = new URL("./waffo-products.json", import.meta.url);
const known = existsSync(outPath) ? JSON.parse(readFileSync(outPath, "utf8")) : {};
// Older runs wrote one flat map; the live ids it holds under the tier ids are
// reused as the prod portal's products, so nothing is created twice.
const previousLive = known.products ?? known;

function tag(tier) {
  return { shipsite_project_id: projectId, shipsite_tier_id: tier.id };
}

const secret = (name) => process.env[`SHIPSITE_SECRET_${name}`] ?? process.env[name] ?? "";

async function ensureStore(client, label) {
  const resource = client.stores;
  if (typeof resource?.list === "function") {
    const listed = await resource.list();
    const rows = listed?.stores ?? listed?.items ?? listed ?? [];
    for (const row of rows) {
      if (row?.name === storeName) return row;
    }
  }
  const result = await resource.create({ name: storeName });
  return result?.store ?? result;
}

async function findExisting(client, tier, fallbackId) {
  const resource = tier.kind === "subscription" ? client.subscriptionProducts : client.onetimeProducts;
  for (const method of ["list", "search", "page", "all"]) {
    if (typeof resource?.[method] !== "function") continue;
    const rows = await resource[method]({});
    const items = rows?.products ?? rows?.items ?? rows ?? [];
    for (const item of items) {
      const meta = item?.metadata ?? {};
      if (meta.shipsite_project_id === projectId && meta.shipsite_tier_id === tier.id) return item;
    }
  }
  return fallbackId ? { id: fallbackId } : null;
}

async function ensureProducts(client, label, fallbackIds) {
  const store = await ensureStore(client, label);
  const storeId = store?.id ?? store?.storeId;
  console.log(`[${label}] store ${storeId} (${store?.name ?? "?"})`);
  const ids = { ...fallbackIds };
  for (const tier of TIERS) {
    const existing = await findExisting(client, tier, ids[tier.id]);
    if (existing?.id) {
      console.log(`[${label}] ${tier.id} exists: ${existing.id}`);
      ids[tier.id] = existing.id;
      continue;
    }
    const created = tier.kind === "subscription"
      ? await client.subscriptionProducts.create({
          storeId,
          name: tier.name,
          billingPeriod: tier.billingPeriod,
          metadata: tag(tier),
          prices: { USD: { amount: tier.amount, taxCategory: tier.taxCategory } },
        })
      : await client.onetimeProducts.create({
          storeId,
          name: tier.name,
          metadata: tag(tier),
          prices: { USD: { amount: tier.amount, taxCategory: tier.taxCategory } },
        });
    const product = created?.product ?? created;
    console.log(`[${label}] created ${tier.id}: ${product.id}`);
    ids[tier.id] = product.id;
  }
  return { storeId, ids };
}

const testMerchant = secret("PAYMENT_TEST_MERCHANT_ID");
const testKey = secret("PAYMENT_TEST_PRIVATE_KEY");
const liveMerchant = secret("PAYMENT_MERCHANT_ID");
const liveKey = secret("PAYMENT_PRIVATE_KEY");
if (!testMerchant || !testKey) throw new Error("PAYMENT_TEST_MERCHANT_ID / PAYMENT_TEST_PRIVATE_KEY missing");
if (!liveMerchant || !liveKey) throw new Error("PAYMENT_MERCHANT_ID / PAYMENT_PRIVATE_KEY missing");

const test = new WaffoPancake({ merchantId: testMerchant, privateKey: testKey });
const testRun = await ensureProducts(test, "test", known.testProducts ?? {});
const live = new WaffoPancake({ merchantId: liveMerchant, privateKey: liveKey });
const liveRun = await ensureProducts(live, "live", previousLive);

// One enabled live-mode webhook at the live site's own /api/pay/webhook.
try {
  let has = false;
  if (typeof live.webhooks?.list === "function") {
    const listed = await live.webhooks.list({});
    const rows = listed?.webhooks ?? listed?.items ?? listed ?? [];
    has = Array.isArray(rows) && rows.some((r) => r?.url === PROD_WEBHOOK_URL && r?.testMode === false);
  }
  if (!has) {
    await live.webhooks.add({
      storeId: liveRun.storeId,
      channel: "http",
      url: PROD_WEBHOOK_URL,
      events: WEBHOOK_EVENTS,
      testMode: false,
    });
    console.log(`[webhook] added live webhook -> ${PROD_WEBHOOK_URL}`);
  } else {
    console.log("[webhook] live webhook already present");
  }
} catch (error) {
  console.warn(`[webhook] ${error?.message ?? error}`);
}

const results = {
  testStoreId: testRun.storeId,
  liveStoreId: liveRun.storeId,
  testProducts: testRun.ids,
  products: liveRun.ids,
};
writeFileSync(outPath, JSON.stringify(results, null, 2) + "\n");
console.log("wrote scripts/waffo-products.json");
console.log(JSON.stringify(results, null, 2));
