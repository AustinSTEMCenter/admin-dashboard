import { chicagoDayKey, TIME_ZONE } from "@/lib/week";

const DAY = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, weekday: "short", month: "short", day: "numeric" });
const SHORT = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, month: "short", day: "numeric" });
const TIME = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit" });

/** "Sat, Dec 12" for one-day programs, "Oct 20 – Dec 15" for longer ones. */
export function formatProgramDates(startAt: string | null, endAt: string | null) {
  if (!startAt) {
    return "No date set";
  }

  const start = new Date(startAt);
  const end = endAt ? new Date(endAt) : start;

  return chicagoDayKey(start) === chicagoDayKey(end)
    ? DAY.format(start)
    : `${SHORT.format(start)} – ${SHORT.format(end)}`;
}

export function formatProgramTime(startAt: string | null, endAt: string | null) {
  if (!startAt || !endAt || chicagoDayKey(new Date(startAt)) !== chicagoDayKey(new Date(endAt))) {
    return null;
  }

  return `${TIME.format(new Date(startAt))} – ${TIME.format(new Date(endAt))}`;
}

export function formatShortDate(value: string) {
  return SHORT.format(new Date(value));
}
