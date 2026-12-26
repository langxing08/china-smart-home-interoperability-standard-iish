// Offline Waffo mock for scripts/offline-waffo.mjs (offline-checkout.json:
// offlineOnly, empty plans — rejection and grant-fixture tests only, no
// hosted checkout ever runs). Stands in for @waffo/pancake-ts: the module
// loader (scripts/offline-waffo-loader.mjs) maps the real package here, so
// backend/api.mjs runs against its actual handlers with a mock provider and
// the network disabled. verifyWebhook keeps the real signature contract
// (X-Waffo-Signature: "sha256=<hex>" over the raw body) with an HMAC fixture
// key instead of Waffo's built-in RSA public key — offline we cannot hold
// Waffo's private key, but every delivery below is really signed and really
// verified, or really rejected.
import { createHmac, timingSafeEqual } from "node:crypto";

export const FIXTURE_SECRET = "offline-waffo-fixture-key-2026";

function sign(raw) {
  return "sha256=" + createHmac("sha256", FIXTURE_SECRET).update(raw).digest("hex");
}

export class WaffoPancake {
  constructor({ merchantId, privateKey }) {
    if (!merchantId || !privateKey) throw new Error("merchantId and privateKey are required");
    this.merchantId = merchantId;
    this.privateKey = privateKey;
    // Any call would leave this machine: prove it never happens.
    this.checkout = {
      anonymous: {
        create: async () => {
          throw new Error("NETWORK DISABLED: hosted checkout must never run in offline fixture tests");
        },
      },
    };
  }
}

export function verifyWebhook(raw, signature) {
  const expected = sign(raw);
  const a = Buffer.from(String(signature ?? ""));
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new Error("webhook signature verification failed");
  }
  const event = JSON.parse(raw);
  return {
    eventId: String(event.eventId ?? ""),
    mode: String(event.mode ?? ""),
    eventType: String(event.eventType ?? event.type ?? ""),
    data: event.data ?? {},
  };
}

// Fixture helper: sign a delivery the way Waffo would.
export function signFixtureDelivery(raw) {
  return sign(raw);
}
