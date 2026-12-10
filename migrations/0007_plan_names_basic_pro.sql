-- 0007: tier rename (owner, 2026-12-10, orq_r12e1mig14): the three tiers are
-- now Free, Basic, Pro — Professional (pro, $19/$190) renamed Basic, Team
-- (team, $79/$790) renamed Pro. Price digits unchanged; tier ids stay.
UPDATE plans SET name = 'Basic' WHERE id = 'pro' AND name = 'Professional';
UPDATE plans SET name = 'Basic (yearly)' WHERE id = 'pro-annual' AND name = 'Professional (yearly)';
UPDATE plans SET name = 'Pro' WHERE id = 'team' AND name = 'Team';
UPDATE plans SET name = 'Pro (yearly)' WHERE id = 'team-annual' AND name = 'Team (yearly)';
