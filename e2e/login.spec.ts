import { expect, test, type Browser, type Page } from "@playwright/test";

/*
 * Sign-in / register page. Accounts are created through the real register form with unique
 * random names, so the tests need no seed data and can be re-run.
 * Each run uses its own fake client IP: the per-network registration limit (10/hour) is keyed on it.
 * (Production nginx overwrites X-Forwarded-For, so this only works against a local dev server.)
 */

const IP = `10.${rnd(250)}.${rnd(250)}.${rnd(250)}`;
const HEADERS = { "x-forwarded-for": IP };
test.use({ extraHTTPHeaders: HEADERS });

function rnd(n: number) {
  return Math.floor(Math.random() * n) + 1;
}
function letters(n: number) {
  return Array.from({ length: n }, () => "abcdefghijklmnopqrstuvwxyz"[rnd(26) - 1]).join("");
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const digits = (n: number) => Array.from({ length: n }, () => String(rnd(10) - 1)).join("");

type Account = { name: string; password: string; publicId: string };

const nameField = (p: Page) => p.getByLabel("Full name");
const pwField = (p: Page) => p.getByLabel("Password", { exact: true });
const submit = (p: Page) => p.locator("button[type=submit]");
const tabButton = (p: Page, label: "Sign in" | "New student") => p.locator("button[aria-pressed]", { hasText: label }).first();

async function registerStudent(browser: Browser, name: string): Promise<Account> {
  const ctx = await browser.newContext({ extraHTTPHeaders: HEADERS });
  const page = await ctx.newPage();
  const password = `Pw-${letters(4)}${digits(4)}`; // test-only value
  await page.goto("/login?tab=register");
  const toggle = page.getByRole("checkbox", { name: /I study at Founders/ });
  if ((await toggle.getAttribute("aria-checked")) === "true") await toggle.click();
  await nameField(page).fill(name);
  await page.getByLabel("Phone number").fill(`+998 90 ${digits(3)} ${digits(2)} ${digits(2)}`);
  await page.getByLabel("Create a password").fill(password);
  await page.getByLabel(/I agree to the/).check();
  await submit(page).click();
  await page.waitForURL(/\/onboarding/);
  const publicId = new URL(page.url()).searchParams.get("welcome") ?? (await page.locator("body").innerText()).match(/FC\d{4,}/)?.[0] ?? "";
  await ctx.close();
  return { name, password, publicId };
}

/** Signs in from a fresh browser context, typing like a person, and reports where it landed. */
async function signInByName(browser: Browser, typedName: string, password: string) {
  const ctx = await browser.newContext({ extraHTTPHeaders: HEADERS });
  const page = await ctx.newPage();
  await page.goto("/login");
  await nameField(page).pressSequentially(typedName, { delay: 15 });
  await pwField(page).pressSequentially(password, { delay: 15 });
  await pwField(page).press("Enter");
  await page.waitForURL(/\/(student|onboarding)/, { timeout: 30_000 });
  const url = page.url();
  await ctx.close();
  return url;
}

test.describe("case-insensitive names, any alphabet", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "account flows run once, on desktop"));
  test.describe.configure({ mode: "serial" });

  const suffix = cap(letters(7));
  let uz: Account;
  let cyr: Account;

  test.beforeAll(async ({ browser }) => {
    uz = await registerStudent(browser, `Oʻktam Gʻayratov Sh${suffix}`);
    cyr = await registerStudent(browser, `Гайрат Чориев ${suffix}`);
  });

  for (const variant of ["lower", "UPPER", "mIxEd"] as const) {
    test(`Uzbek name typed in ${variant} case signs in`, async ({ browser }) => {
      const typed = variant === "lower" ? uz.name.toLowerCase() : variant === "UPPER" ? uz.name.toUpperCase() : uz.name.replace(/./g, (c, i) => (i % 2 ? c.toUpperCase() : c.toLowerCase()));
      expect(await signInByName(browser, typed, uz.password)).toMatch(/\/(student|onboarding)/);
    });
  }

  for (const apo of ["'", "’", "`", "ʼ"]) {
    test(`apostrophe variant ${apo} matches the stored ʻ`, async ({ browser }) => {
      const typed = uz.name.replaceAll("ʻ", apo).toLowerCase();
      expect(await signInByName(browser, typed, uz.password)).toMatch(/\/(student|onboarding)/);
    });
  }

  test("Cyrillic name in lowercase signs in", async ({ browser }) => {
    expect(await signInByName(browser, cyr.name.toLowerCase(), cyr.password)).toMatch(/\/(student|onboarding)/);
  });

  test("lowercase Student ID signs in", async ({ page }) => {
    expect(uz.publicId).toMatch(/^FC/i);
    await page.goto("/login");
    await page.getByRole("button", { name: "Student ID / phone" }).click();
    await page.getByLabel("Student ID or phone").pressSequentially(uz.publicId.toLowerCase(), { delay: 15 });
    await pwField(page).fill(uz.password);
    await submit(page).click();
    await page.waitForURL(/\/(student|onboarding)/);
  });

  test("wrong password keeps the name, clears only the password and says so", async ({ page }) => {
    await page.goto("/login");
    await nameField(page).pressSequentially(uz.name.toLowerCase(), { delay: 10 });
    await pwField(page).fill("definitely-wrong");
    await pwField(page).press("Enter");
    await expect(page.getByText("Name/ID or password is not correct.")).toBeVisible();
    await expect(nameField(page)).toHaveValue(uz.name.toLowerCase());
    await expect(pwField(page)).toHaveValue("");
    await expect(page.getByText("We cleared the password so you can type it again.")).toBeVisible();
    await expect(pwField(page)).toBeFocused();
    // the student can now just type the right password
    await pwField(page).fill(uz.password);
    await submit(page).click();
    await page.waitForURL(/\/(student|onboarding)/);
  });

  test("offline submit shows Try again, keeps everything, and Retry signs in", async ({ page, context }) => {
    await page.goto("/login");
    await nameField(page).fill(uz.name);
    await pwField(page).fill(uz.password);
    await context.setOffline(true);
    await submit(page).click();
    await expect(page.getByRole("alert").filter({ hasText: /offline|couldn't reach/i })).toBeVisible();
    await expect(nameField(page)).toHaveValue(uz.name);
    await expect(pwField(page)).toHaveValue(uz.password);
    await context.setOffline(false);
    await page.getByRole("button", { name: "Try again" }).click();
    await page.waitForURL(/\/(student|onboarding)/);
  });

  test("double-click on submit sends one request", async ({ page }) => {
    await page.goto("/login");
    await nameField(page).fill(uz.name);
    await pwField(page).fill("definitely-wrong-2");
    let posts = 0;
    page.on("request", (r) => {
      if (r.method() === "POST" && r.headers()["next-action"]) posts++;
    });
    await submit(page).dblclick();
    await expect(page.getByText("Name/ID or password is not correct.")).toBeVisible();
    expect(posts).toBe(1);
  });
});

test.describe("typing never loses text", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "keyboard editing checks run on desktop"));

  test("caret in the middle, Backspace and Delete edit in place", async ({ page }) => {
    await page.goto("/login");
    const f = nameField(page);
    await f.pressSequentially("aziz karimov", { delay: 20 });
    await f.press("Home");
    await f.press("ArrowRight");
    await f.press("ArrowRight");
    await f.pressSequentially("Z", { delay: 20 });
    await expect(f).toHaveValue("azZiz karimov");
    await f.press("Backspace");
    await expect(f).toHaveValue("aziz karimov");
    await f.press("Delete");
    await expect(f).toHaveValue("azz karimov");
    expect(await f.evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(2); // caret did not jump
    expect(await f.evaluate((el: HTMLInputElement) => getComputedStyle(el).textTransform)).toBe("none");
  });

  test("paste works; spaces are tidied only after leaving the field", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/login?tab=register");
    const name = nameField(page);
    await page.evaluate(() => navigator.clipboard.writeText("  oʻktam   karimov  "));
    await name.focus();
    await page.keyboard.press("ControlOrMeta+V");
    await expect(name).toHaveValue("  oʻktam   karimov  ");
    const phone = page.getByLabel("Phone number");
    await page.evaluate(() => navigator.clipboard.writeText(" +998 90-123-45-67 "));
    await phone.focus(); // leaving the name field tidies it
    await expect(name).toHaveValue("oʻktam karimov");
    await page.keyboard.press("ControlOrMeta+V");
    await expect(phone).toHaveValue(" +998 90-123-45-67 ");
    await page.getByLabel("Create a password").focus();
    await expect(phone).toHaveValue("+998 90-123-45-67");
    await expect(page.locator("#" + (await phone.getAttribute("id")) + "-msg")).toBeEmpty();
  });

  test("Enter in the name field moves to the next field instead of submitting", async ({ page }) => {
    await page.goto("/login?tab=register");
    const toggle = page.getByRole("checkbox", { name: /I study at Founders/ });
    if ((await toggle.getAttribute("aria-checked")) === "true") await toggle.click();
    await nameField(page).fill("Aziz Karimov");
    await nameField(page).press("Enter");
    await expect(page.getByLabel("Phone number")).toBeFocused();
    await expect(page.getByText("Type your phone number.")).toHaveCount(0);
  });

  test("switching Sign in ↔ New student keeps what was typed", async ({ page }) => {
    await page.goto("/login");
    await nameField(page).pressSequentially("Aziz Karimov", { delay: 10 });
    await tabButton(page, "New student").click();
    await expect(nameField(page)).toHaveValue("Aziz Karimov");
    await page.getByLabel("Phone number").fill("+998 90 123 45 67");
    await page.getByLabel("Create a password").fill("secret1");
    await tabButton(page, "Sign in").click();
    await expect(nameField(page)).toHaveValue("Aziz Karimov");
    await page.getByRole("button", { name: "Student ID / phone" }).click();
    await page.getByLabel("Student ID or phone").fill("fc10023");
    await page.getByRole("button", { name: "Founders student" }).click();
    await expect(nameField(page)).toHaveValue("Aziz Karimov");
    await tabButton(page, "New student").click();
    await expect(page.getByLabel("Phone number")).toHaveValue("+998 90 123 45 67");
    await expect(page.getByLabel("Create a password")).toHaveValue("secret1");
  });

  test("show/hide password keeps value, focus and caret", async ({ page }) => {
    await page.goto("/login");
    const pw = pwField(page);
    await pw.pressSequentially("abcDEF12", { delay: 10 });
    await pw.evaluate((el: HTMLInputElement) => el.setSelectionRange(3, 3));
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(pw).toHaveAttribute("type", "text");
    await expect(pw).toHaveValue("abcDEF12");
    await expect(pw).toBeFocused();
    expect(await pw.evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd])).toEqual([3, 3]);
    await pw.pressSequentially("x");
    await expect(pw).toHaveValue("abcxDEF12");
    await expect(pw).toHaveAttribute("autocapitalize", "none");
    await page.getByRole("button", { name: "Hide password" }).click();
    await expect(pw).toHaveAttribute("type", "password");
    await expect(pw).toHaveValue("abcxDEF12");
  });

  test("Back and Forward keep the name (never the password)", async ({ page }) => {
    await page.goto("/login");
    await nameField(page).pressSequentially("Gʻayrat Sharipov", { delay: 10 });
    await pwField(page).fill("secret1");
    await page.goto("/privacy");
    await page.goBack();
    await expect(nameField(page)).toHaveValue("Gʻayrat Sharipov");
    const saved = await page.evaluate(() => sessionStorage.getItem("fcdi_login_form") ?? "");
    expect(saved).not.toContain("secret1");
    await page.goForward();
    await page.goBack();
    await expect(nameField(page)).toHaveValue("Gʻayrat Sharipov");
  });

  test("empty submit points at the first missing field", async ({ page }) => {
    await page.goto("/login");
    await submit(page).click();
    await expect(page.getByText("Type your full name.")).toBeVisible();
    await expect(nameField(page)).toBeFocused();
    await expect(nameField(page)).toHaveAttribute("aria-invalid", "true");
  });
});

test.describe("phones", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name === "desktop", "small-screen checks"));

  for (const tab of ["signin", "register"] as const) {
    test(`${tab}: 16px inputs, 48px targets, no sideways scroll, submit reachable`, async ({ page }) => {
      await page.goto(tab === "register" ? "/login?tab=register" : "/login");
      const inputs = page.locator("form input:not([type=hidden]):not([type=checkbox]), form select");
      const n = await inputs.count();
      expect(n).toBeGreaterThan(1);
      for (let i = 0; i < n; i++) {
        const [fs, h, ac] = await inputs.nth(i).evaluate((el) => [parseFloat(getComputedStyle(el).fontSize), el.getBoundingClientRect().height, el.tagName === "INPUT" ? el.getAttribute("autocapitalize") : null] as const);
        expect(fs).toBeGreaterThanOrEqual(16);
        expect(h).toBeGreaterThanOrEqual(48);
        if (tab === "signin" && ac !== null) expect(ac).toBe("none"); // inputs only; a <select> has no keyboard
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await inputs.last().focus();
      await submit(page).scrollIntoViewIfNeeded();
      await expect(submit(page)).toBeInViewport();
      const box = await submit(page).boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(48);
    });
  }
});
