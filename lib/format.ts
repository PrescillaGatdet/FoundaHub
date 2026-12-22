export function timeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  const units: [number, string][] = [
    [60, "s"],
    [60, "m"],
    [24, "h"],
    [7, "d"],
    [4.345, "w"],
    [12, "mo"],
    [Number.POSITIVE_INFINITY, "y"],
  ];
  let value = seconds;
  let unit = "s";
  for (const [factor, label] of units) {
    if (value < factor) {
      unit = label;
      break;
    }
    value = value / factor;
    unit = label;
  }
  if (unit === "s") return "just now";
  return `${Math.floor(value)}${unit} ago`;
}

/** "Wed, Dec 2, 1:00 PM EST", in the member's own time zone. */
export function formatEventDate(date: Date, timeZone: string): string {
  return new Date(date).toLocaleString("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

/** Month and day of a date in the member's zone, for calendar badges. */
export function monthDay(date: Date, timeZone: string): { month: string; day: string } {
  const d = new Date(date);
  return {
    month: d.toLocaleString("en-US", { timeZone, month: "short" }),
    day: d.toLocaleString("en-US", { timeZone, day: "numeric" }),
  };
}

/** Compact age for feeds: "just now", "12m", "5h", "3d", then a date. */
export function shortAgo(date: Date): string {
  const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 604800) return `${Math.floor(s / 86400)}d`;
  return new Date(date).toLocaleDateString("en-CA", { month: "short", day: "numeric" });
}
