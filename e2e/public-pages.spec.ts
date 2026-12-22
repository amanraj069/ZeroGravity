import { test, expect, Page } from "@playwright/test";
import { mockApp, watchErrors, USER } from "./app-mock";

// Log in, sign up, password reset, contact and join-a-quiz forms. Every auth endpoint is mocked
// (nothing reaches a real server, no email is sent); tests check validation, what is sent and
// where you end up.

type AuthAnswers = {
  signinEnabled?: boolean;
  signupEnabled?: boolean;
  userExists?: boolean;
  login?: Record<string, unknown>;
};

/** Answers for the endpoints the login form calls, in the order it calls them */
async function mockAuth(page: Page, a: AuthAnswers = {}) {
  const api = await mockApp(page, { signedIn: false });
  api.override("/api/auth/signin-status", () => ({ body: { success: true, enabled: a.signinEnabled ?? true } }));
  api.override("/api/auth/signup-status", () => ({ body: { success: true, enabled: a.signupEnabled ?? true } }));
  api.override(/^\/api\/auth\/check-user\//, () => ({ body: { success: true, exists: a.userExists ?? true } }));
  api.override("/api/auth/login", () => {
    const answer = a.login ?? { success: true, message: "Welcome back", user: USER, userId: USER.userId, token: "fresh-token" };
    if (answer.success) api.control.signedIn = true;
    return { status: answer.success ? 200 : 401, body: answer };
  });
  return api;
}

const email = (page: Page) => page.getByLabel("Email");
const password = (page: Page) => page.getByLabel("Password", { exact: true });
const formAlert = (page: Page, text: string | RegExp) => page.getByText(text);

test.describe("log in", () => {
  test("empty fields are caught by the form before anything is sent", async ({ page }) => {
    const api = await mockAuth(page);
    await page.goto("/login");
    await page.getByRole("button", { name: "Log in" }).click();
    expect(await email(page).evaluate((el: HTMLInputElement) => el.validity.valueMissing)).toBe(true);
    expect(api.sent("POST", "/api/auth/login")).toEqual([]);
  });

  test("a correct login sends the credentials, keeps the token and opens the dashboard", async ({ page }) => {
    const watch = watchErrors(page);
    const api = await mockAuth(page);
    await page.goto("/login");
    await email(page).fill("asha@example.com");
    await password(page).fill("S3cret!pass");
    await page.getByRole("button", { name: "Log in" }).click();
    const req = await api.waitForRequest("POST", "/api/auth/login");
    expect(req.body).toEqual({ email: "asha@example.com", password: "S3cret!pass" });
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("authToken"))).toBe("fresh-token");
    watch.expectClean();
  });

  test("after logging in you go back to the page you came from (same site only)", async ({ page }) => {
    await mockAuth(page);
    await page.goto(`/login?next=${encodeURIComponent("/dashboard/inbox")}`);
    await email(page).fill("asha@example.com");
    await password(page).fill("S3cret!pass");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard\/inbox$/);
  });

  test("a next link to another site is ignored", async ({ page }) => {
    await mockAuth(page);
    await page.goto(`/login?next=${encodeURIComponent("//evil.example.com/phish")}`);
    await email(page).fill("asha@example.com");
    await password(page).fill("S3cret!pass");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/localhost:3000\/dashboard$/);
  });

  test("a wrong password shows the server's message and stays on the page", async ({ page }) => {
    await mockAuth(page, { login: { success: false, message: "Invalid email or password" } });
    await page.goto("/login");
    await email(page).fill("asha@example.com");
    await password(page).fill("wrong-one");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(formAlert(page, "Invalid email or password")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("an unknown email is pointed to sign up", async ({ page }) => {
    const api = await mockAuth(page, { userExists: false });
    await page.goto("/login");
    await email(page).fill("new@example.com");
    await password(page).fill("whatever1!");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(formAlert(page, "User not found. Please sign up first.")).toBeVisible();
    expect(api.sent("POST", "/api/auth/login")).toEqual([]);
    await expect(page).toHaveURL(/\/signup$/, { timeout: 5000 });
  });

  test("when sign-in is switched off the form says so and does not log in", async ({ page }) => {
    const api = await mockAuth(page, { signinEnabled: false });
    await page.goto("/login");
    await email(page).fill("asha@example.com");
    await password(page).fill("S3cret!pass");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(formAlert(page, "Logging in is currently disabled")).toBeVisible();
    expect(api.sent("POST", "/api/auth/login")).toEqual([]);
  });

  test("the password can be shown and hidden", async ({ page }) => {
    await mockAuth(page);
    await page.goto("/login");
    await password(page).fill("S3cret!pass");
    await expect(password(page)).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(password(page)).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Hide password" }).click();
    await expect(password(page)).toHaveAttribute("type", "password");
  });
});

test.describe("sign up", () => {
  async function fillSignup(page: Page, pw: string) {
    await page.getByLabel("Full name").fill("Asha Rao");
    await page.getByLabel("Username").fill("asha.dev");
    await email(page).fill("asha@example.com");
    await password(page).fill(pw);
    await page.getByRole("button", { name: "Create account" }).click();
  }

  for (const [pw, message] of [
    ["lowercase1!", "Password must contain at least one uppercase letter"],
    ["NoNumbers!", "Password must contain at least one number"],
    ["NoSymbol12", "Password must contain at least one special character"],
  ]) {
    test(`a weak password (${pw}) is refused: "${message}"`, async ({ page }) => {
      const api = await mockApp(page, { signedIn: false });
      await page.goto("/signup");
      await fillSignup(page, pw);
      await expect(formAlert(page, message)).toBeVisible();
      expect(api.sent("POST", "/api/auth/send-otp")).toEqual([]);
    });
  }

  test("a valid form sends a code, then the 6 digits go back to be verified", async ({ page }) => {
    const watch = watchErrors(page);
    const api = await mockApp(page, { signedIn: false });
    api.override("/api/auth/send-otp", () => ({ body: { success: true, message: "Code sent", email: "asha@example.com" } }));
    api.override("/api/auth/verify-otp", () => ({ status: 400, body: { success: false, message: "That code is wrong" } }));
    await page.goto("/signup");
    await fillSignup(page, "Str0ng!pass");

    const sent = await api.waitForRequest("POST", "/api/auth/send-otp");
    expect(sent.body).toEqual({ name: "Asha Rao", username: "asha.dev", email: "asha@example.com", password: "Str0ng!pass" });
    await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeVisible();
    await expect(page.getByText("asha@example.com")).toBeVisible();
    await expect(page.getByText(/Resend in \d+s/)).toBeVisible();

    const verify = page.getByRole("button", { name: "Verify email" });
    await expect(verify).toBeDisabled();
    // Typing one digit per box moves along
    await page.getByLabel("Digit 1").focus();
    await page.keyboard.type("123456");
    await expect(page.getByLabel("Digit 6")).toHaveValue("6");
    await verify.click();
    const check = await api.waitForRequest("POST", "/api/auth/verify-otp");
    expect(check.body).toMatchObject({ email: "asha@example.com", otp: "123456" });
    await expect(formAlert(page, "That code is wrong")).toBeVisible();
    watch.expectClean();
  });
});

test.describe("forgot password", () => {
  test("send code, verify it, then set a new password and go to log in", async ({ page }) => {
    const api = await mockApp(page, { signedIn: false });
    api.override(/^\/api\/auth\/forgot-password\//, () => ({ body: { success: true, message: "ok" } }));
    await page.goto("/forgot-password");

    await email(page).fill("asha@example.com");
    await page.getByRole("button", { name: "Send code" }).click();
    expect((await api.waitForRequest("POST", "/api/auth/forgot-password/send-otp")).body).toEqual({ email: "asha@example.com" });
    await expect(page.getByText("Code sent. Check your inbox.")).toBeVisible();
    // The cursor is put in the first box
    await expect(page.getByLabel("Digit 1")).toBeFocused();

    // An incomplete code is not sent
    await page.getByLabel("Digit 1").fill("1");
    await page.getByRole("button", { name: "Verify code" }).click();
    await expect(page.getByText("Please enter the complete 6-digit OTP code")).toBeVisible();
    // Typing moves from box to box
    await page.getByLabel("Digit 2").focus();
    await page.keyboard.type("23456", { delay: 30 });
    await expect(page.getByLabel("Digit 6")).toHaveValue("6");
    await page.getByRole("button", { name: "Verify code" }).click();
    expect((await api.waitForRequest("POST", "/api/auth/forgot-password/verify-otp")).body).toEqual({ email: "asha@example.com", otp: "123456" });

    await expect(page.getByRole("heading", { level: 1, name: "Set a new password" })).toBeVisible();
    await page.getByLabel("New password", { exact: true }).fill("N3w!password");
    await page.getByLabel("Confirm new password", { exact: true }).fill("N3w!passwor");
    await page.getByRole("button", { name: "Reset password" }).click();
    await expect(page.getByText("Passwords do not match")).toBeVisible();
    expect(api.sent("POST", "/api/auth/forgot-password/reset")).toEqual([]);

    await page.getByLabel("Confirm new password", { exact: true }).fill("N3w!password");
    await page.getByRole("button", { name: "Reset password" }).click();
    const reset = await api.waitForRequest("POST", "/api/auth/forgot-password/reset");
    expect(reset.body).toEqual({ email: "asha@example.com", otp: "123456", newPassword: "N3w!password" });
    await expect(page).toHaveURL(/\/login$/, { timeout: 6000 });
  });
});

test.describe("contact and join a quiz", () => {
  test("the contact form checks the message length, then sends it and shows the ticket", async ({ page }) => {
    const api = await mockApp(page, { signedIn: false });
    api.override("/api/contact/submit", () => ({ body: { success: true, data: { ticketNumber: "ZG-1042" } } }));
    await page.goto("/contact");
    await page.getByLabel("Full name").fill("Asha Rao");
    await page.getByLabel("Email").fill("asha@example.com");
    await page.getByLabel("Message").fill("Too short");
    await page.getByRole("button", { name: /send|submit/i }).click();
    await expect(page.getByText("Message must be at least 10 characters long")).toBeVisible();
    expect(api.sent("POST", "/api/contact/submit")).toEqual([]);

    await page.getByLabel("Message").fill("The streak flame does not update after midnight.");
    await page.getByRole("button", { name: /send|submit/i }).click();
    const req = await api.waitForRequest("POST", "/api/contact/submit");
    expect(req.body).toEqual({ fullName: "Asha Rao", email: "asha@example.com", contactNumber: null, message: "The streak flame does not update after midnight." });
    await expect(page.getByRole("heading", { name: "Message sent" })).toBeVisible();
    await expect(page.getByText("#ZG-1042")).toBeVisible();
  });

  test("joining a quiz needs a 6-letter code, a name and an avatar; the server's refusal is shown", async ({ page }) => {
    const api = await mockApp(page, { signedIn: false });
    api.override("/api/quizzes/join", () => ({ status: 404, body: { success: false, message: "Quiz not found" } }));
    await page.goto("/joinQuiz");
    const launch = page.getByRole("button", { name: "Join quiz", exact: true });
    await expect(launch).toBeDisabled();
    await page.getByPlaceholder("Enter 6-letter code").fill("abc12");
    await page.getByPlaceholder("Enter your name").fill("Asha");
    await expect(launch).toBeDisabled();
    await page.getByPlaceholder("Enter 6-letter code").fill("abc123");
    // Codes are upper-cased as typed
    await expect(page.getByPlaceholder("Enter 6-letter code")).toHaveValue("ABC123");
    await launch.click();
    await expect(page.getByText("Please select an avatar to continue")).toBeVisible();
    expect(api.sent("POST", "/api/quizzes/join")).toEqual([]);

    await page.getByRole("button", { name: "Avatar Avatar1", exact: true }).click();
    await launch.click();
    await expect(page.getByRole("alert").filter({ hasText: "Quiz not found" })).toBeVisible();
    const req = await api.waitForRequest("POST", "/api/quizzes/join");
    expect(req.body).toMatchObject({ joinCode: "ABC123", name: "Asha", avatar: "Avatar1.png" });
  });

  test("the home page's log in link opens the login form", async ({ page }) => {
    await mockApp(page, { signedIn: false });
    await page.goto("/");
    await page.getByRole("link", { name: /^log in$/i }).first().click();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { level: 1, name: "Welcome back" })).toBeVisible();
  });
});

test.describe("landing page features", () => {
  const TABS = ["AI planner", "Practice quizzes", "Live quizzes", "Streaks and badges"];
  const LINKS = ["Open the planner", "Try a practice quiz", "Host a quiz", "See the badges"];

  for (const [who, signedIn, href, landsOn] of [
    ["signed out, they go to log in", false, "/login", "Welcome back"],
    ["signed in, they go to the dashboard", true, "/dashboard", "Dashboard"],
  ] as const) {
    test(`the links beside the features: ${who}`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await mockApp(page, { signedIn });
      await page.goto("/");
      const features = page.locator("#features");
      for (const [i, tab] of TABS.entries()) {
        await features.getByRole("tab", { name: tab, exact: true }).click();
        await expect(features.getByRole("link", { name: LINKS[i] })).toHaveAttribute("href", href);
      }
      await features.getByRole("link", { name: LINKS[3] }).click();
      await expect(page).toHaveURL(new RegExp(`${href}$`), { timeout: 20000 });
      await expect(page.getByRole("heading", { level: 1, name: landsOn })).toBeVisible({ timeout: 20000 });
    });
  }

  test("phones show each feature's title and description, without a link", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await mockApp(page, { signedIn: false });
    await page.goto("/");
    const features = page.locator("#features");
    await expect(features.getByRole("heading", { name: "Say the goal. Get the plan." })).toBeVisible();
    await expect(features.getByText(/Describe what you want to get done/)).toBeVisible();
    for (const name of LINKS) await expect(features.getByRole("link", { name })).toBeHidden();
  });
});
