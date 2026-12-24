import { useId, useState, type ReactNode } from "react";
import type { AnalyticsBucket } from "../../types/analytics";
import shared from "../players/PlayersPage.module.css";
import { count, formatDay } from "./analyticsDisplay";
import styles from "./AnalyticsPage.module.css";

type Point = AnalyticsBucket & { value: number | null };

function pointLabel(point: Point, detail = false) {
  if (!point.label) return formatDay(point.day);
  return detail && point.offset ? `${point.label} (UTC${point.offset.slice(0, 3)}:${point.offset.slice(3)})` : point.label;
}

export function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return <section className={shared.card}>
    <header className={styles.panelHeader}><h2>{title}</h2>{action}</header>
    {children}
  </section>;
}

export function TrendLine({ points, compact = false, format = count, label }: {
  points: Point[]; compact?: boolean; format?: (value: number | null) => string; label?: string;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const gradient = useId();
  if (!points.length || points.every(({ value }) => value === null)) {
    return compact ? <span className={styles.sparkEmpty} /> : <p className={styles.note}>Údaje pre graf nie sú dostupné.</p>;
  }
  const width = 600;
  const height = compact ? 48 : 200;
  const max = Math.max(1, ...points.map(({ value }) => value ?? 0));
  const coords = points.map(({ value }, index) => ({
    x: points.length === 1 ? width / 2 : index * width / (points.length - 1),
    y: height - 4 - (value ?? 0) / max * (height - 10),
  }));
  const lines: string[] = [];
  let previous = false;
  points.forEach(({ value }, index) => {
    const { x, y } = coords[index];
    if (value !== null) {
      if (!previous) lines.push(`M${x},${y}`);
      else lines[lines.length - 1] += ` L${x},${y}`;
    }
    previous = value !== null;
  });
  const point = selected === null ? null : points[selected];
  const coordinate = selected === null ? null : coords[selected];
  const position = coordinate ? coordinate.x / width * 100 : 50;
  const chart = <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
    {!compact && <defs><linearGradient id={gradient} x2="0" y2="1"><stop stopColor="var(--chart-color, #d83338)" stopOpacity=".17" /><stop offset="1" stopColor="var(--chart-color, #d83338)" stopOpacity="0" /></linearGradient></defs>}
    {lines.map((line, index) => {
      const pairs = line.match(/[ML][^ ]+/g) ?? [];
      const startX = pairs[0]?.slice(1).split(",")[0];
      const endX = pairs.at(-1)?.slice(1).split(",")[0];
      return <g key={index}>
        {!compact && pairs.length > 1 && <path d={`${line} L${endX},${height} L${startX},${height} Z`} fill={`url(#${gradient})`} />}
        <path d={pairs.length === 1 ? `${line} l1,0` : line} className={styles.curve} vectorEffect="non-scaling-stroke" />
      </g>;
    })}
    {coordinate && point?.value !== null && <line x1={coordinate.x} x2={coordinate.x} y1="0" y2={height} className={styles.marker} vectorEffect="non-scaling-stroke" />}
  </svg>;
  if (compact) return <div className={styles.spark}>{chart}</div>;
  const top = format(max);
  const middle = format(max / 2);
  const bottom = format(0);
  return <div className={styles.trend}>
    <div className={styles.scale} aria-hidden="true">
      <span>{top}</span>{middle !== top && middle !== bottom && <span>{middle}</span>}<span>{bottom}</span>
    </div>
    <div className={styles.plot}
      onPointerMove={(event) => {
        const bounds = event.currentTarget.getBoundingClientRect();
        const fraction = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
        setSelected(Math.round(fraction * (points.length - 1)));
      }}
      onPointerLeave={() => setSelected(null)}
    >
      {chart}
      {point && <div className={styles.tooltip} style={{ left: `${Math.max(14, Math.min(86, position))}%` }} role="status">
        <time dateTime={point.day}>{pointLabel(point, true)}</time><strong>{format(point.value)}</strong>
      </div>}
      <input className={styles.plotControl} type="range" min={0} max={Math.max(1, points.length - 1)}
        value={selected ?? 0} onFocus={() => setSelected(0)} onBlur={() => setSelected(null)}
        onChange={(event) => setSelected(Math.min(points.length - 1, Number(event.target.value)))}
        aria-label={label ?? (points[0].label ? "Hodinové hodnoty grafu" : "Denné hodnoty grafu")} aria-valuetext={point ? `${pointLabel(point, true)}: ${format(point.value)}` : undefined} />
    </div>
    <div className={styles.axis}>
      {(points[0].label ? points.filter((_, index) => index % 6 === 0 || index === points.length - 1) : [points[0], points.at(-1)!])
        .filter((point, index, list) => index === 0 || point.day !== list[index - 1].day)
        .map((point) => <span key={point.day}>{pointLabel(point)}</span>)}
    </div>
  </div>;
}

const weekdays = ["Po", "Ut", "St", "Št", "Pi", "So", "Ne"];

export function Heatmap({ values, coveredDays, days, zone }: { values: number[][]; coveredDays: number; days: number; zone: string }) {
  const max = Math.max(1, ...values.flat());
  const [selected, setSelected] = useState<{ day: string; hour: number; value: number }>();
  return <Panel title="Kedy ľudia navštevujú web" action={<span className={styles.note}>{zone === "UTC" ? "UTC" : "Miestny čas klubu"}</span>}>
    {!coveredDays ? <p className={styles.note}>Hodinové údaje pre toto obdobie nie sú dostupné.</p> : <>
      <div className={styles.heatScroller} tabIndex={0} role="region" aria-label="Hodinová mapa návštevnosti">
        <div className={styles.heatmap}>
          <div className={styles.heatRow}><span />{Array.from({ length: 24 }, (_, hour) => <span key={hour}>{hour % 4 === 0 ? hour : ""}</span>)}</div>
          {values.map((hours, index) => <div className={styles.heatRow} key={weekdays[index]}>
            <span>{weekdays[index]}</span>
            {hours.map((value, hour) => <button key={hour} type="button" className={styles.heatCell}
              style={{ backgroundColor: value ? `rgba(170, 35, 40, ${.15 + .85 * value / max})` : undefined }}
              aria-label={`${weekdays[index]} ${hour}:00, ${count(value)} zobrazení`}
              title={`${weekdays[index]} ${hour}:00 · ${count(value)} zobrazení`}
              onClick={() => setSelected({ day: weekdays[index], hour, value })} />)}
          </div>)}
        </div>
      </div>
      {selected && <p className={styles.note} role="status">{selected.day} {selected.hour}:00 · {count(selected.value)} zobrazení</p>}
      <p className={styles.note}>{coveredDays < days ? `Hodinové údaje za ${coveredDays} z ${days} dní.` : "Rozloženie zobrazení stránok."}</p>
    </>}
  </Panel>;
}

export function Breakdown({ title, data, labels, ring = false }: {
  title: string; data: Record<string, number>; labels: Record<string, string>; ring?: boolean;
}) {
  return <Panel title={title}><BreakdownChart data={data} labels={labels} ring={ring} /></Panel>;
}

export function BreakdownChart({ data, labels, ring = false, unit = "návštev", emptyText = "Za obdobie nie sú dostupné údaje." }: {
  data: Record<string, number>; labels: Record<string, string>; ring?: boolean; unit?: string; emptyText?: string;
}) {
  const colors = ["#b42231", "#d66531", "#8b503b", "#53423e", "#aaa09b", "#d5c7bf"];
  const rows = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((sum, [, value]) => sum + value, 0);
  const stops: string[] = [];
  if (ring && total) {
    let edge = 0;
    for (const [index, [, value]] of rows.entries()) {
      const start = edge;
      edge += value / total * 100;
      stops.push(`${colors[index % colors.length]} ${start}% ${edge}%`);
    }
  }
  return total ? <div className={ring ? styles.ringLayout : undefined}>
      {ring && <div className={styles.ring} style={{ background: `conic-gradient(${stops.join(",")})` }}>
        <div><strong>{count(total)}</strong><small>{unit}</small></div>
      </div>}
      <ul className={styles.breakdown}>{rows.map(([key, value], index) => <li key={key}>
        <div><span>{ring && <i style={{ background: colors[index % colors.length] }} />}{labels[key] ?? "Neznáme"}</span><strong>{count(value)}</strong><small>{Math.round(value / total * 100)} %</small></div>
        {!ring && <div className={styles.track} aria-hidden="true"><span style={{ width: `${value / total * 100}%`, background: colors[index % colors.length] }} /></div>}
      </li>)}</ul>
    </div> : <p className={styles.note}>{emptyText}</p>;
}
