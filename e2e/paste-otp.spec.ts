import { test, expect } from "@playwright/test";

// The backend is answered here, so no real code is ever emailed
test("pasting a code fills all six boxes, and the code is sent as one", async ({ page }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  const sent: Array<{ path: string; body: unknown }> = [];
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (route.request().method() === "POST") sent.push({ path, body: route.request().postDataJSON() });
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, isLoggedIn: false }) });
  });
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill("someone@example.com");
  await page.getByRole("button", { name: "Send code" }).click();

  const boxes = page.locator('input[inputmode="numeric"]');
  await expect(boxes).toHaveCount(6);
  await page.evaluate(() => navigator.clipboard.writeText("Your code: 123 456"));
  await boxes.first().focus();
  await page.keyboard.press("ControlOrMeta+v");
  for (let i = 0; i < 6; i++) await expect(boxes.nth(i)).toHaveValue(String(i + 1));

  await page.getByRole("button", { name: "Verify code" }).click();
  await expect(page.getByRole("heading", { name: "Set a new password" })).toBeVisible();
  expect(sent.at(-1)).toEqual({
    path: "/api/auth/forgot-password/verify-otp",
    body: { email: "someone@example.com", otp: "123456" },
  });
});
