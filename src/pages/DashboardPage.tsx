import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { getClubDashboard, type ClubDashboard } from "../api/dashboard";
import AdminPage from "../components/layout/AdminPage";
import { useClub } from "../context/ClubContext";
import { BreakdownChart, TrendLine } from "./analytics/AnalyticsCharts";
import { count, formatDateTime, formatPeriod } from "./analytics/analyticsDisplay";
import shared from "./players/PlayersPage.module.css";
import styles from "./DashboardPage.module.css";

const postLabels: Record<string, string> = {
  published: "Publikované", draft: "Rozpracované", scheduled: "Naplánované", archived: "Archivované",
};
const trafficMetrics = { page_views: "Zobrazenia stránok", visits: "Návštevy" };

function DashboardCard({ title, to, action, children, className }: {
  title: string; to: string; action: string; children: ReactNode; className: string;
}) {
  return <section className={`${shared.card} ${styles.card} ${className}`}>
    <header className={styles.cardHeader}><h2>{title}</h2><Link to={to} className={shared.smallButton}>{action}</Link></header>
    {children}
  </section>;
}

function TrafficCard({ report, traffic }: { report: ClubDashboard; traffic: NonNullable<ClubDashboard["traffic"]> }) {
  const [metric, setMetric] = useState<keyof typeof trafficMetrics>("page_views");
  return <DashboardCard title="Návštevnosť webu" to="/analytics" action="Otvoriť analytiku" className={styles.trafficCard}>
    <div className={styles.chartHeader}>
      <p className={styles.meta}>{formatPeriod(report)} · posledných 7 dní</p>
      <div className={styles.chartOptions} aria-label="Metrika návštevnosti">
        {(Object.keys(trafficMetrics) as (keyof typeof trafficMetrics)[]).map((key) => <button key={key} type="button"
          className={shared.smallButton} aria-pressed={metric === key} onClick={() => setMetric(key)}>{trafficMetrics[key]}</button>)}
      </div>
    </div>
    <TrendLine key={metric} label="Denná návštevnosť" points={(traffic.series ?? []).map((point) => ({ day: point.day, value: point[metric] }))} />
  </DashboardCard>;
}

function SummaryMetric({ title, value, className, children }: {
  title: string; value: number; className?: string; children: ReactNode;
}) {
  return <div className={className}>
    <dl><dt>{title}</dt><dd>{count(value)}</dd></dl>
    {children}
  </div>;
}

function Summary({ report }: { report: ClubDashboard }) {
  const { traffic, recruitment } = report;
  if (!traffic && !recruitment) return null;
  return <section className={styles.summary} aria-label="Hlavné metriky klubu">
    {traffic && <>
      <SummaryMetric title="Zobrazenia stránok" value={traffic.page_views} className={styles.summaryAccent}><span>Posledných 7 dní</span></SummaryMetric>
      <SummaryMetric title="Návštevy" value={traffic.visits}><span>Posledných 7 dní</span></SummaryMetric>
      <SummaryMetric title="Unikátne prehliadače" value={traffic.unique_browsers}><span>Posledných 7 dní</span></SummaryMetric>
    </>}
    {recruitment && <SummaryMetric title="Nevybavené prihlášky" value={recruitment.pending} className={recruitment.pending > 0 ? styles.attention : undefined}>
      <Link to="/recruitment">Otvoriť nábor</Link>
    </SummaryMetric>}
  </section>;
}

export default function DashboardPage() {
  const { activeClub, clubs } = useClub();
  const club = activeClub?.slug;
  const [revision, retry] = useState(0);
  const [result, setResult] = useState<{ club: string; revision: number; data?: ClubDashboard }>();
  const current = result?.club === club && result?.revision === revision ? result : undefined;
  const report = current?.data;

  useEffect(() => {
    if (!club) return;
    const controller = new AbortController();
    void getClubDashboard(club, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setResult({ club, revision, data }); },
      () => { if (!controller.signal.aborted) setResult({ club, revision }); },
    );
    return () => controller.abort();
  }, [club, revision]);

  return <AdminPage title="Dashboard" clubName={activeClub?.name}>
    {!club && <div className={shared.stateBox}>{clubs.length ? "Vyber klub v bočnom menu." : "Zatiaľ nemáš dostupný klub."}</div>}
    {club && !current && <div className={shared.stateBox} role="status">Načítavam prehľad klubu…</div>}
    {current && !report && <div className={shared.errorBox} role="alert">Prehľad sa nepodarilo načítať.{" "}
      <button className={shared.smallButton} type="button" onClick={() => retry(revision + 1)}>Skúsiť znova</button>
    </div>}
    {report && <div className={styles.dashboard}>
      <Summary report={report} />
      <div className={styles.grid}>
        {report.traffic && <TrafficCard key={club} report={report} traffic={report.traffic} />}
        {report.posts && <DashboardCard title="Články" to="/posts" action="Otvoriť články" className={styles.postsCard}>
          <div className={styles.postChart}>
            <BreakdownChart data={{ published: report.posts.published, draft: report.posts.draft, scheduled: report.posts.scheduled }}
              labels={postLabels} ring unit="článkov" emptyText="V týchto stavoch zatiaľ nie sú žiadne články." />
          </div>
          {report.posts.latest && <div className={styles.latest}>
            <p className={styles.meta}>Najnovší článok</p>
            <Link to={`/posts/${report.posts.latest.id}/edit`}>{report.posts.latest.title}</Link>
            <div className={styles.latestMeta}>
              <span className={shared.badge}>{postLabels[report.posts.latest.status] ?? report.posts.latest.status}</span>
              <time dateTime={report.posts.latest.created_at}>{formatDateTime(report.posts.latest.created_at, report.time_zone)}</time>
            </div>
          </div>}
        </DashboardCard>}
        {report.polls && <DashboardCard title="Ankety" to="/polls" action="Otvoriť ankety" className={styles.pollsCard}>
          <dl className={styles.metrics}>
            <div><dt>Aktívne ankety</dt><dd className={report.polls.open > 0 ? styles.active : undefined}>{count(report.polls.open)}</dd></div>
            <div><dt>Hlasy v aktívnych anketách</dt><dd>{count(report.polls.votes)}</dd></div>
          </dl>
          <div className={styles.pollBody}>
            <div className={styles.voteChart}>
              <h3>Hlasy vo všetkých anketách</h3><p className={styles.meta}>Posledných 7 dní</p>
              <TrendLine label="Denné počty hlasov" points={(report.polls.series ?? []).map((point) => ({ day: point.day, value: point.votes }))} />
            </div>
            <div className={styles.pollList}>
              <h3>Aktívne hlasovania</h3>
              {report.polls.latest.length ? <ul>{report.polls.latest.map((poll) => <li key={poll.pk}>
                <Link to={`/polls/${poll.pk}`}>{poll.question}</Link>
                <span className={shared.badge} title="Počet hlasov">{count(poll.votes)}</span>
              </li>)}</ul> : <p className={styles.meta}>Momentálne neprebieha žiadne hlasovanie.</p>}
            </div>
          </div>
        </DashboardCard>}
        {report.recruitment && <DashboardCard title="Nábor" to="/recruitment" action="Otvoriť prihlášky" className={styles.recruitmentCard}>
          <dl className={styles.recruitmentMetrics}>
            <div><dt>Nové prihlášky</dt><dd>{count(report.recruitment.new)}</dd></div>
            <div className={report.recruitment.pending > 0 ? styles.attention : undefined}>
              <dt>Nevybavené prihlášky</dt><dd>{count(report.recruitment.pending)}</dd>
            </div>
            {report.traffic && <div><dt>Otvorenia formulára <small>7 dní · merané</small></dt><dd>{count(report.traffic.recruitment_opens)}</dd></div>}
          </dl>
          {report.recruitment.latest && <div className={styles.latest}>
            <Link to={`/recruitment/${report.recruitment.latest.id}`}>Posledná prijatá prihláška</Link>
            <div className={styles.latestMeta}><time dateTime={report.recruitment.latest.created_at}>{formatDateTime(report.recruitment.latest.created_at, report.time_zone)}</time></div>
          </div>}
        </DashboardCard>}
      </div>
      {!report.traffic && !report.posts && !report.polls && !report.recruitment && <div className={shared.stateBox}>Pre tento klub nemáš dostupné metriky.</div>}
    </div>}
  </AdminPage>;
}
