import type { MarketSession, Quote } from "./types";

const FRESH_QUOTE_SECONDS: Record<MarketSession, number> = {
  "pre-market": 180,
  regular: 300,
  "after-hours": 180,
  closed: 0,
  weekend: 0,
  holiday: 0,
  unknown: 0,
};

const SESSION_LABELS: Record<MarketSession, string> = {
  "pre-market": "Pre-market",
  regular: "Regular market",
  "after-hours": "After-hours",
  closed: "Market closed",
  weekend: "Weekend",
  holiday: "Market holiday",
  unknown: "Market status unknown",
};

type EasternClock = {
  year: number;
  month: number;
  day: number;
  weekday: string;
  minutes: number;
  dateKey: string;
};

export function getUsMarketSession(now = new Date()): MarketSession {
  const clock = easternClock(now);
  if (clock.weekday === "Sat" || clock.weekday === "Sun") return "weekend";
  if (nyseHolidayKeys(clock.year).has(clock.dateKey)) return "holiday";

  if (clock.minutes >= 4 * 60 && clock.minutes < 9 * 60 + 30) return "pre-market";
  if (clock.minutes >= 9 * 60 + 30 && clock.minutes < 16 * 60) return "regular";
  if (clock.minutes >= 16 * 60 && clock.minutes < 20 * 60) return "after-hours";
  return "closed";
}

export function marketSessionLabel(session: MarketSession | undefined) {
  return SESSION_LABELS[session ?? "unknown"];
}

export function quoteAgeSeconds(quote: Pick<Quote, "timestamp" | "fetchedAt">, now = new Date()) {
  const sourceTime = quote.timestamp ? quote.timestamp * 1000 : quote.fetchedAt ? Date.parse(quote.fetchedAt) : 0;
  if (!sourceTime || Number.isNaN(sourceTime)) return undefined;
  return Math.max(0, Math.floor((now.getTime() - sourceTime) / 1000));
}

export function annotateQuoteFreshness(quote: Quote, now = new Date()): Quote {
  const session = getUsMarketSession(now);
  const fetchedAt = quote.fetchedAt ?? now.toISOString();
  const ageSeconds = quoteAgeSeconds({ ...quote, fetchedAt }, now);
  const maxAge = FRESH_QUOTE_SECONDS[session];
  const hasLiveSession = session === "pre-market" || session === "regular" || session === "after-hours";
  const hasFreshPrice = ageSeconds !== undefined && maxAge > 0 && ageSeconds <= maxAge;
  const tradeable = hasLiveSession && hasFreshPrice;
  const stale = !tradeable;
  const staleReason = tradeable
    ? undefined
    : hasLiveSession
      ? `Quote is ${ageSeconds === undefined ? "missing a timestamp" : formatAge(ageSeconds) + " old"}; market orders are disabled until a fresh quote arrives.`
      : `${marketSessionLabel(session)} - instant market orders are disabled without a valid live or extended-hours quote.`;

  return {
    ...quote,
    fetchedAt,
    ageSeconds,
    session,
    tradeable,
    stale,
    delayed: stale,
    staleReason,
    lastUpdatedLabel: ageSeconds === undefined ? "Last updated: unknown" : `Last updated: ${formatAge(ageSeconds)} ago`,
  };
}

export function assertQuoteTradeable(quote: Quote) {
  if (!quote.tradeable) {
    throw new Error(quote.staleReason ?? "This quote is not fresh enough for an instant paper market order.");
  }
}

export function formatAge(seconds: number) {
  if (seconds < 60) return `${seconds} second${seconds === 1 ? "" : "s"}`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"}`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"}`;
}

function easternClock(date: Date): EasternClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const year = Number(get("year"));
  const month = Number(get("month"));
  const day = Number(get("day"));
  const hour = Number(get("hour"));
  const minute = Number(get("minute"));
  return {
    year,
    month,
    day,
    weekday: get("weekday"),
    minutes: hour * 60 + minute,
    dateKey: `${year}-${pad(month)}-${pad(day)}`,
  };
}

function nyseHolidayKeys(year: number) {
  const holidays = new Set<string>();
  addObserved(holidays, year, 1, 1);
  holidays.add(nthWeekday(year, 1, 1, 3));
  holidays.add(nthWeekday(year, 2, 1, 3));
  holidays.add(goodFriday(year));
  holidays.add(lastWeekday(year, 5, 1));
  addObserved(holidays, year, 6, 19);
  addObserved(holidays, year, 7, 4);
  holidays.add(nthWeekday(year, 9, 1, 1));
  holidays.add(nthWeekday(year, 11, 4, 4));
  addObserved(holidays, year, 12, 25);
  return holidays;
}

function addObserved(set: Set<string>, year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  const weekday = date.getUTCDay();
  if (weekday === 6) set.add(dateKey(year, month, day - 1));
  else if (weekday === 0) set.add(dateKey(year, month, day + 1));
  else set.add(dateKey(year, month, day));
}

function nthWeekday(year: number, month: number, weekday: number, nth: number) {
  let count = 0;
  for (let day = 1; day <= 31; day += 1) {
    const date = new Date(Date.UTC(year, month - 1, day, 12));
    if (date.getUTCMonth() !== month - 1) break;
    if (date.getUTCDay() === weekday) {
      count += 1;
      if (count === nth) return dateKey(year, month, day);
    }
  }
  return dateKey(year, month, 1);
}

function lastWeekday(year: number, month: number, weekday: number) {
  for (let day = 31; day >= 1; day -= 1) {
    const date = new Date(Date.UTC(year, month - 1, day, 12));
    if (date.getUTCMonth() === month - 1 && date.getUTCDay() === weekday) return dateKey(year, month, day);
  }
  return dateKey(year, month, 1);
}

function goodFriday(year: number) {
  const easter = easterDate(year);
  easter.setUTCDate(easter.getUTCDate() - 2);
  return dateKey(easter.getUTCFullYear(), easter.getUTCMonth() + 1, easter.getUTCDate());
}

function easterDate(year: number) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day, 12));
}

function dateKey(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}
