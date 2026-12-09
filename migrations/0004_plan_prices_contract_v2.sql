-- 0004: align the plans table with the current pricing contract:
-- pro $79/month, pro-annual $790/year, team $199/month, team-annual
-- $1990/year, single-part $99 one-time, all-five-parts $395 one-time.
-- Prices changed from the 0002/0003 catalog ($19/$79), so each subscription
-- tier gets a fresh row here; on the payment platform a changed price is a
-- new product, never an edit of the old one.
DELETE FROM plans WHERE id IN ('pro', 'pro-annual', 'team', 'team-annual', 'single-part', 'all-five-parts');
INSERT OR REPLACE INTO plans (id, name, price_cents, billing_period, entitlements, active) VALUES
  ('pro', 'Professional', 7900, 'month',
   '{"fullClauseLibrary":true,"clauseLookup":true,"draftClauseInterpretations":true,"officialVsDraftNotes":true,"vsMatterComparison":true,"timeline":true,"changeAlerts":"48h email"}', 1),
  ('pro-annual', 'Professional (annual)', 79000, 'year',
   '{"fullClauseLibrary":true,"clauseLookup":true,"draftClauseInterpretations":true,"officialVsDraftNotes":true,"vsMatterComparison":true,"timeline":true,"changeAlerts":"48h email"}', 1),
  ('team', 'Team', 19900, 'month',
   '{"fullClauseLibrary":true,"clauseLookup":true,"draftClauseInterpretations":true,"officialVsDraftNotes":true,"vsMatterComparison":true,"timeline":true,"changeAlerts":"48h email","seats":5}', 1),
  ('team-annual', 'Team (annual)', 199000, 'year',
   '{"fullClauseLibrary":true,"clauseLookup":true,"draftClauseInterpretations":true,"officialVsDraftNotes":true,"vsMatterComparison":true,"timeline":true,"changeAlerts":"48h email","seats":5}', 1),
  ('single-part', 'Single Draft Part', 9900, NULL,
   '{"draftClauseInterpretations":"one draft part, clause-level English interpretations","fullClauseLibrary":false,"changeAlerts":"email"}', 1),
  ('all-five-parts', 'All Five Draft Parts', 39500, NULL,
   '{"draftClauseInterpretations":"all five draft parts, clause-level English interpretations","fullClauseLibrary":true,"changeAlerts":"48h email"}', 1);
