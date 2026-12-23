import fs from "node:fs";
import { expect, test } from "@playwright/test";

/*
 * Submitting an exam while the connection is down must not lose answers: the student stays on the exam,
 * is told nothing was submitted yet, and the answers go through once the connection is back.
 * Local dev server and local test student only (see smoke.spec.ts).
 */
function account() {
  if (process.env.E2E_STUDENT_ID) return { id: process.env.E2E_STUDENT_ID, password: process.env.E2E_STUDENT_PASSWORD ?? "" };
  try {
    return JSON.parse(fs.readFileSync(".data/local-test-student.json", "utf8")) as { id: string; password: string };
  } catch {
    return null;
  }
}

test("submitting offline keeps the answers and sends them when the connection returns", async ({ page }) => {
  const acc = account();
  test.skip(!acc, "no local test student (.data/local-test-student.json)");
  await page.goto("/login");
  const id = page.locator("input[name=identifier]").first();
  if (!(await id.isVisible().catch(() => false))) await page.getByRole("button", { name: /ID/ }).first().click();
  await id.fill(acc!.id);
  await page.locator("input[name=password]").first().fill(acc!.password);
  await page.locator("input[name=password]").first().press("Enter");
  await page.waitForURL(/\/student/, { timeout: 45_000 });

  await page.goto("/student/tests", { waitUntil: "networkidle" });
  const testId = /tst_[a-z0-9]+/.exec(await page.content())?.[0] ?? /\/student\/tests\/([\w-]+)/.exec(await page.content())?.[1];
  expect(testId, "a test to start").toBeTruthy();
  const started = await page.request.post("/api/attempts", { data: { testId, scope: { kind: "full" } } });
  expect(started.ok()).toBe(true);
  const attempt = (await started.json()).id as string;

  await page.goto(`/exam/${attempt}`);
  const gate = page.getByRole("button", { name: "Enter full screen" });
  await gate.click({ timeout: 8000 }).catch(() => {}); // phones have no full screen
  await expect(page.getByText("Saved", { exact: true })).toBeAttached();

  await page.route("**/api/attempts/**", (r) => r.abort("internetdisconnected"));
  const box = page.locator(".exam-root textarea, .exam-root input:not([type=range]):not([type=radio]):not([type=checkbox])").first();
  await box.fill("typed-offline");
  await page.locator("footer").getByRole("button", { name: "Submit" }).click();
  await page.getByRole("button", { name: "Submit now" }).click();

  await expect(page.getByText("Your answers are not submitted yet")).toBeVisible({ timeout: 20_000 });
  expect(page.url()).toContain(`/exam/${attempt}`);
  await page.screenshot({ path: test.info().outputPath("not-submitted.png") });

  const sent = page.waitForRequest((r) => r.url().endsWith(`/api/attempts/${attempt}/submit`) && !!r.postData()?.includes("typed-offline"));
  await page.unroute("**/api/attempts/**");
  await sent; // by itself, without pressing anything
  await page.waitForURL(new RegExp(`/student/history/${attempt}`), { timeout: 30_000 });
  await expect(page.getByText("This test is still running.")).toHaveCount(0);
  await expect(page.getByText("typed-offline").first()).toBeAttached();
});
