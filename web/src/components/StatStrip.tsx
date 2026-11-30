export interface Stat {
  label: string;
  value: string;
  accent?: boolean;
}

/** Headline numbers as newspaper columns. Reflows by its own width (container query), not the window's. */
export function StatStrip({ stats }: { stats: Stat[] }) {
  return (
    <div className="stats-wrap">
      <dl className="stats">
        {stats.map((s) => (
          <div key={s.label} className={s.accent ? "stat stat-accent" : "stat"}>
            <dd className="stat-value">{s.value}</dd>
            <dt className="stat-label">{s.label}</dt>
          </div>
        ))}
      </dl>
    </div>
  );
}
