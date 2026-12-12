import { test, expect, Page } from "@playwright/test";
import { mockApp, watchErrors, semester, course } from "./app-mock";

// Academia: semesters, courses, grades and the SGPA/CGPA they add up to. Backend mocked.
// Default fixtures: Semester 1 (Data Structures A/4cr, Operating Systems B/4cr: complete)
// and Semester 2 (Computer Networks O/3cr, Compilers ungraded/4cr: incomplete).

const cgpaButton = (page: Page) => page.getByRole("button", { name: /^CGPA/ });
const semesterCard = (page: Page, name: string) =>
  page.locator("div").filter({ has: page.getByRole("heading", { name, exact: true }) }).filter({ hasText: "View Details" }).last();
const courseCard = (page: Page, name: string) =>
  page.locator("div").filter({ has: page.getByRole("heading", { name, exact: true }) }).filter({ has: page.getByTitle("Edit course") }).last();

test("semesters show their SGPA, and CGPA counts only fully graded semesters", async ({ page }) => {
  const watch = watchErrors(page);
  await mockApp(page);
  await page.goto("/dashboard/academia");
  // Semester 1: (9*4 + 8*4) / 8 = 8.50
  await expect(semesterCard(page, "Semester 1")).toContainText("SGPA: 8.50");
  // Semester 2 has an ungraded course; its SGPA uses the graded one only (O = 10)
  await expect(semesterCard(page, "Semester 2")).toContainText("SGPA: 10.00");
  // CGPA ignores the incomplete Semester 2
  await expect(cgpaButton(page)).toHaveText(/CGPA\s*8\.50/);
  watch.expectClean();
});

test("with no fully graded semester the CGPA is a dash and explains why when clicked", async ({ page }) => {
  await mockApp(page, {
    state: (s) => {
      s.semesters = [semester("s1", "Semester 1", 0, [course("c1", "Maths", "", 4)])];
    },
  });
  await page.goto("/dashboard/academia");
  await expect(semesterCard(page, "Semester 1")).toContainText("No grades yet");
  await expect(cgpaButton(page)).toHaveText(/CGPA\s*—/);
  await cgpaButton(page).click();
  await expect(page.getByText("You need grades in all courses of one sem to see CGPA")).toBeVisible();
});

test("adding a semester names it after the next number and shows the new card", async ({ page }) => {
  const api = await mockApp(page);
  await page.goto("/dashboard/academia");
  await expect(semesterCard(page, "Semester 2")).toBeVisible();
  await page.getByRole("button", { name: "Add semester" }).click();
  const req = await api.waitForRequest("POST", "/api/academia/semesters");
  expect(req.body).toEqual({ name: "Semester 3" });
  await expect(semesterCard(page, "Semester 3")).toContainText("No grades yet");
});

test("adding a semester skips a number that is already taken", async ({ page }) => {
  const api = await mockApp(page, {
    state: (s) => {
      s.semesters = [semester("s1", "Semester 1", 0, []), semester("s3", "Semester 3", 1, [])];
    },
  });
  await page.goto("/dashboard/academia");
  await expect(semesterCard(page, "Semester 3")).toBeVisible();
  await page.getByRole("button", { name: "Add semester" }).click();
  const req = await api.waitForRequest("POST", "/api/academia/semesters");
  expect(req.body).toEqual({ name: "Semester 4" });
  await expect(semesterCard(page, "Semester 4")).toBeVisible();
});

test("opening a semester lists its courses with grade and credits", async ({ page }) => {
  await mockApp(page);
  await page.goto("/dashboard/academia");
  await semesterCard(page, "Semester 2").getByText("View Details").click();
  await expect(page).toHaveURL(/\/dashboard\/academia\/s2$/);
  await expect(page.getByRole("heading", { level: 1, name: "Semester 2" })).toBeVisible();
  await expect(courseCard(page, "Computer Networks")).toContainText("Grade");
  await expect(courseCard(page, "Computer Networks")).toContainText("O");
  await expect(courseCard(page, "Computer Networks")).toContainText("3");
  // Ungraded course shows no grade
  await expect(courseCard(page, "Compilers")).not.toContainText("Grade");
});

test("adding a course sends its details and lists it", async ({ page }) => {
  const watch = watchErrors(page);
  const api = await mockApp(page);
  await page.goto("/dashboard/academia/s2");
  await page.getByRole("button", { name: /Add course/ }).first().click();
  await expect(page.getByRole("heading", { name: "Add New Course" })).toBeVisible();
  await page.getByPlaceholder("Enter course name").fill("  Machine Learning  ");
  await page.getByRole("combobox").selectOption("A");
  await page.getByRole("spinbutton").nth(0).fill("3");
  await page.getByRole("spinbutton").nth(1).fill("2");
  await page.getByRole("button", { name: "Add", exact: true }).click();

  const req = await api.waitForRequest("POST", "/api/academia/semesters/s2/courses");
  expect(req.body).toEqual({ name: "Machine Learning", grade: "A", credits: 3, absents: 2 });
  await expect(page.getByRole("heading", { name: "Add New Course" })).toBeHidden();
  await expect(courseCard(page, "Machine Learning")).toContainText("Absents");
  watch.expectClean();
});

test("a course needs a name before it is added", async ({ page }) => {
  const api = await mockApp(page);
  await page.goto("/dashboard/academia/s2");
  await page.getByRole("button", { name: /Add course/ }).first().click();
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("Please enter a course name")).toBeVisible();
  expect(api.sent("POST", /\/courses$/)).toEqual([]);
  // Cancel closes the form without saving
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name: "Add New Course" })).toBeHidden();
});

test("grading the last course of a semester brings it into the CGPA", async ({ page }) => {
  const api = await mockApp(page);
  await page.goto("/dashboard/academia/s2");
  await courseCard(page, "Compilers").getByTitle("Edit course").click();
  await page.getByRole("combobox").selectOption("B");
  await page.getByRole("button", { name: "Save" }).click();

  const req = await api.waitForRequest("PUT", "/api/academia/semesters/s2/courses/c4");
  expect(req.body).toMatchObject({ name: "Compilers", grade: "B", credits: 4 });
  await expect(courseCard(page, "Compilers")).toContainText("B");

  await page.goto("/dashboard/academia");
  // Semester 2: (10*3 + 8*4) / 7 = 8.857
  await expect(semesterCard(page, "Semester 2")).toContainText("SGPA: 8.86");
  // Both semesters complete now: (36 + 32 + 30 + 32) / 15 = 8.667
  await expect(cgpaButton(page)).toHaveText(/CGPA\s*8\.67/);
});

test("deleting a course asks first in the app's dialog, and only deletes when confirmed", async ({ page }) => {
  const api = await mockApp(page);
  await page.goto("/dashboard/academia/s1");
  // Never the browser's own confirm box
  page.on("dialog", (d) => {
    throw new Error(`native dialog opened: ${d.message()}`);
  });

  await courseCard(page, "Operating Systems").getByTitle("Delete course").click();
  const dialog = page.getByRole("alertdialog", { name: "Delete course?" });
  await expect(dialog).toContainText("“Operating Systems”");
  await expect(dialog).toContainText("This can't be undone.");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  expect(api.sent("DELETE", /\/courses\//)).toEqual([]);
  await expect(courseCard(page, "Operating Systems")).toBeVisible();

  await courseCard(page, "Operating Systems").getByTitle("Delete course").click();
  await page.getByRole("alertdialog", { name: "Delete course?" }).getByRole("button", { name: "Delete forever" }).click();
  await api.waitForRequest("DELETE", "/api/academia/semesters/s1/courses/c2");
  await expect(page.getByRole("heading", { name: "Operating Systems" })).toHaveCount(0);
  await expect(courseCard(page, "Data Structures")).toBeVisible();
});

test("a semester with no courses offers to add one", async ({ page }) => {
  await mockApp(page, { state: (s) => s.semesters.push(semester("s9", "Semester 3", 2, [])) });
  await page.goto("/dashboard/academia/s9");
  await expect(page.getByRole("heading", { name: "No courses yet" })).toBeVisible();
  await page.getByRole("button", { name: /Add course/ }).last().click();
  await expect(page.getByPlaceholder("Enter course name")).toBeFocused();
});

test("an unknown semester sends you back to the semester list", async ({ page }) => {
  await mockApp(page);
  await page.goto("/dashboard/academia/nope");
  await expect(page).toHaveURL(/\/dashboard\/academia$/);
  await expect(page.getByRole("heading", { level: 1, name: "Academia" })).toBeVisible();
});
