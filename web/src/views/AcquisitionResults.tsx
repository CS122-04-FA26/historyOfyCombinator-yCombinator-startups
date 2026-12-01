import { apiUrl, fmtInt, useApi, type AcquisitionRow, type Acquisitions, type Params } from "../api";
import { DataTable } from "../charts/DataTable";
import { Section } from "../components/controls";
import { StatStrip } from "../components/StatStrip";

const percent = (value: number | null) => value == null ? "—" : `${value.toFixed(1)}%`;

function ResultsGroup({ title, note, rows, adjusted = false }: {
  title: string; note: string; rows: AcquisitionRow[]; adjusted?: boolean;
}) {
  return (
    <section className="acquisition-group" aria-label={title}>
      <h3>{title}</h3>
      <p className="caption">{note}</p>
      {rows.length === 0 ? <p className="empty">No eligible groups in this selection.</p> : <>
        <div className="acquisition-chart" role="img" aria-label={`${title}: acquisition rates, on a 0–100% scale. Exact values in the table below.`}>
          <p className="caption">Acquisition share · 0–100%{adjusted ? " · orange: observed; blue: age-adjusted" : ""}</p>
          {rows.map((row) => (
            <div className="acquisition-bar-row" key={row.group}>
              <span className="acquisition-bar-label">{row.group}</span>
              <div className="acquisition-bar-pair">
                <div className="acquisition-track" title={`Observed: ${percent(row.rate)}`}>
                  <span className="acquisition-fill" style={{ width: `${row.rate}%` }} />
                </div>
                {adjusted && row.adjusted_rate != null && <div className="acquisition-track" title={`Age-adjusted: ${percent(row.adjusted_rate)}`}>
                  <span className="acquisition-fill acquisition-adjusted" style={{ width: `${row.adjusted_rate}%` }} />
                </div>}
              </div>
              <span className="acquisition-bar-value">{percent(row.rate)}{adjusted && <> / {percent(row.adjusted_rate)}</>}</span>
            </div>
          ))}
        </div>
        <DataTable<AcquisitionRow> rows={rows} columns={[
          { label: "Group", value: (r) => r.group },
          { label: "Companies", value: (r) => fmtInt(r.n), numeric: true },
          { label: "Acquired", value: (r) => fmtInt(r.acquired), numeric: true },
          { label: "Acquisition rate", value: (r) => percent(r.rate), numeric: true },
          ...(adjusted ? [{ label: "Age-adjusted rate", value: (r: AcquisitionRow) => percent(r.adjusted_rate), numeric: true }] : []),
        ]} />
      </>}
    </section>
  );
}

export function AcquisitionResults({ filters }: { filters: Params }) {
  const { data, error, loading } = useApi<Acquisitions>(apiUrl("/api/acquisitions", filters));
  return (
    <section aria-busy={loading}>
      <Section kicker="Acquisition detail" title="Which features are associated with acquisition?">
        <p className="lede">
          Here, success means <strong>acquired only</strong>. Public companies are not counted as successes.
          These descriptive associations are not validated predictions or evidence of causation.
        </p>
      </Section>
      <p className="caption">The statistics above this tab use acquired-or-public success. All results below use acquisition only and follow the sidebar filters.</p>
      {error && <p className="empty" role="alert">Couldn't load acquisition results: {error}</p>}
      {loading && !data && <p className="status">Calculating acquisition results…</p>}
      {data && <div className={loading ? "is-stale" : undefined}>
        <StatStrip stats={[
          { label: "Acquired", value: fmtInt(data.acquired) },
          { label: "Acquisition rate", value: percent(data.rate), accent: true },
          { label: "Mature companies", value: fmtInt(data.mature_companies) },
          { label: "Mature acquisition rate", value: percent(data.mature_rate) },
        ]} />
        <p className="caption">{fmtInt(data.companies)} companies in the analysis · Snapshot: {data.snapshot} · Mature means at least five calendar years since YC batch (batch {data.newest_mature_year} or earlier).</p>
        {data.companies === 0 ? <p className="empty">No companies match these filters. Widen the selection to see results.</p> : <>
          <ResultsGroup title="Company age: more time to reach acquisition" rows={data.age}
            note="Age is calendar years since YC batch, not founding age. Older cohorts have longer follow-up; this is not a survival curve." />
          <ResultsGroup title="Industry: accounting for cohort age" rows={data.industry} adjusted
            note="Mature companies only; industries need at least 50 companies. Adjusted rates use the selected mature population’s age mix (5–9, 10–14, 15+ years), with at least five observations per represented band. — means insufficient age-band coverage. Rates adjust for age only, not other factors." />
          <ResultsGroup title="Geography: where acquisitions are observed" rows={data.country}
            note={`Mature companies only; countries need at least 40 companies. Current location may differ from founding location. Not age- or industry-adjusted. Unknown country: ${fmtInt(data.unknown_country)}; companies in smaller country groups: ${fmtInt(data.small_country_companies)}.`} />
          <ResultsGroup title="Team size: scale is not a simple predictor" rows={data.team_size}
            note={`Mature companies only. Current headcount may reflect acquisition rather than precede it. The 500+ group means more than 500 employees. Missing or nonpositive sizes excluded: ${fmtInt(data.unknown_team_size)}.`} />
          <aside className="acquisition-limitations">
            <h3>Indicators, not proven predictors</h3>
            <p>Industry, age, and geography describe differences in observed acquisition rates. Rankings alone do not establish statistical significance. Team size and location are current measurements, and active companies may be acquired after this snapshot.</p>
            <p>Testing predictive power requires pre-acquisition measurements, a model accounting for multiple factors, and evaluation on unseen companies. These results do not measure investment returns or valuation.</p>
          </aside>
        </>}
      </div>}
    </section>
  );
}
