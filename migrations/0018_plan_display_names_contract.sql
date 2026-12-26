-- 0018: display names back to the 12-10 contract (owner, 2026-12: "请把页面
-- 档位名改回 Free/Basic/Pro（Basic=1 席 $19，Pro=5 席 $79）"). The tier ids
-- stay pro / pro-annual / team / team-annual (they are what checkout,
-- metadata and the webhook carry); only the displayed name changes:
--   pro / pro-annual  -> "Basic (1 seat)"   $19/mo, $190/yr
--   team / team-annual -> "Pro (5 seats)"    $79/mo, $790/yr
-- This replaces 0017's Pro/Team display naming. Prices are re-asserted at
-- the contract values (unchanged). Idempotent.
UPDATE plans SET name = 'Basic (1 seat)', price_cents = 1900  WHERE id = 'pro';
UPDATE plans SET name = 'Basic (1 seat)', price_cents = 19000 WHERE id = 'pro-annual';
UPDATE plans SET name = 'Pro (5 seats)',  price_cents = 7900  WHERE id = 'team';
UPDATE plans SET name = 'Pro (5 seats)',  price_cents = 79000 WHERE id = 'team-annual';
