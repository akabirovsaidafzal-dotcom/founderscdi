ALTER TABLE "mock_sessions" ALTER COLUMN "start_time" SET DEFAULT '10:00';--> statement-breakpoint
ALTER TABLE "mock_sessions" ADD COLUMN "end_time" text DEFAULT '13:00' NOT NULL;--> statement-breakpoint
-- The old counter could hand out the same seat number twice (book, cancel, book again).
-- Keep the earliest booking on each seat; the later one gets no seat and is asked to choose.
UPDATE "mock_registrations" r SET "seat_no" = NULL
WHERE r."seat_no" IS NOT NULL AND r."status" IN ('registered','attended','no_show')
  AND EXISTS (
    SELECT 1 FROM "mock_registrations" o
    WHERE o."session_id" = r."session_id" AND o."seat_no" = r."seat_no" AND o."id" <> r."id"
      AND o."status" IN ('registered','attended','no_show')
      AND (o."created_at" < r."created_at" OR (o."created_at" = r."created_at" AND o."id" < r."id"))
  );--> statement-breakpoint
-- Sunday mocks now run 10:00-13:00 (upcoming sessions and the saved default)
UPDATE "mock_sessions" SET "start_time" = '10:00' WHERE "start_time" = '09:00' AND "date" >= to_char(now(), 'YYYY-MM-DD');--> statement-breakpoint
UPDATE "settings" SET "value" = jsonb_set("value", '{startTime}', '"10:00"') WHERE "key" = 'mock' AND "value"->>'startTime' = '09:00';--> statement-breakpoint
CREATE UNIQUE INDEX "mock_reg_seat_unique" ON "mock_registrations" USING btree ("session_id","seat_no") WHERE status in ('registered','attended','no_show') and seat_no is not null;