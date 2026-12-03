import { useState } from "react";
import { OUTCOMES, OUTCOME_LABELS, apiUrl, fmtInt, useApi, type Dimension, type OutcomeRow, type Outcomes, type Params } from "../api";
import { ShowData } from "../charts/DataTable";
import { StackedBarsH } from "../charts/StackedBarsH";
import { Section, Select, Slider } from "../components/controls";
import { OUTCOME_SERIES } from "../theme";
import { OutcomeAnalysis } from "../components/PortfolioAnalysis";

const pctOf = (r: OutcomeRow) => ({ Successful: r.successful, Surviving: r.surviving, Failed: r.failed, Public: r.public });

export function WhoMakesIt({ filters, dimensions }: { filters: Params; dimensions: Dimension[] }) {
  const [dimLabel, setDimLabel] = useState(dimensions[0].label);
  const [minAge, setMinAge] = useState(5);
  const [minN, setMinN] = useState(20);
  const dim = dimensions.find((d) => d.label === dimLabel)!;

  const { data, error, loading } = useApi<Outcomes>(
    apiUrl("/api/outcomes", { ...filters, dimension: dim.id, min_age: minAge, min_n: minN }),
  );

  return (
    <section>
      <Section kicker="Outcomes" title="Which features are associated with success?">
        <p className="lede">
          Success means acquired. Compare acquired, active, inactive, and public shares across company features.
          Cohort age matters: these are associations, not causal predictors or investment returns.
        </p>
      </Section>
      <div className="controls controls-3">
        <Select label="Compare by" options={dimensions.map((d) => d.label)} value={dimLabel} onChange={setDimLabel} />
        <Slider label="Minimum company age" min={0} max={15} value={minAge} onChange={setMinAge} format={(v) => `${v} yr`} />
        <Slider label="Hide groups smaller than" min={1} max={100} value={minN} onChange={setMinN} />
      </div>
      <p className="caption">
        To explore niches, choose an industry in the sidebar, then Compare by → Subindustry.
        Full paths keep similarly named subindustries distinct. The age and minimum-group-size controls
        apply to this interactive chart; smaller groups have less reliable rates.
      </p>
      {dim.note && <p className="caption">{dim.note}</p>}
      {error && <p className="empty">Couldn't load outcomes: {error}</p>}
      {data && (
        <div className={loading ? "is-stale" : undefined}>
          <p className="caption">
            {fmtInt(data.companies)} companies from batches {data.newest_batch_year} and earlier · {data.rows.length}{" "}
            {data.rows.length === 1 ? "group" : "groups"} shown, sorted by % acquired
          </p>
          {data.rows.length === 0 ? (
            <p className="empty">No groups match. Lower the minimum age or group size.</p>
          ) : (
            <>
              <StackedBarsH series={OUTCOME_SERIES} rows={data.rows.map((r) => ({ label: r.group, n: r.n, values: pctOf(r) }))} />
              <ShowData<OutcomeRow>
                rows={data.rows}
                columns={[
                  { label: dimLabel, value: (r) => r.group },
                  ...OUTCOMES.map((o) => ({ label: `${OUTCOME_LABELS[o]} %`, value: (r: OutcomeRow) => pctOf(r)[o].toFixed(1), numeric: true })),
                  { label: "n", value: (r) => fmtInt(r.n), numeric: true },
                ]}
              />
            </>
          )}
        </div>
      )}
      <OutcomeAnalysis filters={filters} />
    </section>
  );
}
