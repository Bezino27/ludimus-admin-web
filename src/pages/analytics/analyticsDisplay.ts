import type { AnalyticsMetric, AnalyticsPeriod } from "../../types/analytics";

export const metricLabels: Record<AnalyticsMetric, string> = {
  page_views: "Zobrazenia stránok",
  unique_browsers: "Unikátne prehliadače",
  visits: "Návštevy",
  returning_visits: "Opakované návštevy",
  active_seconds: "Aktívny čas",
};
export const metrics = Object.keys(metricLabels) as AnalyticsMetric[];
export const sourceLabels: Record<string, string> = {
  direct: "Priama návšteva", search: "Vyhľadávanie", social: "Sociálne siete", referral: "Odporúčanie", unknown: "Neznámy zdroj",
};
export const deviceLabels: Record<string, string> = {
  desktop: "Počítač", mobile: "Mobil", tablet: "Tablet", unknown: "Neznáme zariadenie",
};

export const CLUB_TIME_ZONE = "Europe/Bratislava";

export function calendarDay(now: Date, zone = CLUB_TIME_ZONE) {
  const parts = new Intl.DateTimeFormat("sk-SK", {
    timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  return ["year", "month", "day"].map((type) => parts.find((part) => part.type === type)?.value).join("-");
}

export function lastDays(days: number, now = new Date(), zone = CLUB_TIME_ZONE): AnalyticsPeriod {
  const end = calendarDay(now, zone);
  return { start: shiftDay(end, 1 - days), end };
}

export function formatPeriod({ start, end }: AnalyticsPeriod) {
  const [startYear, startMonth, startDay] = start.split("-").map(Number);
  const [endYear, endMonth, endDay] = end.split("-").map(Number);
  const last = `${endDay}. ${endMonth}. ${endYear}`;
  if (start === end) return last;
  if (startYear === endYear && startMonth === endMonth) return `${startDay}. – ${last}`;
  if (startYear === endYear) return `${startDay}. ${startMonth}. – ${last}`;
  return `${startDay}. ${startMonth}. ${startYear} – ${last}`;
}

export function formatDateTime(value: string, zone = CLUB_TIME_ZONE) {
  return new Intl.DateTimeFormat("sk-SK", { dateStyle: "medium", timeStyle: "short", timeZone: zone }).format(new Date(value));
}

export function isValidPeriod({ start, end }: AnalyticsPeriod, today: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || end < start || end > today) return false;
  return Date.parse(end) - Date.parse(start) < 180 * 86_400_000;
}

export function formatMetric(metric: AnalyticsMetric, value: number | null) {
  if (value === null) return "—";
  if (metric !== "active_seconds") return value.toLocaleString("sk-SK");
  if (value < 60) return `${value} s`;
  const minutes = Math.floor(value / 60);
  if (minutes < 60) return value % 60 ? `${minutes} min ${value % 60} s` : `${minutes} min`;
  return minutes % 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${Math.floor(minutes / 60)} h`;
}

export function formatDay(day: string) {
  return new Intl.DateTimeFormat("sk-SK", { day: "numeric", month: "numeric", timeZone: "UTC" }).format(new Date(day));
}


export function shiftDay(day: string, offset: number) {
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function periodLength(period: AnalyticsPeriod) {
  return Math.round((Date.parse(period.end) - Date.parse(period.start)) / 86_400_000) + 1;
}

export function previousPeriod(period: AnalyticsPeriod): AnalyticsPeriod {
  const length = periodLength(period);
  return { start: shiftDay(period.start, -length), end: shiftDay(period.start, -1) };
}

export function ratio(numerator: number | null, denominator: number | null) {
  return numerator !== null && denominator !== null && denominator > 0 ? numerator / denominator : null;
}

export function percentChange(value: number | null, previous: number | null) {
  if (value === null || previous === null) return null;
  if (previous === 0) return value === 0 ? 0 : null;
  return (value - previous) / previous * 100;
}

export const count = (value: number | null) => value === null ? "—" : value.toLocaleString("sk-SK", { maximumFractionDigits: 2 });
