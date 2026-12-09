-- Owner decisions (orq_r17w88c01t, orq_r1l6kzrgam, orq_rt9a2eevy3): the
-- catalog is three tiers only — Free, Pro ($79/month), Team ($199/month).
-- The yearly SKUs, the one-time packs and the $149 report were all removed,
-- so /api/pay/plan matches the pricing page exactly.
DELETE FROM plans WHERE active IN (0, 1);
INSERT INTO plans (id, name, price_cents, billing_period, entitlements, active) VALUES
  ('free', 'Free', 0, 'none', '{"seats":1,"publishedStandardClauses":"all","draftClauseInterpretations":0,"diffTracking":false,"alerts":false}', 0),
  ('pro', 'Pro', 7900, 'month', '{"seats":1,"draftParts":5,"alertWindowHours":48,"diffTracking":true}', 1),
  ('team', 'Team', 19900, 'month', '{"seats":5,"draftParts":5,"alertWindowHours":48,"diffTracking":true}', 1);
