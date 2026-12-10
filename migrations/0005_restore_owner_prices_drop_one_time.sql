-- 0005: restore the owner's final pricing (owner request 2026-12-10) and
-- remove the one-time and yearly SKUs for good. The catalog is three tiers:
-- Free $0, Professional $19/month, Team $79/month; yearly billing exists
-- only as an optional cycle at checkout, never as a plan row. The monthly
-- prices are back to the 0002 values, so each tier gets a fresh row here;
-- on the payment platform a changed price is a new product, never an edit
-- of the old one.
DELETE FROM plans WHERE id IN ('pro', 'pro-annual', 'team', 'team-annual', 'single-part', 'all-five-parts');
INSERT OR REPLACE INTO plans (id, name, price_cents, billing_period, entitlements, active) VALUES
  ('pro', 'Professional', 1900, 'month',
   '{"fullClauseLibrary":true,"clauseLookup":true,"draftClauseInterpretations":true,"officialVsDraftNotes":true,"vsMatterComparison":true,"timeline":true,"changeAlerts":"48h email","seats":1}', 1),
  ('team', 'Team', 7900, 'month',
   '{"fullClauseLibrary":true,"clauseLookup":true,"draftClauseInterpretations":true,"officialVsDraftNotes":true,"vsMatterComparison":true,"timeline":true,"changeAlerts":"48h email","seats":5}', 1);
