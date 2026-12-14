-- Contract tier ids (pricing.md, owner decision 2026-12-14): pro = $19/month
-- (displayed as Basic), pro-annual = $190/year, team = $79/month 5 seats
-- (displayed as Pro), team-annual = $790/year. Renames the rows so every
-- checkout plan id resolves to the tier the contract prices. Prices and
-- entitlements are re-asserted at the contract values; only ids and display
-- names move. Rename order matters (pro-annual must free its id first).
UPDATE plans SET id = 'team-annual' WHERE id = 'pro-annual';
UPDATE plans SET id = 'team',        name = 'Pro' WHERE id = 'pro';
UPDATE plans SET id = 'pro-annual' WHERE id = 'basic-annual';
UPDATE plans SET id = 'pro',        name = 'Basic' WHERE id = 'basic';
UPDATE plans SET price_cents = 1900   WHERE id = 'pro';
UPDATE plans SET price_cents = 19000  WHERE id = 'pro-annual';
UPDATE plans SET price_cents = 7900   WHERE id = 'team';
UPDATE plans SET price_cents = 79000  WHERE id = 'team-annual';
