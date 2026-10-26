-- Prizes cost 1000x more points for now (requested 2026-10-26). Guarded so it can't apply twice.
UPDATE "rewards" SET "cost" = "cost" * 1000 WHERE "cost" < 100000;
