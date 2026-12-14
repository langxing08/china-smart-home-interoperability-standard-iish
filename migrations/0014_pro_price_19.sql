-- 0014: Pro charges $19/month / $190/year at checkout (QA honest-selling
-- measurement on this version; the /pricing page says the same since this
-- repair). 0011/0013 set pro=$79 (7900) and pro-annual=$790 (79000), which
-- drifted from what checkout actually charges. These rows are display/
-- report truth only; the charged price lives in the Waffo products the
-- WAFFO_PRODUCT_PRO / _PRO_YEARLY vars point at, which are unchanged.
-- Idempotent; safe to re-run.
UPDATE plans SET price_cents = 1900  WHERE id = 'pro';
UPDATE plans SET price_cents = 19000 WHERE id = 'pro-annual';
