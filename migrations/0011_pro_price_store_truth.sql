-- 0011: Pro's rows follow the store, verified on both Waffo stores (test and
-- live) and in wrangler.toml's WAFFO_PRODUCT_* vars. The $79 "IISH Homes Pro"
-- and $790 "IISH Homes Pro (yearly)" products are what /api/pay/checkout
-- charges for tier ids pro / pro-annual (metadata shipsite_tier_id now
-- basic / basic-annual / pro / pro-annual on all four active SKUs), and
-- content/pricing.json shows Pro at $79/$790. 0010 set these rows to $19 by
-- the stale assumption it records; the store was never charging $19 for Pro.
UPDATE plans SET price_cents = 7900 WHERE id = 'pro';
UPDATE plans SET price_cents = 79000 WHERE id = 'pro-annual';
