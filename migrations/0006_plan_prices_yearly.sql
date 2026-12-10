-- 0006: yearly contract tiers (owner's final pricing, 2026-12-10):
-- Professional monthly $19 / yearly $190 (≈ $16/month), Team monthly $79 /
-- yearly $790 (≈ $66/month); one-time SKUs stay removed for good.
DELETE FROM plans WHERE id IN ('single-part', 'all-five-parts', 'draft-series-report');
DELETE FROM plans WHERE id IN ('pro-annual', 'team-annual');
INSERT INTO plans (id, name, price_cents, billing_period, entitlements, active)
  SELECT 'pro-annual', 'Professional (yearly)', 19000, 'year', entitlements, 1 FROM plans WHERE id = 'pro';
INSERT INTO plans (id, name, price_cents, billing_period, entitlements, active)
  SELECT 'team-annual', 'Team (yearly)', 79000, 'year', entitlements, 1 FROM plans WHERE id = 'team';
