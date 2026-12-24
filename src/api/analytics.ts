import api from "./axios";
import { withClub } from "./clubScope";
import { ADMIN_API_PREFIX } from "./config";
import type { AnalyticsContentDetail, AnalyticsContentKind, AnalyticsLive, AnalyticsPeriod, AnalyticsReport, AnalyticsTimeBasis } from "../types/analytics";

export async function getAnalyticsReport(club: string, period: AnalyticsPeriod, signal?: AbortSignal, timeZone?: AnalyticsTimeBasis) {
  const response = await api.get<AnalyticsReport>(withClub(`${ADMIN_API_PREFIX}/analytics/report/`, club), {
    params: { start: period.start, end: period.end, ...(timeZone && { time_zone: timeZone }) }, signal,
  });
  return response.data;
}

export async function getAnalyticsLive(club: string, signal?: AbortSignal) {
  const response = await api.get<AnalyticsLive>(withClub(`${ADMIN_API_PREFIX}/analytics/live/`, club), { signal });
  return response.data;
}

export async function getAnalyticsContent(
  club: string, period: AnalyticsPeriod, kind: AnalyticsContentKind, id: string, signal?: AbortSignal, timeZone?: AnalyticsTimeBasis,
) {
  const response = await api.get<AnalyticsContentDetail>(withClub(`${ADMIN_API_PREFIX}/analytics/content/`, club), {
    params: { start: period.start, end: period.end, kind, id, ...(timeZone && { time_zone: timeZone }) }, signal,
  });
  return response.data;
}
