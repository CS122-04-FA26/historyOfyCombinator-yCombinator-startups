import { useState } from "react";
import { apiUrl, fmtInt, useApi, type Params, type TagDistribution, type TagResults } from "../api";
import { ShowData } from "../charts/DataTable";
import { Field, Radios, Section } from "../components/controls";
import { LineChart } from "../charts/LineChart";
import { VERMILION } from "../theme";

function Distribution({ data }: { data: TagDistribution }) {
  const visible = data.tags.slice(0, 20);
  const max = Math.max(1, ...visible.map((t) => t.count));
  return <>
    <p className="caption">
      {fmtInt(data.companies)} companies · {fmtInt(data.tagged)} with tags · {fmtInt(data.companies - data.tagged)} without tags
      · {fmtInt(data.distinct_tags)} distinct tags
    </p>
    {data.tags.length === 0 ? <p className="empty">No tags recorded for this selection.</p> : <>
      <div className="tag-chart" role="img"
        aria-label={`Top 20 tag counts for ${data.label}; all tags and exact counts are in Show data below.`}>
        {visible.map((t) => <div className="tag-bar-row" key={t.tag}>
          <span className="tag-bar-label">{t.tag}</span>
          <span className="tag-bar-track"><span className="tag-bar-fill" style={{ width: `${100*t.count/max}%` }} /></span>
          <span className="tag-bar-value">{fmtInt(t.count)} · {t.pct.toFixed(1)}%</span>
        </div>)}
      </div>
      <ShowData rows={data.tags} columns={[
        { label: "Tag", value: (t) => t.tag },
        { label: "Companies", value: (t) => fmtInt(t.count), numeric: true },
        { label: "Share of all companies in group", value: (t) => `${t.pct.toFixed(1)}%`, numeric: true },
      ]} />
    </>}
  </>;
}

function TagEvolution({ data }: { data: TagResults }) {
  const [selectedTag, setSelectedTag] = useState("");
  const tags = data.all_time.tags.slice(0, 20).map((t) => t.tag);
  if (!tags.length) return <p className="empty">No tags match the filters.</p>;
  const spotlight = tags.includes(selectedTag) ? selectedTag : tags[0];
  const points = data.groups.map((group, index) => ({
    x: data.grouping === "year" ? Number(group.label) : index,
    y: group.tags.find((tag) => tag.tag === spotlight)?.pct ?? 0,
  }));
  const cells = data.groups.map((group) => new Map(group.tags.map((t) => [t.tag, t])));
  const rows = tags.flatMap((tag) => data.groups.map((group, i) => ({
    tag, group: group.label, companies: group.companies, tagged: group.tagged,
    count: cells[i].get(tag)?.count ?? 0, pct: cells[i].get(tag)?.pct ?? 0,
  })));
  return <>
    <label className="field tag-select">
      <span className="field-label">Follow a tag</span>
      <select value={spotlight} onChange={(event) => setSelectedTag(event.target.value)}>
        {tags.map((tag) => <option key={tag} value={tag}>{tag}</option>)}
      </select>
    </label>
    <LineChart series={[{ key: spotlight, label: spotlight, color: VERMILION, points }]}
      ySuffix="%" markers
      formatX={(value) => data.grouping === "year" ? String(value) : data.groups[value]?.label ?? ""} />
    <p className="caption">
      {spotlight}: share of all companies in each {data.grouping}, including companies without tags.
      {data.grouping !== "year" && " Cohorts are equally spaced in admission order, not elapsed time."}
      {" "}Missing tags can depress shares. Current directory tags are not historical observations.
    </p>
    <ShowData rows={rows.filter((row) => row.tag === spotlight)} columns={[
      { label: "Cohort", value: (r) => r.group },
      { label: "Companies", value: (r) => fmtInt(r.companies), numeric: true },
      { label: "Tag coverage", value: (r) => `${(100*r.tagged/r.companies).toFixed(1)}%`, numeric: true },
      { label: "With this tag", value: (r) => fmtInt(r.count), numeric: true },
      { label: "Share", value: (r) => `${r.pct.toFixed(1)}%`, numeric: true },
    ]} />
    <details className="show-data tag-comparison">
      <summary>Compare all 20 tags · expanded heatmap</summary>
    <p className="caption">
      Same 20 most common tags across all columns, ranked over the selected population.
      Cells show % of all companies in each cohort; darker means a higher share (0–100%).
      This normalizes for changing batch sizes, but missing tags can depress shares—check coverage.
      These are current directory tags grouped by admission cohort, not historical tag observations.
    </p>
    <div className="table-scroll tag-heatmap" tabIndex={0} aria-label="Tag shares across cohorts, scroll horizontally">
      <table className="data-table">
        <thead><tr><th>Tag / {data.grouping}</th>{data.groups.map((g) => <th key={g.label}>{g.label}</th>)}</tr></thead>
        <tbody>
          <tr><th>Companies</th>{data.groups.map((g) => <td className="num" key={g.label}>{fmtInt(g.companies)}</td>)}</tr>
          <tr><th>With tags</th>{data.groups.map((g) => <td className="num" key={g.label}>{(100*g.tagged/g.companies).toFixed(1)}%</td>)}</tr>
          {tags.map((tag) => <tr key={tag}><th scope="row">{tag}</th>{data.groups.map((g, i) => {
            const cell = cells[i].get(tag);
            const pct = cell?.pct ?? 0;
            return <td className="num" key={g.label}
              style={{ backgroundColor: `rgba(196, 71, 50, ${pct / 100 * .7})` }}
              title={`${tag} · ${g.label}: ${cell?.count ?? 0} of ${g.companies} companies`}>
              {pct.toFixed(1)}%
            </td>;
          })}</tr>)}
        </tbody>
      </table>
    </div>
    <ShowData rows={rows} columns={[
      { label: "Tag", value: (r) => r.tag },
      { label: "Cohort", value: (r) => r.group },
      { label: "All companies", value: (r) => fmtInt(r.companies), numeric: true },
      { label: "With tags", value: (r) => fmtInt(r.tagged), numeric: true },
      { label: "With this tag", value: (r) => fmtInt(r.count), numeric: true },
      { label: "Share", value: (r) => `${r.pct.toFixed(1)}%`, numeric: true },
    ]} />
    </details>
  </>;
}

export function Tags({ filters }: { filters: Params }) {
  const [grouping, setGrouping] = useState<TagResults["grouping"]>("year");
  const [selection, setSelection] = useState("");
  const { data, error, loading } = useApi<TagResults>(apiUrl("/api/tags", { ...filters, grouping }));
  if (error) return <p className="empty">Couldn't load tags: {error}</p>;
  if (!data) return null;
  const group = data.groups.find((g) => g.label === selection) ?? data.groups[data.groups.length - 1];
  return <section className={loading ? "is-stale" : undefined}>
    <Section kicker="Changing portfolio themes" title="How tag prevalence changes across cohorts" />
    <p className="caption">
      Explore changes over time, then inspect individual cohorts and the overall ranking. Global filters apply, including the year range.
      Each company counts once per tag and may have several tags, so percentages do not sum to 100%.
      Shares use all companies in the selected population, including those without tags.
      AI and Artificial Intelligence are combined under Artificial Intelligence, counting each company once.
      Other labels remain exact matches after trimming whitespace.
      Tags describe the 7 May 2026 directory, not necessarily products at admission.
    </p>

    <div className="controls controls-row">
      <Field label="Group by">
        <Radios options={["year", "era", "batch"] as const} value={grouping} onChange={(v) => {
          setGrouping(v); setSelection("");
        }} inline />
      </Field>
    </div>
    <p className="caption">
      Each selection has its own top 20, ranked by count (ties alphabetically). Show data includes every tag in the selected group.
      Era is the source’s broad batch-year grouping: 2005–2014 or 2015–2024.
      Missing eras, including 2025–2026, appear as Unassigned era.
    </p>
    <TagEvolution data={data} />
    <Section kicker="Cohort detail" title={`Top 20 tags · ${group?.label ?? "no cohort"}`} />
    <label className="field tag-select">
      <span className="field-label">Select {data.grouping}</span>
      <select value={group?.label ?? ""} onChange={(event) => setSelection(event.target.value)}
        disabled={loading || data.groups.length === 0}>
        {data.groups.map((g) => <option key={g.label} value={g.label}>{g.label}</option>)}
      </select>
    </label>
    {group ? <Distribution data={group} /> : <p className="empty">No companies match the filters.</p>}
    <Section kicker="Overall context" title="Top 20 tags, all time" />
    <Distribution data={data.all_time} />
  </section>;
}
