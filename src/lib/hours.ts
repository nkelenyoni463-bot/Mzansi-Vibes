import { WEEKDAYS, type WorkingHours } from "./constants";

const SA_TZ = "Africa/Johannesburg";

const WEEKDAY_SHORT: Record<string, (typeof WEEKDAYS)[number]> = {
  Mon: "mon",
  Tue: "tue",
  Wed: "wed",
  Thu: "thu",
  Fri: "fri",
  Sat: "sat",
  Sun: "sun",
};

export function saDateParts(at = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: SA_TZ,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const day = WEEKDAY_SHORT[get("weekday")] ?? "mon";
  const idx = WEEKDAYS.indexOf(day);
  const prevDay = WEEKDAYS[(idx + 6) % 7];
  return {
    day,
    prevDay,
    year: Number(get("year")),
    month: Number(get("month")),
    date: Number(get("day")),
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

function parseRange(value: string) {
  const match = value.trim().match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const start = Number(match[1]) * 60 + Number(match[2]);
  const end = Number(match[3]) * 60 + Number(match[4]);
  return { start, end, overnight: end <= start };
}

export function isOpenNow(hours: WorkingHours | Record<string, string> | null | undefined, at = new Date()) {
  if (!hours) return false;
  const { day, prevDay, minutes } = saDateParts(at);
  const today = parseRange(String(hours[day] ?? ""));
  const yesterday = parseRange(String(hours[prevDay] ?? ""));

  if (today && !today.overnight && minutes >= today.start && minutes < today.end) return true;
  if (today?.overnight && minutes >= today.start) return true;
  if (yesterday?.overnight && minutes < yesterday.end) return true;
  return false;
}

export function hoursSummary(hours: WorkingHours | Record<string, string> | null | undefined) {
  if (!hours) return "Hours not listed";
  const today = saDateParts().day;
  return hours[today] || "Closed";
}

export function saMonthStartISO(at = new Date()) {
  const { year, month } = saDateParts(at);
  return `${year}-${String(month).padStart(2, "0")}-01T00:00:00+02:00`;
}
