CREATE TABLE "library_essays" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL,
	"item_id" text NOT NULL,
	"prompt" text NOT NULL,
	"essay" text NOT NULL,
	"words" integer NOT NULL,
	"band" real,
	"result" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "library_essays_student_idx" ON "library_essays" USING btree ("student_id","item_id");