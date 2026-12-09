-- Owner request (orq_rt9a2eevy3, orq_r17w88c01t, orq_r1l6kzrgam): the catalog
-- is three tiers only — Free $0, Professional $19/month, Team $79/month.
-- Migration 0002 inserted the annual SKUs and the one-time report row that
-- the old contract carried; they are removed from the catalog now, so the
-- price directory (/api/pay/plan) matches the pricing page exactly.
-- No product is deleted on the payment platform by this file; a subscription
-- on a removed SKU would keep its row in the ledger, so the delete below is
-- a hard delete of the catalog entry only.
DELETE FROM plans WHERE id IN ('pro-annual', 'team-annual', 'draft-series-report');
