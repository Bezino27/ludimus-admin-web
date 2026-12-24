import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import axios from "axios";
import { formatMetric, formatPeriod, isValidPeriod, lastDays, percentChange, previousPeriod, ratio } from "../src/pages/analytics/analyticsDisplay.ts";

const api = axios.create();
const moduleUrl = new URL("../src/api/analytics.ts", import.meta.url);
const mockedAxiosKey = Symbol.for("ludimus.analytics-test.axios");
globalThis[mockedAxiosKey] = api;
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL === moduleUrl.href) {
      if (specifier === "./axios") return { url: 'data:text/javascript,export default globalThis[Symbol.for("ludimus.analytics-test.axios")]', shortCircuit: true };
      if (specifier === "./config") return { url: 'data:text/javascript,export const ADMIN_API_PREFIX = "/api/admin"', shortCircuit: true };
      if (specifier === "./clubScope") return nextResolve("./clubScope.ts", context);
    }
    return nextResolve(specifier, context);
  },
});
let getAnalyticsReport, getAnalyticsLive, getAnalyticsContent;
try {
  ({ getAnalyticsReport, getAnalyticsLive, getAnalyticsContent } = await import(moduleUrl.href));
} finally {
  hooks.deregister();
  delete globalThis[mockedAxiosKey];
}

test("report client scopes each request and forwards its cancellation signal", async () => {
  const calls = [];
  api.defaults.adapter = async (config) => {
    calls.push(config);
    return { data: { club: { slug: "club-b" } }, status: 200, statusText: "OK", headers: {}, config };
  };
  const period = { start: "2026-12-01", end: "2026-12-07", club: "invalid" };
  const controller = new AbortController();
  assert.equal((await getAnalyticsReport("club-b", period, controller.signal)).club.slug, "club-b");
  assert.equal(calls[0].url, "/api/admin/analytics/report/?club=club-b");
  assert.deepEqual(calls[0].params, { start: period.start, end: period.end });
  assert.equal(calls[0].signal, controller.signal);
  controller.abort();
  await assert.rejects(getAnalyticsReport("club-b", period, controller.signal), { code: "ERR_CANCELED" });
  await assert.rejects(getAnalyticsReport("", period), /vyber klub/);
  assert.equal(calls.length, 1);
});

test("Calendar presets cross months correctly and distinguish missing numbers from zero", () => {
  const now = new Date("2026-03-01T22:30:00Z");
  const today = "2026-03-01";
  assert.deepEqual(lastDays(7, now), { start: "2026-02-23", end: today });
  assert.equal(isValidPeriod(lastDays(90, now), today), true);
  assert.equal(isValidPeriod(lastDays(180, now), today), true);
  assert.equal(isValidPeriod(lastDays(181, now), today), false);
  assert.equal(isValidPeriod({ start: "2026-02-28", end: "2026-03-02" }, today), false);
  assert.equal(isValidPeriod({ start: today, end: "2026-02-28" }, today), false);
  assert.equal(formatMetric("unique_browsers", null), "—");
  assert.equal(formatMetric("page_views", 0), "0");
  assert.equal(formatMetric("active_seconds", 3670), "1 h 1 min");
});


test("comparison covers the previous equal-length UTC period without guessing missing or zero baselines", () => {
  assert.deepEqual(previousPeriod({ start: "2026-03-01", end: "2026-03-07" }), { start: "2026-02-22", end: "2026-02-28" });
  assert.equal(percentChange(12, 10), 20);
  assert.equal(percentChange(0, 0), 0);
  assert.equal(percentChange(2, 0), null);
  assert.equal(percentChange(null, 10), null);
  assert.equal(ratio(3, null), null);
});

test("live and detail calls keep the selected club and explicit period", async () => {
  const calls = [];
  api.defaults.adapter = async (config) => {
    calls.push(config);
    return { data: {}, status: 200, statusText: "OK", headers: {}, config };
  };
  const period = { start: "2026-12-01", end: "2026-12-07" };
  await getAnalyticsLive("club-b");
  await getAnalyticsContent("club-b", period, "article", "57");
  assert.equal(calls[0].url, "/api/admin/analytics/live/?club=club-b");
  assert.equal(calls[1].url, "/api/admin/analytics/content/?club=club-b");
  assert.deepEqual(calls[1].params, { ...period, kind: "article", id: "57" });
});


test("Slovak presets follow the club day at midnight, including summertime", () => {
  const winter = new Date("2026-12-23T23:15:00Z");
  const summer = new Date("2026-07-14T22:15:00Z");
  assert.equal(lastDays(1, winter).end, "2026-12-24");
  assert.equal(lastDays(1, winter, "UTC").end, "2026-12-23");
  assert.equal(lastDays(1, summer).end, "2026-07-15");
  assert.equal(formatPeriod({ start: "2026-12-18", end: "2026-12-24" }), "18. – 24. 12. 2026");
  assert.equal(formatPeriod({ start: "2025-12-31", end: "2026-01-02" }), "31. 12. 2025 – 2. 1. 2026");
  assert.equal(formatMetric("active_seconds", 120), "2 min");
});
