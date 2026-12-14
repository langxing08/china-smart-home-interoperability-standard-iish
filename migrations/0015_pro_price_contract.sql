-- Contract prices for the Pro card (owner decision 2026-12-14: Team renamed
-- Pro, prices unchanged from Team: $79/month, $790/year ≈ $66 a month).
-- Supersedes 0014, which carried the retired $19/$190 numbers onto the
-- renamed pro rows and broke page↔checkout price agreement (QA finding B1).
UPDATE plans SET price_cents = 7900  WHERE id = 'pro';
UPDATE plans SET price_cents = 79000 WHERE id = 'pro-annual';
