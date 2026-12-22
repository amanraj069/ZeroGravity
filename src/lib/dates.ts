/**
 * One way to write a day across the app: "Dec 19", with the year only when it isn't this year
 * ("Dec 19, 2027"). Always in English, so it reads the same whatever the device's region is.
 */
export function shortDate(value: string | number | Date, now: Date = new Date()): string {
  const day = new Date(value);
  return day.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(day.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}
