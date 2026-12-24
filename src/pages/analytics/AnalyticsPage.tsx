import { isAxiosError } from "axios";
import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { getAnalyticsContent, getAnalyticsLive, getAnalyticsReport } from "../../api/analytics";
import AdminPage from "../../components/layout/AdminPage";
import sectionStyles from "../../components/layout/AdminSection.module.css";
import shared from "../players/PlayersPage.module.css";
import { useClub } from "../../context/ClubContext";
import type {
  AnalyticsContentDetail, AnalyticsContentKind, AnalyticsContentMetric, AnalyticsContentRow,
  AnalyticsLive, AnalyticsPeriod, AnalyticsPoint, AnalyticsReport, AnalyticsTimeBasis,
} from "../../types/analytics";
import { Breakdown, Heatmap, Panel, TrendLine } from "./AnalyticsCharts";
import styles from "./AnalyticsPage.module.css";
import {
  count, deviceLabels, formatMetric, formatPeriod, isValidPeriod, lastDays, metricLabels, percentChange, previousPeriod,
  periodLength, ratio, shiftDay, sourceLabels,
} from "./analyticsDisplay";

const sections = { overview: "Prehľad", content: "Obsah", audience: "Publikum", recruitment: "Nábor", cookies: "Cookies" };
type Section = keyof typeof sections;
const kinds = { article: "Články", route: "Stránky", team: "Tímové kategórie", poll: "Ankety" };
const contentMetricLabels = { views: "Zobrazenia", reads: "Kvalifikované čítania", active_seconds: "Aktívny čas" };
type OverviewKey = "page_views" | "unique_browsers" | "visits" | "returning_visits" | "average_time" | "pages_per_visit";
const overviewLabels: Record<OverviewKey, string> = {
  page_views: metricLabels.page_views, unique_browsers: metricLabels.unique_browsers,
  visits: metricLabels.visits, returning_visits: metricLabels.returning_visits,
  average_time: "Priemerný aktívny čas", pages_per_visit: "Stránky na návštevu",
};
const overviewKeys = Object.keys(overviewLabels) as OverviewKey[];
const presets = [
  { id: 1, label: "Dnes" }, { id: 0, label: "Včera" },
  ...[7, 30, 90, 180].map((days) => ({ id: days, label: `${days} dní` })),
];

function metricOf(values: AnalyticsPoint | AnalyticsReport["totals"], key: OverviewKey) {
  if (key === "average_time") return ratio(values.active_seconds, values.visits);
  if (key === "pages_per_visit") return ratio(values.page_views, values.visits);
  return values[key];
}

function formatTime(seconds: number | null) {
  return formatMetric("active_seconds", seconds === null ? null : Math.round(seconds));
}

function formatOverview(key: OverviewKey, value: number | null) {
  return key === "average_time" ? formatTime(value) : count(value);
}

function presetPeriod(id: number, today: string) {
  if (id === 0) {
    const yesterday = shiftDay(today, -1);
    return { start: yesterday, end: yesterday };
  }
  return { start: shiftDay(today, 1 - id), end: today };
}

function MetricCard({ label, value, note }: { label: string; value: string; note?: string }) {
  return <section className={`${shared.statCard} ${styles.metricCard}`}><h3>{label}</h3><strong>{value}</strong>{note && <p className={styles.note}>{note}</p>}</section>;
}

function Overview({ report, comparison, club }: { report: AnalyticsReport; comparison?: AnalyticsReport; club: string }) {
  const [metric, setMetric] = useState<OverviewKey>("page_views");
  const points = (key: OverviewKey) => report.series.map((point) => ({ ...point, value: metricOf(point, key) }));
  return <>
    <div className={styles.metricGrid}>{overviewKeys.map((key) => {
      const current = report.missing_days < periodLength(report) ? metricOf(report.totals, key) : null;
      const change = comparison && !comparison.missing_days && !report.missing_days
        ? percentChange(current, metricOf(comparison.totals, key)) : null;
      return <button type="button" className={`${shared.statCard} ${styles.metricCard}`} key={key} aria-pressed={metric === key} onClick={() => setMetric(key)}>
        <span className={styles.metricLabel}>{overviewLabels[key]}</span>
        <strong>{formatOverview(key, current)}</strong>
        <span className={change !== null && change > 0 ? styles.gain : styles.change}
          title={comparison ? `Oproti obdobiu ${formatPeriod(comparison)}` : "Predchádzajúce obdobie"}>
          {change === null ? "Bez porovnania" : `${change > 0 ? "+" : ""}${count(Math.round(change * 10) / 10)} %`}
        </span>
        <TrendLine compact points={points(key)} />
      </button>;
    })}</div>
    <div className={styles.leadingGrid}>
      <Panel title="Vývoj návštevnosti" action={<label className={`${shared.field} ${sectionStyles.compactField}`}><select aria-label="Metrika grafu" value={metric} onChange={(event) => setMetric(event.target.value as OverviewKey)}>
        {overviewKeys.map((key) => <option value={key} key={key}>{overviewLabels[key]}</option>)}
      </select></label>}>
        <TrendLine key={metric} points={points(metric)} format={(value) => formatOverview(metric, value)} />
      </Panel>
      <LiveTraffic key={club} club={club} />
    </div>
    <div className={styles.threeColumns}>
      <Panel title="Najnavštevovanejšie stránky"><Ranking rows={report.pages.slice(0, 5)} /></Panel>
      <Breakdown title="Zdroje návštevnosti" data={report.sources} labels={sourceLabels} />
      <Breakdown title="Zariadenia" data={report.devices} labels={deviceLabels} ring />
    </div>
    <Heatmap key={`${report.start}:${report.end}`} values={report.heatmap.values} coveredDays={report.heatmap.covered_days} days={periodLength(report)} zone={report.time_zone} />
  </>;
}

function LiveTraffic({ club }: { club: string }) {
  const [result, setResult] = useState<{ data?: AnalyticsLive; error?: boolean }>();
  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    async function refresh() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const data = await getAnalyticsLive(club, controller.signal);
        if (!controller.signal.aborted) setResult({ data });
      } catch {
        if (!controller.signal.aborted) setResult({ error: true });
      } finally { pending = false; }
    }
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 30_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [club]);
  const data = result?.data;
  return <Panel title="Živá návštevnosť" action={<span className={styles.liveLabel} data-ready={Boolean(data)}>Naživo</span>}>
    {result?.error ? <p className={styles.note} role="status">Živú návštevnosť sa nepodarilo načítať.</p> : <>
      <div className={styles.liveCount}><strong>{count(data?.last_5_minutes ?? null)}</strong><span>Posledných 5 minút</span></div>
      <div className={styles.liveCount}><strong>{count(data?.last_30_minutes ?? null)}</strong><span>Posledných 30 minút</span></div>
      <p className={styles.note}>Unikátne prehliadače s meranou aktivitou.</p>
    </>}
  </Panel>;
}

function Ranking({ rows }: { rows: AnalyticsContentRow[] }) {
  if (!rows.length) return <p className={styles.note}>Za obdobie nie sú dostupné údaje.</p>;
  return <ul className={styles.ranking}>{rows.map((row, index) => <li key={row.id ?? index}><span>{row.name}</span><strong>{count(row.views)}</strong></li>)}</ul>;
}

function ContentTable({ report, kind, selectKind, select, selected }: {
  report: AnalyticsReport; kind: AnalyticsContentKind; selectKind: (kind: AnalyticsContentKind) => void;
  select: (id: string) => void; selected: string | null;
}) {
  const rows = { article: report.articles, route: report.pages, team: report.teams, poll: report.polls }[kind];
  const [limit, setLimit] = useState(20);
  return <Panel title={kinds[kind]} action={<div className={styles.segmented}>
    {(Object.keys(kinds) as AnalyticsContentKind[]).map((key) => <button key={key} type="button" className={shared.smallButton} aria-pressed={key === kind}
      onClick={() => selectKind(key)}>{kinds[key]}</button>)}
  </div>}>
    {kind === "route" && <p className={styles.note}>Stránky sú zoskupené podľa typu, ktorý sa v analytike zaznamenáva.</p>}
    {rows.length ? <>
      <div className={shared.tableWrap} role="region" aria-label={kinds[kind]} tabIndex={0}>
        <table className={`${shared.table} ${styles.table}`}>
          <thead><tr><th scope="col">Názov</th><th scope="col">Zobrazenia</th>
            {kind === "article" && <th scope="col">Kvalifikované čítania</th>}
            {kind !== "poll" && <th scope="col">Priemerný aktívny čas / zobrazenie</th>}</tr></thead>
          <tbody>{rows.slice(0, limit).map((row, index) => <tr key={row.id ?? index}>
            <th scope="row">{row.id !== null ? <button className={styles.textButton} type="button" aria-pressed={selected === row.id}
              onClick={() => select(row.id!)}>{row.name}</button> : row.name}</th>
            <td>{count(row.views)}</td>
            {kind === "article" && <td>{count(row.reads ?? null)}</td>}
            {kind !== "poll" && <td>{formatTime(ratio(row.active_seconds, row.views))}</td>}
          </tr>)}</tbody>
        </table>
      </div>
      {rows.length > limit && <button className={shared.smallButton} type="button" onClick={() => setLimit(limit + 20)}>Zobraziť ďalšie</button>}
    </> : <p className={styles.note}>Za obdobie nie sú dostupné údaje.</p>}
  </Panel>;
}

function ContentDetail({ club, period, kind, id, close, basis }: {
  club: string; period: AnalyticsPeriod; kind: AnalyticsContentKind; id: string; close: () => void; basis: AnalyticsTimeBasis;
}) {
  const [detail, setDetail] = useState<AnalyticsContentDetail>();
  const [error, setError] = useState(false);
  const [metric, setMetric] = useState<AnalyticsContentMetric>("views");
  useEffect(() => {
    const controller = new AbortController();
    void getAnalyticsContent(club, period, kind, id, controller.signal, basis).then(
      (value) => { if (!controller.signal.aborted) setDetail(value); },
      () => { if (!controller.signal.aborted) setError(true); },
    );
    return () => controller.abort();
  }, [club, period, kind, id, basis]);
  return <Panel title={detail?.name ?? "Detail obsahu"} action={<button className={shared.smallButton} type="button" onClick={close}>Zavrieť detail</button>}>
    {error && <p role="alert" className={styles.note}>Detail obsahu sa nepodarilo načítať.</p>}
    {!detail && !error && <p role="status" className={styles.note}>Načítavam detail…</p>}
    {detail && <>
      <div className={styles.segmented}>{detail.metrics.map((key) => <button key={key} type="button" className={shared.smallButton} aria-pressed={metric === key}
        onClick={() => setMetric(key)}>{contentMetricLabels[key]}</button>)}</div>
      <TrendLine key={metric} points={detail.series.map((point) => ({ ...point, value: point[metric] ?? null }))}
        format={metric === "active_seconds" ? formatTime : count} />
    </>}
  </Panel>;
}

function Audience({ report }: { report: AnalyticsReport }) {
  const { totals } = report;
  const available = report.missing_days < periodLength(report);
  return <>
    <div className={styles.summaryGrid}>
      <MetricCard label="Nové návštevy" value={count(available ? totals.visits - totals.returning_visits : null)} />
      <MetricCard label="Opakované návštevy" value={count(available ? totals.returning_visits : null)} />
      <MetricCard label="Návštevy na prehliadač" value={count(ratio(totals.visits, totals.unique_browsers))} />
      <MetricCard label="Aktívny čas na prehliadač" value={formatTime(ratio(totals.active_seconds, totals.unique_browsers))} />
    </div>
    <div className={styles.threeColumns}>
      <Breakdown title="Typ návštevy" data={{ new: totals.visits - totals.returning_visits, returning: totals.returning_visits }}
        labels={{ new: "Nové", returning: "Opakované" }} />
      <Breakdown title="Zdroje návštevnosti" data={report.sources} labels={sourceLabels} />
      <Breakdown title="Zariadenia" data={report.devices} labels={deviceLabels} ring />
    </div>
  </>;
}

function Recruitment({ report }: { report: AnalyticsReport }) {
  const available = report.missing_days < periodLength(report);
  return <><Panel title="Analytické metriky náboru">
    <div className={styles.summaryGrid}>
      <MetricCard label="Návštevy náborovej stránky" value={count(report.recruitment_visits)} />
      <MetricCard label="Zobrazenia stránky" value={count(available ? report.pages.find((row) => row.id === "recruitment")?.views ?? 0 : null)} />
      <MetricCard label="Kliknutia na nábor" value={count(available ? report.totals.recruitment_cta : null)} />
      <MetricCard label="Otvorenia formulára" value={count(available ? report.totals.recruitment_start : null)} />
    </div>
    <p className={styles.note}>Merané po súhlase. Návštevy náboru sú dostupné v rozsahu detailných údajov.</p>
  </Panel>
  <Panel title="Prijaté prihlášky"><strong className={styles.actualCount}>{count(report.actual.recruitment_applications)}</strong>
    <p className={styles.note}>Skutočne doručené prihlášky z databázy bez ohľadu na analytický súhlas.</p></Panel></>;
}

function Cookies({ report }: { report: AnalyticsReport }) {
  const { consent } = report;
  const available = report.consent_missing_days < periodLength(report);
  return <>
    <div className={styles.summaryGrid}>
      <MetricCard label="Rozhodnutia spolu" value={count(available ? consent.total : null)} />
      <MetricCard label="Analytika povolená" value={count(available ? consent.analytics_allowed : null)} />
      <MetricCard label="Analytika odmietnutá" value={count(available ? consent.analytics_denied : null)} />
      <MetricCard label="Odvolané súhlasy" value={count(available ? consent.withdrawn : null)} />
    </div>
    <p className={styles.note}>Počty rozhodnutí vrátane zmien nastavení. Nevyhnutné cookies sú vždy aktívne.</p>
    <div className={styles.twoColumns}>
      <Breakdown title="Analytické cookies" data={{ accepted: consent.analytics_allowed, denied: consent.analytics_denied }}
        labels={{ accepted: "Povolené", denied: "Odmietnuté" }} />
      <Breakdown title="Externý obsah" data={{ accepted: consent.external_allowed, denied: consent.total - consent.withdrawn - consent.external_allowed }}
        labels={{ accepted: "Povolený", denied: "Odmietnutý" }} />
    </div>
  </>;
}

export default function AnalyticsPage() {
  const { activeClub } = useClub();
  const club = activeClub?.slug;
  const [params, setParams] = useSearchParams();
  const rawSection = params.get("tab");
  const section = rawSection && Object.hasOwn(sections, rawSection) ? rawSection as Section : "overview";
  const rawKind = params.get("kind");
  const kind = rawKind && Object.hasOwn(kinds, rawKind) ? rawKind as AnalyticsContentKind : "article";
  const selected = params.get("id");
  function navigate(tab: Section, contentKind?: AnalyticsContentKind, id?: string) {
    const next = new URLSearchParams({ tab });
    if (contentKind) next.set("kind", contentKind);
    if (id !== undefined) next.set("id", id);
    setParams(next);
  }
  const [basis, setBasis] = useState<AnalyticsTimeBasis>("club");
  const [period, setPeriod] = useState(() => lastDays(7));
  const [draft, setDraft] = useState<AnalyticsPeriod>(period);
  const [custom, setCustom] = useState(false);
  const [revision, setRevision] = useState(0);
  const [validation, setValidation] = useState("");
  const requestKey = JSON.stringify([club, period.start, period.end, revision, basis]);
  const [result, setResult] = useState<{ key: string; report?: AnalyticsReport; error?: string }>();
  const [comparison, setComparison] = useState<{ key: string; report: AnalyticsReport }>();
  const current = result?.key === requestKey ? result : undefined;
  const today = lastDays(1, new Date(), basis === "utc" ? "UTC" : undefined).end;

  useEffect(() => {
    if (!club) return;
    const controller = new AbortController();
    void getAnalyticsReport(club, period, controller.signal, basis).then(
      (report) => { if (!controller.signal.aborted) setResult({ key: requestKey, report }); },
      (error: unknown) => {
        if (!controller.signal.aborted) setResult({ key: requestKey, error: isAxiosError(error) && [403, 404].includes(error.response?.status ?? 0)
          ? "K analytike vybraného klubu nemáš prístup." : "Analytiku sa nepodarilo načítať." });
      },
    );
    return () => controller.abort();
  }, [club, period, requestKey, basis]);

  useEffect(() => {
    if (!club || section !== "overview" || !current?.report) return;
    const controller = new AbortController();
    void getAnalyticsReport(club, previousPeriod(period), controller.signal, basis).then(
      (report) => { if (!controller.signal.aborted) setComparison({ key: requestKey, report }); },
      () => {},
    );
    return () => controller.abort();
  }, [club, current, period, requestKey, section, basis]);

  function select(next: AnalyticsPeriod) {
    setDraft(next);
    setValidation("");
    if (next.start !== period.start || next.end !== period.end) setPeriod(next);
  }
  function selectTimeBasis(next: AnalyticsTimeBasis) {
    if (next === "utc") {
      const utcToday = lastDays(1, new Date(), "UTC").end;
      const end = period.end > utcToday ? utcToday : period.end;
      select({ start: period.start > end ? end : period.start, end });
    }
    setBasis(next);
  }
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidPeriod(draft, today)) { setValidation("Vyber obdobie do dnešného dňa v rozsahu najviac 180 dní."); return; }
    select(draft);
  }

  return <AdminPage title="Analytika" clubName={activeClub?.name}>
    <div className={styles.dashboard}>
      <nav className={`${sectionStyles.textNav} ${styles.analyticsNav}`} aria-label="Sekcie analytiky">
        {(Object.keys(sections) as Section[]).map((key) => <button type="button" key={key}
          aria-current={section === key ? "page" : undefined} onClick={() => navigate(key)}>{sections[key]}</button>)}
      </nav>
      <div className={styles.periodBar}>
        <div className={`${styles.segmented} ${styles.periodControls}`} aria-label="Obdobie">{presets.map(({ id, label }) => {
          const value = presetPeriod(id, today);
          return <button type="button" key={id} className={shared.smallButton} aria-pressed={!custom && value.start === period.start && value.end === period.end}
            onClick={() => { setCustom(false); select(presetPeriod(id, lastDays(1, new Date(), basis === "utc" ? "UTC" : undefined).end)); }}>{label}</button>;
        })}<button type="button" className={shared.smallButton} aria-expanded={custom} aria-pressed={custom} onClick={() => setCustom(!custom)}>Vlastné obdobie</button></div>
        <span className={styles.periodText}>{formatPeriod(period)} · {basis === "utc" ? "UTC" : "miestny čas"}</span>
      </div>
      {custom && <form className={`${shared.filtersCard} ${styles.dateFields}`} onSubmit={apply}>
        <label className={`${shared.field} ${sectionStyles.compactField}`}><span>Od</span><input type="date" required value={draft.start} max={today} onChange={(event) => setDraft({ ...draft, start: event.target.value })} /></label>
        <label className={`${shared.field} ${sectionStyles.compactField}`}><span>Do</span><input type="date" required value={draft.end} max={today} onChange={(event) => setDraft({ ...draft, end: event.target.value })} /></label>
        <button type="submit" className={shared.primaryButton}>Zobraziť obdobie</button>
        {validation && <p className={shared.errorBox} role="alert">{validation}</p>}
      </form>}
      {!current && <div className={shared.stateBox} role="status">Načítavam analytiku…</div>}
      {current?.error && <div className={shared.errorBox} role="alert">{current.error} <button type="button" className={shared.smallButton}
        onClick={() => setRevision((value) => value + 1)}>Skúsiť znova</button></div>}
      {current?.report && club && (() => {
        const report = current.report;
        const showTrafficNote = section === "overview" || section === "audience";
        return <div className={styles.report}>
          {(report.utc_archive_available || basis === "utc") && <div className={styles.notice}>
            {basis === "utc" ? "História je zobrazená podľa pôvodných hraníc UTC." : "Staršie súhrny sú dostupné v UTC. Z už uložených počtov sa miestne hranice dní nedajú obnoviť."}{" "}
            <button type="button" className={shared.smallButton} onClick={() => selectTimeBasis(basis === "utc" ? "club" : "utc")}>
              {basis === "utc" ? "Miestny čas" : "Zobraziť históriu v UTC"}
            </button>
          </div>}
          {section === "cookies" && report.consent_missing_days > 0 && <p className={styles.notice}>Počty súhlasov v miestnom čase chýbajú za {report.consent_missing_days} dní.</p>}
          {report.missing_days > 0 && <p className={styles.notice}>Za {report.missing_days} dní chýbajú denné súhrny návštevnosti.</p>}
          {showTrafficNote && report.totals.unique_browsers === null && <p className={styles.notice}>Denné počty unikátnych prehliadačov sa zo súhrnov nedajú sčítať za celé obdobie.</p>}
          {section === "overview" && <Overview report={report} comparison={comparison?.key === requestKey ? comparison.report : undefined} club={club} />}
          {section === "content" && <>
            {selected !== null && <ContentDetail key={`${requestKey}:${kind}:${selected}`} club={club} period={period} kind={kind} id={selected} basis={basis} close={() => navigate("content", kind)} />}
            <ContentTable key={kind} report={report} kind={kind} selectKind={(next) => navigate("content", next)}
              select={(id) => navigate("content", kind, id)} selected={selected} />
            {kind === "poll" && <p className={styles.note}>Odovzdané hlasy za obdobie: {count(report.actual.poll_votes)}. Zdrojom sú hlasovacie záznamy.</p>}
          </>}
          {section === "audience" && <Audience report={report} />}
          {section === "recruitment" && <Recruitment report={report} />}
          {section === "cookies" && <Cookies report={report} />}
        </div>;
      })()}
    </div>
  </AdminPage>;
}
