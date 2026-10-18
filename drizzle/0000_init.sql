CREATE SEQUENCE "public"."student_no_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 10001 CACHE 1;--> statement-breakpoint
CREATE TABLE "activity_days" (
	"user_id" text NOT NULL,
	"day" text NOT NULL,
	"minutes" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "activity_days_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
CREATE TABLE "assignment_students" (
	"assignment_id" text NOT NULL,
	"student_id" text NOT NULL,
	"status" text DEFAULT 'assigned' NOT NULL,
	"started_at" timestamp with time zone,
	"submitted_at" timestamp with time zone,
	"reviewed_at" timestamp with time zone,
	CONSTRAINT "assignment_students_assignment_id_student_id_pk" PRIMARY KEY("assignment_id","student_id")
);
--> statement-breakpoint
CREATE TABLE "assignments" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"items" jsonb NOT NULL,
	"scheduled_at" timestamp with time zone,
	"opens_at" timestamp with time zone,
	"due_at" timestamp with time zone,
	"duration_override_min" integer,
	"target_type" text NOT NULL,
	"target_value" text,
	"created_by" text NOT NULL,
	"note" text,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attempts" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL,
	"test_id" text NOT NULL,
	"version_id" text NOT NULL,
	"skill" text NOT NULL,
	"scope" jsonb NOT NULL,
	"scope_key" text NOT NULL,
	"mode" text NOT NULL,
	"assignment_id" text,
	"status" text DEFAULT 'in_progress' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deadline_at" timestamp with time zone NOT NULL,
	"submitted_at" timestamp with time zone,
	"answers" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"annotations" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"flags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"raw_score" integer,
	"max_score" integer,
	"band" real,
	"result" jsonb,
	"time_spent_sec" integer,
	"violations" integer DEFAULT 0 NOT NULL,
	"attempt_no" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"actor_id" text,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deliveries" (
	"id" text PRIMARY KEY NOT NULL,
	"channel" text NOT NULL,
	"target" text NOT NULL,
	"payload" jsonb NOT NULL,
	"ref_type" text,
	"ref_id" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "library_items" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"body" text,
	"url" text,
	"thumbnail_url" text,
	"skills" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"level" text,
	"band" real,
	"minutes" integer,
	"status" text DEFAULT 'draft' NOT NULL,
	"publish_at" timestamp with time zone,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "library_progress" (
	"student_id" text NOT NULL,
	"item_id" text NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "library_progress_student_id_item_id_pk" PRIMARY KEY("student_id","item_id")
);
--> statement-breakpoint
CREATE TABLE "mock_registrations" (
	"id" text PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL,
	"student_id" text NOT NULL,
	"full_name" text NOT NULL,
	"phone" text,
	"status" text NOT NULL,
	"seat_no" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mock_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"date" text NOT NULL,
	"start_time" text DEFAULT '09:00' NOT NULL,
	"location" text NOT NULL,
	"capacity" integer DEFAULT 10 NOT NULL,
	"seats_taken" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mock_sessions_date_unique" UNIQUE("date")
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"body" text,
	"link" text,
	"dedupe_key" text,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plan_tasks" (
	"id" text PRIMARY KEY NOT NULL,
	"plan_id" text NOT NULL,
	"student_id" text NOT NULL,
	"due_date" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"title" text NOT NULL,
	"skill" text,
	"ref" jsonb NOT NULL,
	"reason" text NOT NULL,
	"minutes" integer DEFAULT 20 NOT NULL,
	"points" integer DEFAULT 10 NOT NULL,
	"status" text DEFAULT 'todo' NOT NULL,
	"source" text DEFAULT 'engine' NOT NULL,
	"completed_at" timestamp with time zone,
	"completed_ref" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plans" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL,
	"version" integer NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"questionnaire" jsonb NOT NULL,
	"baseline" jsonb NOT NULL,
	"target_band" real NOT NULL,
	"start_date" text NOT NULL,
	"end_date" text NOT NULL,
	"daily_minutes" integer NOT NULL,
	"rationale" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"approved_by" text,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "point_transactions" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL,
	"amount" integer NOT NULL,
	"reason" text NOT NULL,
	"ref_id" text NOT NULL,
	"note" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "redemptions" (
	"id" text PRIMARY KEY NOT NULL,
	"reward_id" text NOT NULL,
	"student_id" text NOT NULL,
	"cost" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rewards" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"cost" integer NOT NULL,
	"stock" integer,
	"per_student_limit" integer,
	"requires_approval" boolean DEFAULT true NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "teacher_changes" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL,
	"from_teacher_id" text,
	"to_teacher_id" text NOT NULL,
	"requested_by" text NOT NULL,
	"status" text NOT NULL,
	"effective_date" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_by" text,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "test_versions" (
	"id" text PRIMARY KEY NOT NULL,
	"test_id" text NOT NULL,
	"version" integer NOT NULL,
	"content" jsonb NOT NULL,
	"duration_min" integer NOT NULL,
	"question_count" integer NOT NULL,
	"question_types" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"notes" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tests" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"skill" text NOT NULL,
	"kind" text DEFAULT 'test' NOT NULL,
	"number" integer NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"visibility" text DEFAULT 'practice' NOT NULL,
	"current_version_id" text,
	"draft" jsonb,
	"tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"difficulty" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tests_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "typing_results" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL,
	"text_id" text NOT NULL,
	"wpm" real NOT NULL,
	"accuracy" real NOT NULL,
	"duration_sec" integer NOT NULL,
	"chars_typed" integer NOT NULL,
	"completed" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "typing_texts" (
	"id" text PRIMARY KEY NOT NULL,
	"band" real NOT NULL,
	"title" text NOT NULL,
	"prompt" text NOT NULL,
	"body" text NOT NULL,
	"task_type" text DEFAULT 'Task 2' NOT NULL,
	"status" text DEFAULT 'published' NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"public_id" text NOT NULL,
	"role" text NOT NULL,
	"full_name" text NOT NULL,
	"full_name_key" text NOT NULL,
	"username" text,
	"email" text,
	"phone" text,
	"password_hash" text,
	"is_founders" boolean DEFAULT false NOT NULL,
	"teacher_id" text,
	"group_name" text,
	"level" text,
	"status" text DEFAULT 'active' NOT NULL,
	"onboarded" boolean DEFAULT false NOT NULL,
	"target_band" real,
	"exam_date" text,
	"bio" text,
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"last_active_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_public_id_unique" UNIQUE("public_id"),
	CONSTRAINT "users_username_unique" UNIQUE("username"),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "vocab_progress" (
	"student_id" text NOT NULL,
	"word_id" text NOT NULL,
	"box" integer DEFAULT 0 NOT NULL,
	"correct" integer DEFAULT 0 NOT NULL,
	"wrong" integer DEFAULT 0 NOT NULL,
	"context_correct" integer DEFAULT 0 NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"next_due_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vocab_progress_student_id_word_id_pk" PRIMARY KEY("student_id","word_id")
);
--> statement-breakpoint
CREATE TABLE "vocab_sentences" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL,
	"word_id" text NOT NULL,
	"sentence" text NOT NULL,
	"band" real NOT NULL,
	"feedback" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"source" text DEFAULT 'heuristic' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vocab_units" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"topic" text NOT NULL,
	"description" text NOT NULL,
	"icon" text DEFAULT 'BookOpen' NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'published' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vocab_units_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "vocab_words" (
	"id" text PRIMARY KEY NOT NULL,
	"unit_id" text NOT NULL,
	"word" text NOT NULL,
	"pos" text NOT NULL,
	"definition" text NOT NULL,
	"uz" text NOT NULL,
	"ru" text NOT NULL,
	"example" text NOT NULL,
	"context" text NOT NULL,
	"collocations" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"forms" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"level" text DEFAULT 'B2' NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "writing_assessments" (
	"id" text PRIMARY KEY NOT NULL,
	"attempt_id" text NOT NULL,
	"student_id" text NOT NULL,
	"task_number" integer NOT NULL,
	"source" text NOT NULL,
	"criteria" jsonb NOT NULL,
	"band" real NOT NULL,
	"feedback" text,
	"comments" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"targets" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"assessor_id" text,
	"returned_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "as_student_idx" ON "assignment_students" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "attempts_student_idx" ON "attempts" USING btree ("student_id","created_at");--> statement-breakpoint
CREATE INDEX "attempts_test_idx" ON "attempts" USING btree ("test_id");--> statement-breakpoint
CREATE INDEX "attempts_assignment_idx" ON "attempts" USING btree ("assignment_id");--> statement-breakpoint
CREATE INDEX "attempts_status_idx" ON "attempts" USING btree ("status");--> statement-breakpoint
CREATE INDEX "audit_created_idx" ON "audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "deliveries_status_idx" ON "deliveries" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "mock_reg_active_unique" ON "mock_registrations" USING btree ("session_id","student_id") WHERE status in ('registered','waitlist','attended','no_show');--> statement-breakpoint
CREATE INDEX "notif_user_idx" ON "notifications" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "notif_dedupe" ON "notifications" USING btree ("user_id","dedupe_key");--> statement-breakpoint
CREATE INDEX "plan_tasks_student_idx" ON "plan_tasks" USING btree ("student_id","due_date");--> statement-breakpoint
CREATE INDEX "plan_tasks_plan_idx" ON "plan_tasks" USING btree ("plan_id");--> statement-breakpoint
CREATE INDEX "plans_student_idx" ON "plans" USING btree ("student_id");--> statement-breakpoint
CREATE UNIQUE INDEX "points_dedupe" ON "point_transactions" USING btree ("student_id","reason","ref_id");--> statement-breakpoint
CREATE INDEX "points_student_idx" ON "point_transactions" USING btree ("student_id");--> statement-breakpoint
CREATE UNIQUE INDEX "test_versions_unique" ON "test_versions" USING btree ("test_id","version");--> statement-breakpoint
CREATE INDEX "tests_skill_idx" ON "tests" USING btree ("skill","status");--> statement-breakpoint
CREATE INDEX "typing_student_idx" ON "typing_results" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "users_role_idx" ON "users" USING btree ("role");--> statement-breakpoint
CREATE INDEX "users_teacher_idx" ON "users" USING btree ("teacher_id");--> statement-breakpoint
CREATE INDEX "users_name_key_idx" ON "users" USING btree ("full_name_key");--> statement-breakpoint
CREATE INDEX "vocab_sent_student_idx" ON "vocab_sentences" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "vocab_words_unit_idx" ON "vocab_words" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX "wa_attempt_idx" ON "writing_assessments" USING btree ("attempt_id");