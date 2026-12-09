-- Owner decisions (orq_r17w88c01t, orq_r1l6kzrgam, orq_rt9a2eevy3): exactly
-- three plan tiers — Free $0, Professional $19/month, Team $79/month. The two
-- annual SKUs and the $149 / per-part report SKUs are removed from the page,
-- the catalog and the Waffo products; no yearly cards.
DELETE FROM plans WHERE id NOT IN ('free', 'pro', 'team');
INSERT INTO plans (id, name, price_cents, billing_period, entitlements, active) VALUES
  ('free', 'Free — read the site', 0, 'none', '["site"]', 0),
  ('pro', 'Professional — $19 a month', 1900, 'month', '["site","clause-library","tracking"]', 1),
  ('team', 'Team — $79 a month', 7900, 'month', '["site","clause-library","tracking","team"]', 1)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  price_cents = excluded.price_cents,
  billing_period = excluded.billing_period,
  active = excluded.active;
