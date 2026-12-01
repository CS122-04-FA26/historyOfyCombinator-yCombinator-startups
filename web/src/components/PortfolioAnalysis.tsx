import { apiUrl, fmtInt, fmtShare as pct, useApi, type NotebookOutcome, type NotebookResults, type Params } from "../api";
import { ShowData } from "../charts/DataTable";
import { LineChart } from "../charts/LineChart";
import { StackedBarsH } from "../charts/StackedBarsH";
import { Section } from "./controls";
import { OUTCOME_SERIES, VERMILION } from "../theme";
const useAnalysis = (filters: Params) => useApi<NotebookResults>(apiUrl("/api/notebook", filters));

function OutcomePanel({ title, note, rows, adjusted = false }: {
  title: string; note: string; rows: NotebookOutcome[]; adjusted?: boolean;
}) {
  return <div>
    <Section kicker="Observed outcomes" title={title} />
    <p className="caption">{note}</p>
    {!rows.length ? <p className="empty">No eligible groups match the filters.</p> : <>
      <StackedBarsH
        rows={rows.map((r) => ({ label: r.group, n: r.n, values: {
          Successful: 100 * r.successes / r.n, Surviving: 100 * r.active / r.n, Failed: 100 * r.failures / r.n,
        } }))}
        series={OUTCOME_SERIES}
      />
      <ShowData rows={rows} columns={[
        { label: "Group", value: (r) => r.group },
        { label: "Companies", value: (r) => fmtInt(r.n), numeric: true },
        { label: "Acquired/public", value: (r) => fmtInt(r.successes), numeric: true },
        { label: "Active", value: (r) => fmtInt(r.active), numeric: true },
        { label: "Inactive", value: (r) => fmtInt(r.failures), numeric: true },
        { label: "Success share", value: (r) => pct(r.rate), numeric: true },
        { label: "95% Wilson interval", value: (r) => `${pct(r.low)}–${pct(r.high)}`, nowrap: true },
        ...(adjusted ? [{ label: "Age-adjusted share", value: (r: NotebookOutcome) => pct(r.adjusted_rate), numeric: true }] : []),
      ]} />
    </>}
  </div>;
}

export function OutcomeAnalysis({ filters }: { filters: Params }) {
  const { data, error, loading } = useAnalysis(filters);
  if (error) return <p className="empty">Couldn't load outcome comparisons: {error}</p>;
  if (!data) return null;
  return <div className={loading ? "is-stale" : undefined}>
    <p className="caption">
      Detailed comparisons: {fmtInt(data.companies)} cleaned companies; {fmtInt(data.mature_companies)} in mature cohorts (batch ≤ 2021).
      Snapshot: 7 May 2026. Success means acquired or public, not valuation or returns.
      Current size and location may reflect outcomes. Wilson intervals describe binomial uncertainty,
      not directory selection or missing-data bias. These panels use a fixed five-year maturity cutoff,
      independent of the comparison controls above; sidebar filters still apply.
    </p>
    <OutcomePanel title="Outcomes by batch age" rows={data.age}
      note="Calendar years since YC batch, not founding age. Older cohorts have longer follow-up; active outcomes remain unresolved. Bars show percentages." />
    <OutcomePanel title="Mature industry success, age-adjusted" rows={data.industry} adjusted
      note="Industries need ≥50 mature companies. Adjusted shares use the filtered mature population’s age mix (5–9, 10–14, 15+ years), with ≥5 companies in every represented band. A dash means insufficient coverage. Intervals apply only to crude shares; stacked bars are unadjusted." />
    <OutcomePanel title="Mature outcomes by country" rows={data.country}
      note={`Current country, not founding location; ≥40 mature companies. Unknown country: ${fmtInt(data.unknown_country)}; below threshold: ${fmtInt(data.small_country_companies)}. Not age- or industry-adjusted.`} />
    <OutcomePanel title="Mature outcomes by current team size" rows={data.team_size}
      note={`Missing/nonpositive sizes excluded: ${fmtInt(data.unknown_team_size)}. The 500+ bucket means strictly more than 500. Current size can be a consequence of success or closure, not a pre-YC predictor.`} />
  </div>;
}

export function HiringAnalysis({ filters }: { filters: Params }) {
  const { data, error, loading } = useAnalysis(filters);
  if (error) return <p className="empty">Couldn't load hiring comparisons: {error}</p>;
  if (!data) return null;
  return <div className={loading ? "is-stale" : undefined}>
    <Section kicker="Active companies only" title="Hiring by current team size" />
    <p className="caption">
      Shares use known hiring flags in the 7 May 2026 snapshot. No flag does not prove there are no openings.
      Missing/nonpositive sizes: {fmtInt(data.active_unknown_size)}; unknown hiring flags: {fmtInt(data.unknown_hiring)}.
      Sidebar filters apply; the company-table search, hiring/remote switches and size selection do not change this portfolio comparison.
    </p>
    {data.hiring.length > 0 ? <StackedBarsH rows={data.hiring.filter((r) => r.rate != null).map((r) => ({
      label: r.group, n: r.known, values: { Hiring: r.rate! },
    }))} series={[{ key: "Hiring", label: "Hiring share", color: VERMILION }]} /> : <p className="empty">No active companies with measured team sizes.</p>}
    <ShowData rows={data.hiring} columns={[
      { label: "Team size", value: (r) => r.group },
      { label: "Active companies", value: (r) => fmtInt(r.n), numeric: true },
      { label: "Known flags", value: (r) => fmtInt(r.known), numeric: true },
      { label: "Hiring", value: (r) => fmtInt(r.hiring), numeric: true },
      { label: "Hiring share", value: (r) => pct(r.rate), numeric: true },
    ]} />
  </div>;
}

export function AiAnalysis({ filters }: { filters: Params }) {
  const { data, error, loading } = useAnalysis(filters);
  return <div className={loading && data ? "is-stale" : undefined} aria-busy={loading}>
    <Section kicker="The AI wave" title="AI-focused share of each batch" />
    {error && data && <p className="empty" role="alert">Couldn't load AI concentration: {error}</p>}
    {data ? <LineChart series={[{ key: "ai", label: "AI among known tags", color: VERMILION,
      points: data.ai.filter((r) => r.rate != null).map((r) => ({ x: r.year, y: r.rate! })) }]} ySuffix="%" markers /> :
      <div className="chart chart-loading" role={error ? "alert" : "status"}>
        {error ? `Couldn't load AI concentration: ${error}` : "Loading AI concentration…"}
      </div>}
    <p className="caption">Exact matches to the project’s AI tag vocabulary, after trimming whitespace. The denominator excludes blank tags. Current tags need not describe products at admission; the latest year may be incomplete.</p>
    <ShowData rows={data?.ai ?? []} columns={[
      { label: "Batch year", value: (r) => r.year },
      { label: "Companies", value: (r) => fmtInt(r.n), numeric: true },
      { label: "Known tags", value: (r) => fmtInt(r.known), numeric: true },
      { label: "Missing tags", value: (r) => fmtInt(r.missing), numeric: true },
      { label: "AI-tagged", value: (r) => fmtInt(r.ai), numeric: true },
      { label: "AI / known tags", value: (r) => pct(r.rate), numeric: true },
    ]} />
  </div>;
}
