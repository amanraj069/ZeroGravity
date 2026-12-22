import { test, expect } from "@playwright/test";
import { calculateSGPA, calculateCGPA, isSemesterComplete, type Course, type Semester } from "@/services/academiaService";
import { normalizeHref } from "@/app/dashboard/notes/components/LinkBubble";
import { safeNextPath, withNext } from "@/lib/nextPath";
import { pageFromResponse } from "@/hooks/usePagination";
import { isBadgeHidden, getDefaultSelectedBadges, getHighestBadge, type BadgeProgress } from "@/services/badgeService";
import { getBorderStyle, getAnimationClass, getTierColor } from "@/services/shopService";
import { unreadStore } from "@/lib/unreadStore";
import { shortDate } from "@/lib/dates";
import { isGuestLockedPath, isShellPath, isGuestAppPath } from "@/components/app-shell/shellRoutes";
import { isActive, sectionFor, NAV_GROUPS } from "@/components/app-shell/navigation";
import { displayMessage, displayTitle, isReward, kindOf } from "@/components/inbox/notificationKinds";
import { claimOverlay, releaseOverlay, overlayBusy } from "@/lib/overlayLock";
import type { Notification } from "@/services/notificationService";

// Pure logic from src, run in Node (no browser). These are the rules the pages rely on.

const c = (grade: string, credits: number): Course => ({
  courseId: `${grade}${credits}`,
  name: "x",
  grade,
  credits,
  additionalInfo: "",
  absents: 0,
  createdAt: "",
  updatedAt: "",
});
const sem = (name: string, courses: Course[]): Semester => ({ semesterId: name, name, order: 0, isCurrent: false, courses, createdAt: "", updatedAt: "" });

test.describe("SGPA and CGPA", () => {
  test("SGPA is the credit-weighted average of graded courses", () => {
    expect(calculateSGPA([c("A", 4), c("B", 4)])).toBe(8.5);
    expect(calculateSGPA([c("O", 3), c("C", 1)])).toBe((10 * 3 + 7) / 4);
  });

  test("SGPA skips ungraded courses and is null when nothing is graded", () => {
    expect(calculateSGPA([c("O", 3), c("", 4)])).toBe(10);
    expect(calculateSGPA([c("", 4), c("  ", 2)])).toBeNull();
    expect(calculateSGPA([])).toBeNull();
  });

  test("SGPA reads grades case-insensitively, leaves out 0-credit courses and ignores unknown grades", () => {
    expect(calculateSGPA([c("a", 4)])).toBe(9);
    expect(calculateSGPA([c("A", 0), c("B", 4)])).toBe(8);
    expect(calculateSGPA([c("A", 0)])).toBeNull();
    expect(calculateSGPA([c("Z", 4), c("B", 4)])).toBe(8);
    expect(calculateSGPA([c("Z", 4)])).toBeNull();
  });

  test("a semester is complete only when it has courses and every one is graded", () => {
    expect(isSemesterComplete([])).toBe(false);
    expect(isSemesterComplete([c("A", 4), c("", 4)])).toBe(false);
    expect(isSemesterComplete([c("A", 4), c("P", 2)])).toBe(true);
  });

  test("CGPA uses only complete semesters and names the last of them", () => {
    const result = calculateCGPA([
      sem("Sem 1", [c("A", 4), c("B", 4)]),
      sem("Sem 2", [c("O", 4), c("", 4)]),
      sem("Sem 3", [c("O", 2)]),
    ]);
    expect(result.cgpa).toBeCloseTo((36 + 32 + 20) / 10, 10);
    expect(result.lastSemesterName).toBe("Sem 3");
  });

  test("CGPA is null without a complete semester", () => {
    expect(calculateCGPA([])).toEqual({ cgpa: null, lastSemesterName: null });
    expect(calculateCGPA([sem("Sem 1", [c("", 4)])])).toEqual({ cgpa: null, lastSemesterName: null });
  });
});

test.describe("link addresses in notes (normalizeHref)", () => {
  test("bare domains get https, full URLs and site paths are kept", () => {
    expect(normalizeHref("leetcode.com/problems/x")).toBe("https://leetcode.com/problems/x");
    expect(normalizeHref("  https://example.com  ")).toBe("https://example.com");
    expect(normalizeHref("HTTP://Example.com")).toBe("HTTP://Example.com");
    expect(normalizeHref("/dashboard/notes")).toBe("/dashboard/notes");
    expect(normalizeHref("#heading")).toBe("#heading");
    expect(normalizeHref("ftp://files.example.com/a")).toBe("ftp://files.example.com/a");
  });

  test("emails become mailto links; tel and mailto are kept", () => {
    expect(normalizeHref("me@example.com")).toBe("mailto:me@example.com");
    expect(normalizeHref("mailto:me@example.com")).toBe("mailto:me@example.com");
    expect(normalizeHref("tel:+911234567890")).toBe("tel:+911234567890");
  });

  test("script-like schemes, blanks and text with spaces are refused", () => {
    expect(normalizeHref("javascript:alert(1)")).toBeNull();
    expect(normalizeHref(" JavaScript:alert(1)")).toBeNull();
    expect(normalizeHref("data:text/html,<b>x</b>")).toBeNull();
    expect(normalizeHref("vbscript:x")).toBeNull();
    expect(normalizeHref("   ")).toBeNull();
    expect(normalizeHref("not a link")).toBeNull();
  });
});

test.describe("?next= after login (safeNextPath)", () => {
  test("same-site paths are allowed, with their query", () => {
    expect(safeNextPath("/dashboard/inbox")).toBe("/dashboard/inbox");
    expect(safeNextPath("/badges?tab=streak")).toBe("/badges?tab=streak");
  });

  test("other sites, protocol-relative and backslash tricks are refused", () => {
    expect(safeNextPath("https://evil.example.com")).toBeNull();
    expect(safeNextPath("//evil.example.com")).toBeNull();
    expect(safeNextPath("/\\evil.example.com")).toBeNull();
    expect(safeNextPath("")).toBeNull();
    expect(safeNextPath(null)).toBeNull();
  });

  test("the auth pages themselves are never a destination", () => {
    expect(safeNextPath("/login")).toBeNull();
    expect(safeNextPath("/signup?next=/x")).toBeNull();
    expect(safeNextPath("/forgot-password/")).toBeNull();
    // ...but a page that merely starts with the same letters is fine
    expect(safeNextPath("/loginhelp")).toBe("/loginhelp");
  });

  test("withNext encodes the path", () => {
    expect(withNext("/login", "/dashboard/goals?tab=all")).toBe("/login?next=%2Fdashboard%2Fgoals%3Ftab%3Dall");
  });
});

test.describe("paged lists (pageFromResponse)", () => {
  type Row = { id: string; name: string };
  const rows: Row[] = [
    { id: "1", name: "Graph algorithms" },
    { id: "2", name: "SQL joins" },
  ];

  test("a failed answer throws its message, or a generic one", () => {
    expect(() => pageFromResponse({ success: false, message: "Pro only" })).toThrow("Pro only");
    expect(() => pageFromResponse({ success: false })).toThrow("Could not load this list.");
  });

  test("a paged answer is taken as is", () => {
    expect(pageFromResponse({ success: true, data: rows, pagination: { total: 40, hasNext: true } }, "graph")).toEqual({
      items: rows,
      total: 40,
      hasNext: true,
    });
  });

  test("an unpaged answer is one complete page, searched here", () => {
    const match = (r: Row, t: string) => r.name.toLowerCase().includes(t);
    expect(pageFromResponse({ success: true, data: rows }, "SQL", match)).toEqual({ items: [rows[1]], total: 1, hasNext: false });
    expect(pageFromResponse({ success: true, data: rows }, "", match)).toEqual({ items: rows, total: 2, hasNext: false });
    expect(pageFromResponse({ success: true }).items).toEqual([]);
  });
});

test.describe("badges", () => {
  const b = (id: string, extra: Partial<BadgeProgress> = {}): BadgeProgress => ({
    id,
    name: id,
    description: "",
    category: "tasks",
    requirement: 10,
    current: 0,
    progress: 0,
    unlocked: false,
    metric: "",
    ...extra,
  });

  test("a locked badge stays hidden until halfway, except getting-started ones", () => {
    expect(isBadgeHidden(b("centurion", { progress: 0.49 }))).toBe(true);
    expect(isBadgeHidden(b("centurion", { progress: 0.5 }))).toBe(false);
    expect(isBadgeHidden(b("centurion", { unlocked: true }))).toBe(false);
    expect(isBadgeHidden(b("first-step", { category: "start" }))).toBe(false);
    expect(isBadgeHidden(b("centurion", { unlocked: true, hidden: true }))).toBe(true);
  });

  test("the default showcase is the three most prestigious earned badges", () => {
    const badges = [
      b("spark", { unlocked: true }),
      b("welcome-aboard", { unlocked: true }),
      b("the-scholar", { unlocked: true }),
      b("centurion", { unlocked: true }),
      b("zero-gravity", { unlocked: false }),
    ];
    expect(getDefaultSelectedBadges(badges)).toEqual(["the-scholar", "centurion", "spark"]);
    expect(getHighestBadge(badges)?.id).toBe("the-scholar");
    expect(getHighestBadge([b("spark")])).toBeNull();
  });
});

test.describe("profile borders", () => {
  test("styles come from the border's config", () => {
    expect(getBorderStyle("bronze")).toMatchObject({ border: "4px solid #CD7F32" });
    expect(getBorderStyle("gold")).toMatchObject({ border: "4px solid #FFD700", boxShadow: "0 0 8px #FFD700" });
    expect(getBorderStyle("default")).toEqual({});
  });

  test("every border is the same width at the same picture size", () => {
    const owned = ["bronze", "silver", "gold", "crimson", "purple", "emerald", "sakura", "diamond", "platinum", "midnight", "aurora", "quantum", "nebula", "titan"];
    for (const size of [32, 40, 128]) {
      const widths = owned.map((id) => (getBorderStyle(id, size) as Record<string, unknown>)["--frame-width"]);
      expect(new Set(widths).size, `at ${size}px`).toBe(1);
    }
  });

  test("retired and unknown borders draw nothing", () => {
    expect(getBorderStyle("obsidian")).toEqual({});
    expect(getBorderStyle("no-such-border")).toEqual({});
  });

  test("animated borders scale their effect with the avatar size", () => {
    expect(getBorderStyle("titan", 64)).toMatchObject({ "--star-scale": 0.5 });
    expect(getAnimationClass("titan")).toBe("animate-titan-glow");
    expect(getAnimationClass("bronze")).toBe("");
    expect(getTierColor("legendary")).toBe("yellow");
    expect(getTierColor("unknown")).toBe("gray");
  });
});

test.describe("unread dots (unreadStore)", () => {
  test("local reads win over an older server answer, and counts never go below zero", () => {
    unreadStore.markAllRead();
    const before = unreadStore.version();
    unreadStore.setFromServer(before, 2, [
      { _id: "a", isRead: false },
      { _id: "b", isRead: false },
    ]);
    expect(unreadStore.hasUnread()).toBe(true);

    // A request sent before the user read "a" must not bring the dot back
    const stale = unreadStore.version();
    unreadStore.markRead("a");
    unreadStore.setFromServer(stale, 2);
    expect(unreadStore.hasUnread()).toBe(true);
    unreadStore.markRead("b");
    expect(unreadStore.hasUnread()).toBe(false);
    // Reading something not known to be unread changes nothing
    unreadStore.markRead("zzz");
    expect(unreadStore.hasUnread()).toBe(false);
  });

  test("listeners hear every change until they unsubscribe", () => {
    let calls = 0;
    const off = unreadStore.subscribe(() => calls++);
    unreadStore.markAllRead();
    unreadStore.setFromServer(unreadStore.version(), 1);
    expect(calls).toBe(2);
    off();
    unreadStore.markAllRead();
    expect(calls).toBe(2);
    expect(unreadStore.hasUnread()).toBe(false);
  });
});

test.describe("app shell routing", () => {
  test("signed out, private sections are locked in place; guest pages and quiz-taking are open", () => {
    expect(isGuestLockedPath("/dashboard/goals")).toBe(true);
    expect(isGuestLockedPath("/settings")).toBe(true);
    expect(isGuestLockedPath("/profile/u7")).toBe(true);
    expect(isGuestLockedPath("/leaderboard")).toBe(true);
    expect(isGuestLockedPath("/leaderboard/quiz123")).toBe(false);
    expect(isGuestLockedPath("/badges")).toBe(false);
    expect(isGuestLockedPath("/studentsHub/software")).toBe(false);
    expect(isGuestLockedPath("/dashboard/quizzes/practice/q1/take")).toBe(false);
    expect(isGuestAppPath("/badges?x=1")).toBe(true);
  });

  test("the shell frames app pages but not quiz-taking or the marketing site", () => {
    expect(isShellPath("/dashboard")).toBe(true);
    expect(isShellPath("/leaderboard")).toBe(true);
    expect(isShellPath("/dashboard/quizzes/practice/q1/take")).toBe(false);
    expect(isShellPath("/about")).toBe(false);
    // A path that only shares a prefix is not inside the section
    expect(isShellPath("/shopping")).toBe(false);
  });

  test("the sidebar highlights the right section", () => {
    const items = NAV_GROUPS.flatMap((g) => g.items);
    const dashboard = items.find((i) => i.href === "/dashboard")!;
    const inbox = items.find((i) => i.href === "/dashboard/inbox")!;
    expect(isActive(dashboard, "/dashboard")).toBe(true);
    expect(isActive(dashboard, "/dashboard/inbox")).toBe(false);
    expect(isActive(inbox, "/dashboard/inbox")).toBe(true);
    expect(sectionFor("/dashboard/goals")?.label).toBe("Tasks & goals");
    expect(sectionFor("/nowhere")).toBeNull();
  });
});

test.describe("inbox kinds", () => {
  const n = (type: string, points = 0) => ({ type, points }) as unknown as Notification;
  test("emoji at the start of a title is dropped, but an emoji-only title is kept", () => {
    expect(displayTitle("🎉 Weekly Leaderboard 1st Place!")).toBe("Weekly Leaderboard 1st Place!");
    expect(displayTitle("🏆🔥 Streak saved")).toBe("Streak saved");
    expect(displayTitle("No emoji")).toBe("No emoji");
    expect(displayTitle("🎉")).toBe("🎉");
  });

  test("saved reward messages are cut down to one short line", () => {
    expect(displayMessage("Congratulations! You ranked 1st in this week's leaderboard. You've received 1000 points!")).toBe(
      "You topped this week's leaderboard. Nice work!",
    );
    expect(
      displayMessage(
        "Congratulations! You ranked 12th in this week's leaderboard. You've received 50 points and 5 AI credits! Claim them within 5 days.",
      ),
    ).toBe("You finished 12th on this week's leaderboard. Nice work!");
    expect(displayMessage("100 AI credits for your bank. Claim them within 5 days.")).toBe("Your monthly AI credits are here.");
    expect(displayMessage("You logged in 7 days in a row. Here are 20 AI credits for your bank.")).toBe("Seven days in a row. Keep it going!");
    expect(displayMessage("Gold Achiever. Here are 20 AI credits for your bank.")).toBe("Gold Achiever.");
    expect(displayMessage("Your quiz is ready.")).toBe("Your quiz is ready.");
  });

  test("anything with points is a reward; unknown types read as updates", () => {
    expect(isReward(n("leaderboard_reward"))).toBe(true);
    expect(isReward(n("system", 50))).toBe(true);
    expect(isReward(n("message"))).toBe(false);
    expect(kindOf(n("something-new")).label).toBe("Update");
  });
});

test("only one automatic pop-up holds the screen at a time (overlayLock)", () => {
  expect(overlayBusy()).toBe(false);
  claimOverlay("badge");
  expect(overlayBusy("streak")).toBe(true);
  expect(overlayBusy("badge")).toBe(false);
  claimOverlay("badge");
  releaseOverlay("badge");
  expect(overlayBusy("streak")).toBe(false);
});

test.describe("dates", () => {
  const now = new Date(2026, 11, 22);
  test("a day this year has no year; any other year says which", () => {
    expect(shortDate(new Date(2026, 11, 19), now)).toBe("Dec 19");
    expect(shortDate(new Date(2027, 0, 1), now)).toBe("Jan 1, 2027");
    expect(shortDate(new Date(2025, 11, 31), now)).toBe("Dec 31, 2025");
  });
  test("it takes what the server sends: an ISO string or a timestamp", () => {
    const day = new Date(2026, 4, 7, 12);
    expect(shortDate(day.toISOString(), now)).toBe("May 7");
    expect(shortDate(day.getTime(), now)).toBe("May 7");
  });
});
