import { OUTCOMES, apiUrl, fmtInt, useApi, type Params, type Trends } from "../api";
import { ShowData } from "../charts/DataTable";
import { LineChart, type LineSeries } from "../charts/LineChart";
import { StackedColumns, type ColumnDatum } from "../charts/StackedColumns";
import { Section } from "../components/controls";
import { INDUSTRY_COLORS, OUTCOME_COLORS, VERMILION } from "../theme";

type AiRow = Trends["ai_share"][number];

export function LongView({ filters }: { filters: Params }) {
  const { data, error, loading } = useApi<Trends>(apiUrl("/api/trends", filters));
  if (error) return <p className="empty">Couldn't load trends: {error}</p>;
  if (!data) return null;
  if (data.outcomes_by_year.length === 0) return <p className="empty">No companies match the filters.</p>;

  const columns: ColumnDatum[] = data.outcomes_by_year.map((y) => ({
    x: y.year,
    values: { Successful: y.successful, Surviving: y.surviving, Failed: y.failed },
  }));

  const groups = Object.keys(INDUSTRY_COLORS).filter((g) => data.industry_share.some((y) => (y.shares[g] ?? 0) > 0));
  const industryLines: LineSeries[] = groups.map((g) => ({
    key: g,
    label: g,
    color: INDUSTRY_COLORS[g],
    points: data.industry_share.map((y) => ({ x: y.year, y: y.shares[g] ?? 0 })),
  }));

  return (
    <section className={loading ? "is-stale" : undefined}>
      <Section kicker="By the year" title="Every batch, and how it turned out" />
      <StackedColumns data={columns} series={OUTCOMES.map((o) => ({ key: o, label: o, color: OUTCOME_COLORS[o] }))} />
      <p className="caption">
        Early years are small partly because the directory lists fewer of the companies that shut down long ago.
      </p>
      <ShowData<ColumnDatum>
        rows={columns}
        columns={[
          { label: "Batch year", value: (d) => d.x },
          ...OUTCOMES.map((o) => ({ label: o, value: (d: ColumnDatum) => fmtInt(d.values[o]), numeric: true })),
        ]}
      />

      <div className="two-up">
        <div>
          <Section kicker="Industry mix" title="Share of each batch year" />
          <LineChart series={industryLines} ySuffix="%" />
          <ShowData<Trends["industry_share"][number]>
            rows={data.industry_share}
            columns={[
              { label: "Batch year", value: (y) => y.year },
              ...groups.map((g) => ({
                label: g,
                value: (y: Trends["industry_share"][number]) => `${(y.shares[g] ?? 0).toFixed(1)}%`,
                numeric: true,
              })),
            ]}
          />
        </div>
        <div>
          <Section kicker="The AI wave" title="AI-focused share of each batch" />
          <LineChart
            series={[
              { key: "ai", label: "AI-focused", color: VERMILION, points: data.ai_share.map((y) => ({ x: y.year, y: y.pct_ai })) },
            ]}
            ySuffix="%"
            markers
          />
          <p className="caption">Share of companies with tags. Over half of 2026 companies have no tags yet.</p>
          <ShowData<AiRow>
            rows={data.ai_share}
            columns={[
              { label: "Batch year", value: (y) => y.year },
              { label: "AI-focused %", value: (y) => y.pct_ai.toFixed(1), numeric: true },
              { label: "Tagged companies", value: (y) => fmtInt(y.tagged), numeric: true },
            ]}
          />
        </div>
      </div>
    </section>
  );
}
