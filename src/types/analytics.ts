export type AnalyticsMetric = "page_views" | "visits" | "returning_visits" | "unique_browsers" | "active_seconds";
export type AnalyticsBucket = { day: string; label?: string; offset?: string };
export type AnalyticsPoint = AnalyticsBucket & Record<AnalyticsMetric, number | null>;

export type AnalyticsReport = {
  club: { slug: string; name: string };
  start: string;
  end: string;
  time_zone: string;
  granularity: "hour" | "day";
  utc_archive_available: boolean;
  consent_missing_days: number;
  missing_days: number;
  totals: Record<Exclude<AnalyticsMetric, "unique_browsers"> | "article_reads" | "poll_views" | "recruitment_cta" | "recruitment_start", number> & { unique_browsers: number | null };
  series: AnalyticsPoint[];
  sources: Record<string, number>;
  devices: Record<string, number>;
  articles: AnalyticsContentRow[];
  teams: AnalyticsContentRow[];
  pages: AnalyticsContentRow[];
  polls: AnalyticsContentRow[];
  heatmap: { values: number[][]; covered_days: number };
  recruitment_visits: number | null;
  consent: { total: number; analytics_allowed: number; analytics_denied: number; withdrawn: number; external_allowed: number };
  actual: { recruitment_applications: number; poll_votes: number };
};

export type AnalyticsPeriod = { start: string; end: string };
export type AnalyticsTimeBasis = "club" | "utc";


export type AnalyticsContentKind = "article" | "route" | "team" | "poll";
export type AnalyticsContentRow = { id: string | null; name: string; views: number; reads?: number; active_seconds: number | null };
export type AnalyticsContentMetric = "views" | "reads" | "active_seconds";
export type AnalyticsContentDetail = {
  name: string;
  metrics: AnalyticsContentMetric[];
  series: (AnalyticsBucket & Partial<Record<AnalyticsContentMetric, number | null>>)[];
};
export type AnalyticsLive = { last_5_minutes: number; last_30_minutes: number; as_of: string };
