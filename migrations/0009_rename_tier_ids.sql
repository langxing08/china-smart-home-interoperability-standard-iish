-- 0009: tier id rename (owner, 2026-12-10, orq_r12e1mig14) — migration 0007
-- renamed only the display names; the ids stayed. QA's honest-selling check
-- failed because the checkout tier id is what picks the Waffo product: the
-- Pro card ($79) resolved through the old id "pro" to the $19 Basic product.
-- Rename the ids so each id resolves to the product the page prices for it:
-- Professional/pro ($19/$190) -> basic/basic-annual, Team/team ($79/$790)
-- -> pro/pro-annual. Applied to plans and orders.tier_id in this order, so
-- "pro" is vacated before "team" takes it.
UPDATE plans SET id = 'basic' WHERE id = 'pro';
UPDATE plans SET id = 'basic-annual' WHERE id = 'pro-annual';
UPDATE orders SET tier_id = 'basic' WHERE tier_id = 'pro';
UPDATE orders SET tier_id = 'basic-annual' WHERE tier_id = 'pro-annual';
UPDATE plans SET id = 'pro' WHERE id = 'team';
UPDATE plans SET id = 'pro-annual' WHERE id = 'team-annual';
UPDATE orders SET tier_id = 'pro' WHERE tier_id = 'team';
UPDATE orders SET tier_id = 'pro-annual' WHERE tier_id = 'team-annual';
