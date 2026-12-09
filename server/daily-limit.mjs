// The daily turn limit (ADR 0003): each tester gets this many fCrit turns a day, counted from
// midnight in one fixed time zone. A placeholder until the real cost per turn is measured. The
// sign-in emails (supabase/templates/) state the number too: change them, in the repo and in
// the Supabase dashboard, if it changes.
export const DAILY_TURN_LIMIT = 40;
export const DAY_TIME_ZONE = "America/New_York";

export const LIMIT_REACHED = "Let's pick this up tomorrow. You've had today's turns with fCrit; the count starts again at midnight (New York time).";

const wallClock = (zone) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  });

// How far the zone's clock is ahead of UTC at this instant, in ms.
function offset(date, zone) {
  const p = Object.fromEntries(wallClock(zone).formatToParts(date).map(({ type, value }) => [type, Number(value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(date.getTime() / 1000) * 1000;
}

/** The instant the day containing `now` began: midnight in the limit's time zone. */
export function startOfDay(now) {
  const zone = DAY_TIME_ZONE;
  const local = new Date(now.getTime() + offset(now, zone));
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  // The offset at midnight can differ from now's on a clock-change day.
  return new Date(midnight - offset(new Date(midnight - offset(now, zone)), zone));
}
