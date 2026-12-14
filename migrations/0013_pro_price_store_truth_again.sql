-- 0013: re-assert the store-truth prices for Pro. 0011 already set
-- pro=$79 (7900) and pro-annual=$790 (79000), matching the Waffo products
-- ("IISH Homes Pro" / "IISH Homes Pro (yearly)", metadata
-- shipsite_tier_id=pro / pro-annual) and the $79/$790 shown on /pricing.
-- A migration 0012 applied on 2026-12-14 07:13 from a tree state that is no
-- longer this one overwrote both rows back to $19/$190 while the store kept
-- charging $79/$790 — the exact conflict QA's honest-selling check reports
-- ("Pro shown at $79 a month but checkout charges $19 a month").
-- Idempotent; safe to re-run.
UPDATE plans SET price_cents = 7900  WHERE id = 'pro';
UPDATE plans SET price_cents = 79000 WHERE id = 'pro-annual';
