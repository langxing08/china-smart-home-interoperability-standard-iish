// One-off: archive (deactivate) the SKUs removed from the pricing contract at
// the owner's request (2026-12: keep exactly three tiers — Free / Professional
// / Team, monthly billing only). The yearly SKUs (pro-annual, team-annual) and
// the one-time draft-series-report product are deactivated in the test portal
// (preview) and the prod portal (live) so no buyer can reach them; nothing is
// hard-deleted. Run: node scripts/waffo-archive-removed.mjs
import { WaffoPancake } from "@waffo/pancake-ts";

const secret = (name) => process.env[`SHIPSITE_SECRET_${name}`] ?? process.env[name] ?? "";

const REMOVED = {
  test: {
    "pro-annual": "PROD_3PHGjEdZDqaRqb9cZ9efqw",
    "team-annual": "PROD_5DPBmUWVRkXiJfRyF5IhNt",
    "draft-series-report": "PROD_3meOl0b8uxqyIOsPLZkQIS",
  },
  live: {
    "pro-annual": "PROD_6283OCQgJkzJNgzKUlcT61",
    "team-annual": "PROD_2bnKwlSiuSVAtRmRVNG5xQ",
    "draft-series-report": "PROD_6UnssvjDFiG6Fl5X99PjT4",
  },
};

const testMerchant = secret("PAYMENT_TEST_MERCHANT_ID");
const testKey = secret("PAYMENT_TEST_PRIVATE_KEY");
const liveMerchant = secret("PAYMENT_MERCHANT_ID");
const liveKey = secret("PAYMENT_PRIVATE_KEY");
if (!testMerchant || !testKey) throw new Error("PAYMENT_TEST_MERCHANT_ID / PAYMENT_TEST_PRIVATE_KEY missing");
if (!liveMerchant || !liveKey) throw new Error("PAYMENT_MERCHANT_ID / PAYMENT_PRIVATE_KEY missing");

const clients = {
  test: new WaffoPancake({ merchantId: testMerchant, privateKey: testKey }),
  live: new WaffoPancake({ merchantId: liveMerchant, privateKey: liveKey }),
};

for (const [label, client] of Object.entries(clients)) {
  for (const [tier, id] of Object.entries(REMOVED[label])) {
    if (tier === "draft-series-report") {
      const resource = client.onetimeProducts;
      const method = typeof resource?.updateStatus === "function" ? "updateStatus" : null;
      if (!method) {
        console.warn(`[${label}] ${tier}: no updateStatus on onetimeProducts, skipped (${id})`);
        continue;
      }
      await resource[method]({ id, status: "inactive" });
      console.log(`[${label}] deactivated ${tier}: ${id}`);
    } else {
      await client.subscriptionProducts.updateStatus({ id, status: "inactive" });
      console.log(`[${label}] deactivated ${tier}: ${id}`);
    }
  }
}
console.log("done");
