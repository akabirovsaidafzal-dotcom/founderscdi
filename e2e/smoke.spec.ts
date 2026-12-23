import fs from "node:fs";
import { expect, test, type Browser, type Page } from "@playwright/test";

/*
 * Click-through smoke test for the three roles, against a local dev server (embedded PGlite DB).
 * For every main page it checks: the page answers, has a heading, logs no console errors or page
 * errors, makes no failed same-site requests, and does not scroll sideways on a phone.
 * It also checks role protection, deep-link refresh and browser back/forward.
 *
 * Accounts (local only):
 *   student  E2E_STUDENT_ID / E2E_STUDENT_PASSWORD, else .data/local-test-student.json
 *            (made by `npx tsx .data/make-test-student.ts`)
 *   teacher  E2E_TEACHER_LOGIN / E2E_TEACHER_PASSWORD, else the seed defaults (madina01)
 *   admin    E2E_ADMIN_LOGIN / E2E_ADMIN_PASSWORD, else the seed defaults (superadmin)
 * Staff portals run on teacher.localhost / admin.localhost (Chromium resolves *.localhost).
 */

const base = new URL(process.env.E2E_BASE_URL ?? "http://localhost:3100");
const portal = (sub: string) => `${base.protocol}//${sub}.${base.host}`;
const STUDENT_ORIGIN = base.origin;
const TEACHER_ORIGIN = portal("teacher");
const ADMIN_ORIGIN = portal("admin");

function studentAccount() {
  if (process.env.E2E_STUDENT_ID) return { id: process.env.E2E_STUDENT_ID, pw: process.env.E2E_STUDENT_PASSWORD ?? "" };
  try {
    const j = JSON.parse(fs.readFileSync(".data/local-test-student.json", "utf8"));
    return { id: j.id as string, pw: j.password as string };
  } catch {
    return null;
  }
}
const STUDENT = studentAccount();
const TEACHER = { id: process.env.E2E_TEACHER_LOGIN ?? "madina01", pw: process.env.E2E_TEACHER_PASSWORD ?? "teacher123" };
const ADMIN = { id: process.env.E2E_ADMIN_LOGIN ?? "superadmin", pw: process.env.E2E_ADMIN_PASSWORD ?? "superadmin123" };

const PAGES = {
  student: ["/student", "/student/plan", "/student/world", "/student/tests", "/student/cambridge", "/student/mocks", "/student/history", "/student/progress", "/student/vocabulary", "/student/typing", "/student/library", "/student/news", "/student/rewards", "/student/vip", "/student/profile"],
  teacher: ["/teacher", "/teacher/students", "/teacher/assignments", "/teacher/assignments/new", "/teacher/writing", "/teacher/reports", "/teacher/account"],
  admin: ["/admin", "/admin/students", "/admin/teachers", "/admin/tests", "/admin/cambridge", "/admin/content", "/admin/convert", "/admin/news", "/admin/vocabulary", "/admin/sessions", "/admin/rewards", "/admin/settings", "/admin/audit", "/admin/account"],
};

// noise that is not the app's fault: GPU driver chatter from the 3D seat picker, dev-only HMR socket
const IGNORE = /GL Driver Message|GPU stall|webpack-hmr|Download the React DevTools|\[Fast Refresh\]/i;

async function signIn(browser: Browser, origin: string, id: string, pw: string, isMobile = false) {
  const ctx = await browser.newContext(isMobile ? { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } : {});
  const page = await ctx.newPage();
  await page.goto(origin + "/login");
  const idField = page.locator("input[name=identifier]").first();
  if (!(await idField.isVisible().catch(() => false))) await page.getByRole("button", { name: /ID/ }).first().click();
  await idField.fill(id);
  await page.locator("input[name=password]").first().fill(pw);
  await page.locator("input[name=password]").first().press("Enter");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });
  return { ctx, page };
}

function watch(page: Page) {
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && !IGNORE.test(m.text()) && problems.push(`console: ${m.text().slice(0, 200)}`));
  page.on("pageerror", (e) => problems.push(`pageerror: ${String(e).slice(0, 200)}`));
  page.on("response", (r) => {
    const u = new URL(r.url());
    if (r.status() >= 400 && u.hostname.endsWith(base.hostname) && !IGNORE.test(u.pathname)) problems.push(`HTTP ${r.status()} ${u.pathname}`);
  });
  return problems;
}

async function visitAll(page: Page, origin: string, paths: string[], problems: string[]) {
  for (const p of paths) {
    await test.step(p, async () => {
      const before = problems.length;
      const res = await page.goto(origin + p, { waitUntil: "networkidle" });
      expect(res?.status(), `${p} status`).toBeLessThan(400);
      expect(new URL(page.url()).pathname, `${p} must not bounce to sign-in`).not.toMatch(/^\/login/);
      await expect(page.locator("h1, h2").first()).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${p} scrolls sideways by ${overflow}px`).toBeLessThanOrEqual(1);
      expect(problems.slice(before), `${p} errors`).toEqual([]);
    });
  }
}

test.describe.configure({ mode: "serial" });
// one browser size is enough for the role checks; the page sweep runs per project (desktop + phones)

test("anonymous visitors are sent to sign-in", async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  for (const p of ["/student", "/student/plan", "/exam/anything"]) {
    await page.goto(STUDENT_ORIGIN + p);
    await expect(page).toHaveURL(/\/login/);
  }
  for (const o of [TEACHER_ORIGIN + "/teacher", ADMIN_ORIGIN + "/admin", ADMIN_ORIGIN + "/admin/students"]) {
    await page.goto(o);
    await expect(page).toHaveURL(/\/login/);
  }
  await ctx.close();
});

test("student: every main page works, and staff areas are closed", async ({ browser, isMobile }) => {
  test.skip(!STUDENT, "no local test student (.data/local-test-student.json)");
  const { ctx, page } = await signIn(browser, STUDENT_ORIGIN, STUDENT!.id, STUDENT!.pw, isMobile);
  const problems = watch(page);
  await visitAll(page, STUDENT_ORIGIN, PAGES.student, problems);

  for (const p of ["/teacher", "/teacher/students", "/admin", "/admin/students"]) {
    await page.goto(STUDENT_ORIGIN + p);
    await expect(page, `student must not open ${p}`).toHaveURL(/\/student$/);
  }
  await page.goto(TEACHER_ORIGIN + "/teacher");
  await expect(page).toHaveURL(/\/login/);

  // deep link survives a refresh
  await page.goto(STUDENT_ORIGIN + "/student/vocabulary/education");
  await page.reload();
  await expect(page).toHaveURL(/\/student\/vocabulary\/education$/);
  await expect(page.locator("h1").first()).toBeVisible();

  // back / forward
  await page.goto(STUDENT_ORIGIN + "/student/tests");
  await page.goto(STUDENT_ORIGIN + "/student/history");
  await page.goBack();
  await expect(page).toHaveURL(/\/student\/tests$/);
  await page.goForward();
  await expect(page).toHaveURL(/\/student\/history$/);
  await ctx.close();
});

test("teacher: every main page works, and admin pages are closed", async ({ browser, isMobile }) => {
  const { ctx, page } = await signIn(browser, TEACHER_ORIGIN, TEACHER.id, TEACHER.pw, isMobile);
  const problems = watch(page);
  await visitAll(page, TEACHER_ORIGIN, PAGES.teacher, problems);
  for (const p of ["/admin", "/admin/students"]) {
    await page.goto(TEACHER_ORIGIN + p);
    await expect(page, `teacher must not open ${p}`).toHaveURL(/\/teacher$/);
  }
  await page.goto(ADMIN_ORIGIN + "/admin");
  await expect(page).toHaveURL(/\/login/);
  await ctx.close();
});

test("admin: every main page works", async ({ browser, isMobile }) => {
  const { ctx, page } = await signIn(browser, ADMIN_ORIGIN, ADMIN.id, ADMIN.pw, isMobile);
  const problems = watch(page);
  await visitAll(page, ADMIN_ORIGIN, PAGES.admin, problems);
  await ctx.close();
});

test("theme toggle switches the student site between day and night", async ({ browser }) => {
  test.skip(!STUDENT, "no local test student");
  const { ctx, page } = await signIn(browser, STUDENT_ORIGIN, STUDENT!.id, STUDENT!.pw);
  await page.goto(STUDENT_ORIGIN + "/student");
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme ?? "light");
  const toggle = page.getByRole("button", { name: /Switch to (night|day) mode/ });
  const before = await theme();
  await toggle.click();
  await expect.poll(theme).not.toBe(before);
  await toggle.click();
  await expect.poll(theme).toBe(before);
  await ctx.close();
});
