import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  real,
  primaryKey,
  index,
  uniqueIndex,
  pgSequence,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/*
 * Founders CDI — central schema.
 * Rules baked in here:
 *  - stable text IDs everywhere (see lib/ids.ts)
 *  - tests are versioned; attempts point at the exact version they were taken on
 *  - nothing historical is deleted: attempts, plans, point transactions, teacher changes
 */

export const studentNoSeq = pgSequence("student_no_seq", { startWith: 10001 });

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const created = () => ts("created_at").notNull().defaultNow();

export type Role = "student" | "teacher" | "admin" | "content_manager";

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    publicId: text("public_id").notNull().unique(), // FC10001 / T-ABCD / ADM-1
    role: text("role").$type<Role>().notNull(),
    fullName: text("full_name").notNull(),
    fullNameKey: text("full_name_key").notNull(), // lower-cased, collapsed — for name login
    username: text("username").unique(),
    email: text("email").unique(),
    phone: text("phone"),
    passwordHash: text("password_hash"),
    isFounders: boolean("is_founders").notNull().default(false),
    tier: text("tier").$type<"standard" | "vip">().notNull().default("standard"), // tariff; only the super admin changes it
    teacherId: text("teacher_id"),
    groupName: text("group_name"),
    level: text("level"),
    status: text("status").$type<"active" | "suspended">().notNull().default("active"),
    onboarded: boolean("onboarded").notNull().default(false),
    targetBand: real("target_band"),
    examDate: text("exam_date"), // ISO date
    bio: text("bio"),
    meta: jsonb("meta").$type<Record<string, unknown>>().notNull().default({}),
    telegram: text("telegram"), // @username the student typed
    telegramChatId: text("telegram_chat_id"), // set when they press Start in the bot
    telegramToken: text("telegram_token").unique(), // deep-link token for the bot's /start
    privacyAcceptedAt: ts("privacy_accepted_at"),
    lastActiveAt: ts("last_active_at"),
    createdAt: created(),
  },
  (t) => [
    index("users_role_idx").on(t.role),
    index("users_teacher_idx").on(t.teacherId),
    index("users_name_key_idx").on(t.fullNameKey),
  ],
);

export const teacherChanges = pgTable("teacher_changes", {
  id: text("id").primaryKey(),
  studentId: text("student_id").notNull(),
  fromTeacherId: text("from_teacher_id"),
  toTeacherId: text("to_teacher_id").notNull(),
  requestedBy: text("requested_by").notNull(),
  status: text("status").$type<"approved" | "pending" | "rejected">().notNull(),
  effectiveDate: ts("effective_date").notNull().defaultNow(),
  decidedBy: text("decided_by"),
  note: text("note"),
  createdAt: created(),
});

export type Skill = "listening" | "reading" | "writing" | "speaking";
export type TestStatus = "draft" | "published" | "archived";

export const tests = pgTable(
  "tests",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    skill: text("skill").$type<Skill>().notNull(),
    // test = Cambridge-style practice test; drill = short remedial exercise for one question type
    kind: text("kind").$type<"test" | "drill" | "cambridge">().notNull().default("test"),
    number: integer("number").notNull(),
    title: text("title").notNull(),
    status: text("status").$type<TestStatus>().notNull().default("draft"),
    // practice = always visible in the bank; mock_only = only via an assigned exam mock
    visibility: text("visibility").$type<"practice" | "mock_only">().notNull().default("practice"),
    currentVersionId: text("current_version_id"),
    draft: jsonb("draft"), // autosaved builder state (TestContent) not yet published
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    difficulty: text("difficulty"),
    createdBy: text("created_by"),
    createdAt: created(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("tests_skill_idx").on(t.skill, t.status)],
);

export const testVersions = pgTable(
  "test_versions",
  {
    id: text("id").primaryKey(),
    testId: text("test_id").notNull(),
    version: integer("version").notNull(),
    content: jsonb("content").notNull(), // TestContent
    durationMin: integer("duration_min").notNull(),
    questionCount: integer("question_count").notNull(),
    questionTypes: jsonb("question_types").$type<string[]>().notNull().default([]),
    notes: text("notes"),
    createdBy: text("created_by"),
    createdAt: created(),
  },
  (t) => [uniqueIndex("test_versions_unique").on(t.testId, t.version)],
);

export type AttemptStatus = "in_progress" | "submitted" | "auto_submitted" | "forfeited";
export type AttemptMode = "exam" | "practice" | "mock" | "drill";

export const attempts = pgTable(
  "attempts",
  {
    id: text("id").primaryKey(),
    studentId: text("student_id").notNull(),
    testId: text("test_id").notNull(),
    versionId: text("version_id").notNull(),
    skill: text("skill").$type<Skill>().notNull(),
    scope: jsonb("scope").$type<AttemptScope>().notNull(),
    scopeKey: text("scope_key").notNull(), // "full" | "part:1" | "task:2" | "qs:..."
    mode: text("mode").$type<AttemptMode>().notNull(),
    assignmentId: text("assignment_id"),
    status: text("status").$type<AttemptStatus>().notNull().default("in_progress"),
    startedAt: ts("started_at").notNull().defaultNow(),
    deadlineAt: ts("deadline_at").notNull(),
    submittedAt: ts("submitted_at"),
    answers: jsonb("answers").$type<Record<string, unknown>>().notNull().default({}),
    annotations: jsonb("annotations").$type<unknown[]>().notNull().default([]),
    flags: jsonb("flags").$type<string[]>().notNull().default([]),
    rawScore: integer("raw_score"),
    maxScore: integer("max_score"),
    band: real("band"),
    result: jsonb("result"), // per-question breakdown (AttemptResult)
    timeSpentSec: integer("time_spent_sec"),
    violations: integer("violations").notNull().default(0),
    attemptNo: integer("attempt_no").notNull().default(1),
    createdAt: created(),
  },
  (t) => [
    index("attempts_student_idx").on(t.studentId, t.createdAt),
    index("attempts_test_idx").on(t.testId),
    index("attempts_assignment_idx").on(t.assignmentId),
    index("attempts_status_idx").on(t.status),
  ],
);

export type AttemptScope =
  | { kind: "full" }
  | { kind: "part"; part: number }
  | { kind: "task"; task: number }
  | { kind: "questions"; questionIds: string[]; label?: string };

export const writingAssessments = pgTable(
  "writing_assessments",
  {
    id: text("id").primaryKey(),
    attemptId: text("attempt_id").notNull(),
    studentId: text("student_id").notNull(),
    taskNumber: integer("task_number").notNull(),
    // ai = machine estimate, teacher = teacher-approved, official = real IELTS result
    source: text("source").$type<"ai" | "teacher" | "official">().notNull(),
    criteria: jsonb("criteria").$type<{ ta: number; cc: number; lr: number; gra: number }>().notNull(),
    band: real("band").notNull(),
    feedback: text("feedback"),
    comments: jsonb("comments").$type<{ quote: string; comment: string; suggestion?: string; criterion?: "ta" | "cc" | "lr" | "gra" }[]>().notNull().default([]),
    targets: jsonb("targets").$type<string[]>().notNull().default([]),
    assessorId: text("assessor_id"),
    returnedAt: ts("returned_at"),
    createdAt: created(),
  },
  (t) => [index("wa_attempt_idx").on(t.attemptId)],
);

export const assignments = pgTable("assignments", {
  id: text("id").primaryKey(),
  kind: text("kind").$type<"practice" | "exam_mock">().notNull(),
  title: text("title").notNull(),
  // ordered sections; an exam mock is usually [listening, reading, writing] full tests
  items: jsonb("items").$type<{ testId: string; scope: AttemptScope }[]>().notNull(),
  scheduledAt: ts("scheduled_at"), // the mock day shown on the calendar
  opensAt: ts("opens_at"),
  dueAt: ts("due_at"),
  durationOverrideMin: integer("duration_override_min"),
  targetType: text("target_type").$type<"students" | "group" | "teacher">().notNull(),
  targetValue: text("target_value"),
  createdBy: text("created_by").notNull(),
  note: text("note"),
  archived: boolean("archived").notNull().default(false),
  createdAt: created(),
});

export const assignmentStudents = pgTable(
  "assignment_students",
  {
    assignmentId: text("assignment_id").notNull(),
    studentId: text("student_id").notNull(),
    status: text("status").$type<"assigned" | "started" | "submitted" | "reviewed">().notNull().default("assigned"),
    startedAt: ts("started_at"),
    submittedAt: ts("submitted_at"),
    reviewedAt: ts("reviewed_at"),
  },
  (t) => [primaryKey({ columns: [t.assignmentId, t.studentId] }), index("as_student_idx").on(t.studentId)],
);

export const plans = pgTable(
  "plans",
  {
    id: text("id").primaryKey(),
    studentId: text("student_id").notNull(),
    version: integer("version").notNull(),
    status: text("status").$type<"active" | "archived">().notNull().default("active"),
    questionnaire: jsonb("questionnaire").$type<Record<string, unknown>>().notNull(),
    baseline: jsonb("baseline").$type<Record<string, number | null>>().notNull(),
    targetBand: real("target_band").notNull(),
    startDate: text("start_date").notNull(),
    endDate: text("end_date").notNull(),
    dailyMinutes: integer("daily_minutes").notNull(),
    rationale: jsonb("rationale").$type<string[]>().notNull().default([]),
    approvedBy: text("approved_by"),
    createdBy: text("created_by").notNull(),
    createdAt: created(),
  },
  (t) => [index("plans_student_idx").on(t.studentId)],
);

export type PlanTaskRef =
  | { kind: "test"; skill: Skill; scope: "full" | "part" | "task"; part?: number; testId?: string }
  | { kind: "drill"; questionType: string }
  | { kind: "vocab"; unitSlug?: string; mode?: "flashcards" | "context" | "definitions" }
  | { kind: "typing"; band?: number }
  | { kind: "review" }
  | { kind: "library"; itemKind?: string };

export const planTasks = pgTable(
  "plan_tasks",
  {
    id: text("id").primaryKey(),
    planId: text("plan_id").notNull(),
    studentId: text("student_id").notNull(),
    dueDate: text("due_date").notNull(), // ISO date
    sort: integer("sort").notNull().default(0),
    title: text("title").notNull(),
    skill: text("skill"),
    ref: jsonb("ref").$type<PlanTaskRef>().notNull(),
    reason: text("reason").notNull(),
    minutes: integer("minutes").notNull().default(20),
    points: integer("points").notNull().default(10),
    status: text("status").$type<"todo" | "done" | "skipped">().notNull().default("todo"),
    source: text("source").$type<"engine" | "teacher">().notNull().default("engine"),
    completedAt: ts("completed_at"),
    completedRef: text("completed_ref"),
    createdAt: created(),
  },
  (t) => [index("plan_tasks_student_idx").on(t.studentId, t.dueDate), index("plan_tasks_plan_idx").on(t.planId)],
);

export const pointTransactions = pgTable(
  "point_transactions",
  {
    id: text("id").primaryKey(),
    studentId: text("student_id").notNull(),
    amount: integer("amount").notNull(),
    reason: text("reason").notNull(), // plan_task | first_completion | improvement | mock | vocab_unit | typing | redemption | refund | adjustment
    refId: text("ref_id").notNull(), // dedupe key
    note: text("note"),
    createdBy: text("created_by"),
    createdAt: created(),
  },
  (t) => [uniqueIndex("points_dedupe").on(t.studentId, t.reason, t.refId), index("points_student_idx").on(t.studentId)],
);

export const rewards = pgTable("rewards", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  cost: integer("cost").notNull(),
  stock: integer("stock"), // null = unlimited
  perStudentLimit: integer("per_student_limit"),
  requiresApproval: boolean("requires_approval").notNull().default(true),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
  createdAt: created(),
});

export const redemptions = pgTable("redemptions", {
  id: text("id").primaryKey(),
  rewardId: text("reward_id").notNull(),
  studentId: text("student_id").notNull(),
  cost: integer("cost").notNull(),
  status: text("status").$type<"pending" | "approved" | "rejected" | "fulfilled">().notNull().default("pending"),
  decidedBy: text("decided_by"),
  decidedAt: ts("decided_at"),
  note: text("note"),
  createdAt: created(),
});

export const mockSessions = pgTable("mock_sessions", {
  id: text("id").primaryKey(),
  date: text("date").notNull().unique(), // ISO date (Sunday)
  startTime: text("start_time").notNull().default("10:00"),
  endTime: text("end_time").notNull().default("13:00"),
  location: text("location").notNull(),
  capacity: integer("capacity").notNull().default(10),
  seatsTaken: integer("seats_taken").notNull().default(0),
  status: text("status").$type<"open" | "closed" | "cancelled">().notNull().default("open"),
  note: text("note"),
  createdAt: created(),
});

export const mockRegistrations = pgTable(
  "mock_registrations",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id").notNull(),
    studentId: text("student_id").notNull(),
    fullName: text("full_name").notNull(),
    phone: text("phone"),
    status: text("status").$type<"registered" | "waitlist" | "cancelled" | "attended" | "no_show">().notNull(),
    seatNo: integer("seat_no"),
    telegram: text("telegram"),
    reminders: jsonb("reminders").$type<string[]>().notNull().default([]), // reminder keys already handled
    createdAt: created(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("mock_reg_active_unique")
      .on(t.sessionId, t.studentId)
      .where(sql`status in ('registered','waitlist','attended','no_show')`),
    // one student per seat: a second booking of the same seat fails at the database
    uniqueIndex("mock_reg_seat_unique")
      .on(t.sessionId, t.seatNo)
      .where(sql`status in ('registered','attended','no_show') and seat_no is not null`),
  ],
);

// Outbound deliveries (Telegram etc). A failure here never touches the registration itself.
export const deliveries = pgTable(
  "deliveries",
  {
    id: text("id").primaryKey(),
    channel: text("channel").$type<"telegram" | "email">().notNull(),
    target: text("target").notNull(),
    payload: jsonb("payload").$type<{ text: string }>().notNull(),
    refType: text("ref_type"),
    refId: text("ref_id"),
    status: text("status").$type<"pending" | "sent" | "failed">().notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    sentAt: ts("sent_at"),
    createdAt: created(),
  },
  (t) => [index("deliveries_status_idx").on(t.status)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    body: text("body"),
    link: text("link"),
    dedupeKey: text("dedupe_key"),
    readAt: ts("read_at"),
    createdAt: created(),
  },
  (t) => [index("notif_user_idx").on(t.userId, t.createdAt), uniqueIndex("notif_dedupe").on(t.userId, t.dedupeKey)],
);

export const vocabUnits = pgTable("vocab_units", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  topic: text("topic").notNull(),
  description: text("description").notNull(),
  icon: text("icon").notNull().default("BookOpen"),
  sort: integer("sort").notNull().default(0),
  status: text("status").$type<"draft" | "published">().notNull().default("published"),
  createdAt: created(),
});

export const vocabWords = pgTable(
  "vocab_words",
  {
    id: text("id").primaryKey(),
    unitId: text("unit_id").notNull(),
    word: text("word").notNull(),
    ipa: text("ipa").notNull().default(""), // pronunciation, e.g. /ˈsʌs.tən.ə.bəl/
    pos: text("pos").notNull(),
    definition: text("definition").notNull(),
    uz: text("uz").notNull(),
    ru: text("ru").notNull(),
    example: text("example").notNull(),
    context: text("context").notNull(), // mini reading text that uses the word
    collocations: jsonb("collocations").$type<string[]>().notNull().default([]),
    forms: jsonb("forms").$type<string[]>().notNull().default([]),
    level: text("level").notNull().default("B2"),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [index("vocab_words_unit_idx").on(t.unitId)],
);

export const vocabProgress = pgTable(
  "vocab_progress",
  {
    studentId: text("student_id").notNull(),
    wordId: text("word_id").notNull(),
    box: integer("box").notNull().default(0), // Leitner box 0..5
    correct: integer("correct").notNull().default(0),
    wrong: integer("wrong").notNull().default(0),
    contextCorrect: integer("context_correct").notNull().default(0),
    lastSeenAt: ts("last_seen_at").notNull().defaultNow(),
    nextDueAt: ts("next_due_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.studentId, t.wordId] })],
);

export const vocabSentences = pgTable(
  "vocab_sentences",
  {
    id: text("id").primaryKey(),
    studentId: text("student_id").notNull(),
    wordId: text("word_id").notNull(),
    sentence: text("sentence").notNull(),
    band: real("band").notNull(),
    feedback: jsonb("feedback").$type<string[]>().notNull().default([]),
    source: text("source").$type<"heuristic" | "ai">().notNull().default("heuristic"),
    createdAt: created(),
  },
  (t) => [index("vocab_sent_student_idx").on(t.studentId)],
);

export const typingTexts = pgTable("typing_texts", {
  id: text("id").primaryKey(),
  band: real("band").notNull(),
  title: text("title").notNull(),
  prompt: text("prompt").notNull(),
  body: text("body").notNull(),
  taskType: text("task_type").notNull().default("Task 2"),
  status: text("status").$type<"draft" | "published">().notNull().default("published"),
  sort: integer("sort").notNull().default(0),
  createdAt: created(),
});

export const typingResults = pgTable(
  "typing_results",
  {
    id: text("id").primaryKey(),
    studentId: text("student_id").notNull(),
    textId: text("text_id").notNull(),
    wpm: real("wpm").notNull(),
    accuracy: real("accuracy").notNull(),
    durationSec: integer("duration_sec").notNull(),
    charsTyped: integer("chars_typed").notNull(),
    completed: boolean("completed").notNull().default(true),
    createdAt: created(),
  },
  (t) => [index("typing_student_idx").on(t.studentId)],
);

/** Study material attached to a library item (all optional). */
export type LibraryExtras = {
  source?: { name: string; url: string };
  keyPoints?: string[];
  timeline?: { t: string; label: string }[];
  vocab?: { word: string; meaning: string; example?: string }[];
  quiz?: { q: string; options: string[]; answer: number; why?: string }[];
  writingTask?: string;
  downloadUrl?: string;
  downloadLabel?: string;
  /** Tiny blurred preview of the cover (data URL), shown while the real picture loads. */
  coverBlur?: string;
};

export const libraryItems = pgTable("library_items", {
  id: text("id").primaryKey(),
  kind: text("kind").$type<"article" | "video" | "podcast" | "essay">().notNull(),
  title: text("title").notNull(),
  summary: text("summary").notNull().default(""),
  body: text("body"),
  url: text("url"),
  thumbnailUrl: text("thumbnail_url"),
  skills: jsonb("skills").$type<string[]>().notNull().default([]),
  level: text("level"),
  band: real("band"),
  minutes: integer("minutes"),
  extras: jsonb("extras").$type<LibraryExtras>().notNull().default({}),
  status: text("status").$type<"draft" | "published" | "scheduled">().notNull().default("draft"),
  publishAt: ts("publish_at"),
  createdBy: text("created_by"),
  createdAt: created(),
});

/** Task 2 essays written from a library item, with their AI check. */
export const libraryEssays = pgTable(
  "library_essays",
  {
    id: text("id").primaryKey(),
    studentId: text("student_id").notNull(),
    itemId: text("item_id").notNull(),
    prompt: text("prompt").notNull(),
    essay: text("essay").notNull(),
    words: integer("words").notNull(),
    band: real("band"),
    result: jsonb("result").$type<{ ta: number; cc: number; lr: number; gra: number; feedback: string; comments: { quote: string; comment: string; suggestion?: string; criterion?: "ta" | "cc" | "lr" | "gra" }[]; targets: string[] } | null>(),
    createdAt: created(),
  },
  (t) => [index("library_essays_student_idx").on(t.studentId, t.itemId)],
);

export const libraryProgress = pgTable(
  "library_progress",
  {
    studentId: text("student_id").notNull(),
    itemId: text("item_id").notNull(),
    completedAt: ts("completed_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.studentId, t.itemId] })],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    actorId: text("actor_id"),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: created(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt)],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const activityDays = pgTable(
  "activity_days",
  {
    userId: text("user_id").notNull(),
    day: text("day").notNull(), // ISO date
    minutes: integer("minutes").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

/** Small generated images (AI library covers) when no Blob storage is connected. Served by /api/media/[id]. */
export const mediaFiles = pgTable("media_files", {
  id: text("id").primaryKey(),
  contentType: text("content_type").notNull(),
  data: text("data").notNull(), // base64
  createdAt: created(),
});

/** Learning-centre news (own posts, and posts imported from foundersenglishschool.uz). */
export const news = pgTable("news", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  summary: text("summary").notNull().default(""),
  body: text("body").notNull().default(""),
  coverUrl: text("cover_url"),
  coverBlur: text("cover_blur"),
  status: text("status").$type<"draft" | "published">().notNull().default("published"),
  publishedAt: ts("published_at").notNull().defaultNow(),
  /** id on foundersenglishschool.uz when imported, so it is imported once */
  sourceId: text("source_id").unique(),
  /** fingerprint of the content as last synced from the school site; if the post no longer matches it, it was edited here and the sync leaves it alone */
  sourceHash: text("source_hash"),
  createdBy: text("created_by"),
  createdAt: created(),
});
