-- 0010: align the plans table with what checkout actually charges.
-- Tier ids were renamed in 0009 (pro $19 -> basic, team $79 -> pro), but the
-- price columns moved with the rename while the Waffo products kept their
-- original shipsite_tier_id metadata: the $19/$190 products still carry tier
-- "pro"/"pro-annual" and are what /api/pay/checkout charges for those ids
-- (launch check honest-selling:price-shown-not-charged, run_dc8d82ed-cd6).
-- The page (content/pricing.json) and the FAQ already show Pro at $19/$190;
-- this makes /api/pay/plan report the same numbers. No product, price or
-- tier id on the payment platform changes; Waffo charges the product price.
UPDATE plans SET price_cents = 1900 WHERE id = 'pro';
UPDATE plans SET price_cents = 19000 WHERE id = 'pro-annual';
