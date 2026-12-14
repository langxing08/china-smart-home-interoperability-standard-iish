-- 0012: plans.price_cents matches what the tier-tagged Waffo products charge.
-- Release ver_58b1d20f-599 honest-selling: the Waffo products tagged
-- shipsite_tier_id "pro" / "pro-annual" charge $19 / $190 (migration 0011's
-- "$79 store reading" was wrong and its pricing was reverted; migration 0010
-- had it right). The plans API must report the amounts checkout charges, not
-- the old ones. Display copy and checkout stay untouched.
UPDATE plans SET price_cents = 1900  WHERE id = 'pro';
UPDATE plans SET price_cents = 19000 WHERE id = 'pro-annual';
