-- Restore the approved pricing contract's full catalog (the pricing page and
-- /api/pay/plan must state exactly these plans and prices; the yearly price
-- sits beside its monthly plan, the one-time packs have no billing period).
DELETE FROM plans WHERE active IN (0, 1);
INSERT INTO plans (id, name, price_cents, billing_period, entitlements, active) VALUES
  ('free', 'Free', 0, 'none', '{"seats":1,"publishedStandardClauses":"all","draftClauseInterpretations":0,"diffTracking":false,"alerts":false}', 0),
  ('pro', 'Pro', 7900, 'month', '{"seats":1,"draftParts":5,"alertWindowHours":48,"diffTracking":true}', 1),
  ('pro-annual', 'Pro (billed yearly)', 79000, 'year', '{"seats":1,"draftParts":5,"alertWindowHours":48,"diffTracking":true}', 1),
  ('team', 'Team', 19900, 'month', '{"seats":5,"draftParts":5,"alertWindowHours":48,"diffTracking":true}', 1),
  ('team-annual', 'Team (billed yearly)', 199000, 'year', '{"seats":5,"draftParts":5,"alertWindowHours":48,"diffTracking":true}', 1),
  ('single-part', 'Single Part', 9900, 'none', '{"seats":1,"draftParts":1,"alertWindowHours":0,"diffTracking":false}', 1),
  ('all-five-parts', 'All Five Parts', 39500, 'none', '{"seats":1,"draftParts":5,"alertWindowHours":0,"diffTracking":false}', 1);
