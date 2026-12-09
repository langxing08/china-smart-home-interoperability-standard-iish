-- 0002: align the plans table with the pricing contract (monetization/1.3):
-- pro $19/month, pro-annual $192/year, team $79/month, team-annual
-- $792/year, draft-series-report $149 one-time. The 0001 seed carried
-- template prices ($129/$499/$299) and the wrong tier id ("professional").
DELETE FROM plans WHERE id IN ('professional', 'team', 'draft-series-report');
INSERT OR REPLACE INTO plans (id, name, price_cents, billing_period, entitlements, active) VALUES
  ('pro', 'Professional', 1900, 'month',
   '{"fullClauseLibrary":true,"clauseLookup":true,"officialVsDraftNotes":true,"vsMatterComparison":true,"timeline":true,"gbTranslation":"full working translation of the five IISH mandatory draft parts","draftSeriesReport":false,"changeAlerts":"email"}', 1),
  ('pro-annual', 'Professional (annual)', 19200, 'year',
   '{"fullClauseLibrary":true,"clauseLookup":true,"officialVsDraftNotes":true,"vsMatterComparison":true,"timeline":true,"gbTranslation":"full working translation of the five IISH mandatory draft parts","draftSeriesReport":false,"changeAlerts":"email"}', 1),
  ('team', 'Team', 7900, 'month',
   '{"fullClauseLibrary":true,"clauseLookup":true,"officialVsDraftNotes":true,"vsMatterComparison":true,"timeline":true,"gbTranslation":"full working translation of the five IISH mandatory draft parts","draftSeriesReport":false,"changeAlerts":"email","seats":5}', 1),
  ('team-annual', 'Team (annual)', 79200, 'year',
   '{"fullClauseLibrary":true,"clauseLookup":true,"officialVsDraftNotes":true,"vsMatterComparison":true,"timeline":true,"gbTranslation":"full working translation of the five IISH mandatory draft parts","draftSeriesReport":false,"changeAlerts":"email","seats":5}', 1),
  ('draft-series-report', 'Draft Series Report', 14900, NULL,
   '{"fullClauseLibrary":true,"gbTranslation":false,"draftSeriesReport":"part-by-part report on the draft series, delivered as PDF","changeAlerts":"email"}', 1);
