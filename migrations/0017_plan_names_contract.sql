-- 0017: display names follow the contract tiers (pricing.md): the $19/month
-- tier id "pro" is named Pro (1 seat), the $79/month tier id "team" is named
-- Team (5 seats). QA honest-selling matches the /pricing card names to the
-- contract and to what checkout charges; the page now sells exactly the
-- contract's three plans (Free / Pro $19 / Team $79), so the DB rows must
-- not carry the retired Basic/Team-renamed-Pro display names.
-- Idempotent; prices re-asserted at the contract values.
UPDATE plans SET name = 'Pro',  price_cents = 1900  WHERE id = 'pro';
UPDATE plans SET name = 'Pro',  price_cents = 19000 WHERE id = 'pro-annual';
UPDATE plans SET name = 'Team', price_cents = 7900  WHERE id = 'team';
UPDATE plans SET name = 'Team', price_cents = 79000 WHERE id = 'team-annual';
