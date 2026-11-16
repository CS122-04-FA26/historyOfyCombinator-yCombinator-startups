import { useMemo, useState } from "react";
import { DataTable, type Column } from "../charts/DataTable";
import { Radios, Section, Switch, Chips, Field } from "../components/controls";
import { TEAM_BUCKETS, fmtInt, type Company } from "../data";

const SORTS = ["YC top company, then team size", "Team size", "Newest batch"] as const;
type Sort = (typeof SORTS)[number];

const PAGE = 50;

const byTeam = (a: Company, b: Company) => (b.teamSize ?? -1) - (a.teamSize ?? -1);
const SORTERS: Record<Sort, (a: Company, b: Company) => number> = {
  "YC top company, then team size": (a, b) => Number(b.topCompany) - Number(a.topCompany) || byTeam(a, b),
  "Team size": byTeam,
  "Newest batch": (a, b) => b.batchSort - a.batchSort,
};

const host = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

const BASE_COLUMNS: Column<Company>[] = [
  {
    label: "Company",
    value: (c) => (
      <div className="co">
        <span className="co-name">{c.name}</span>
        {c.website && (
          <a className="co-link" href={c.website} target="_blank" rel="noreferrer">
            {host(c.website)}
          </a>
        )}
      </div>
    ),
  },
  { label: "What they do", value: (c) => <span className="one-liner">{c.oneLiner ?? "—"}</span> },
  { label: "Batch", value: (c) => c.batch, nowrap: true },
  { label: "Industry", value: (c) => c.industry },
  { label: "Team", value: (c) => (c.teamSize == null ? "—" : fmtInt(c.teamSize)), numeric: true },
  { label: "Location", value: (c) => c.location || "—" },
  {
    label: "Signals",
    value: (c) => (
      <span className="badges">
        {c.topCompany && <span className="badge badge-accent">Top co.</span>}
        {c.stage === "Growth" && <span className="badge">Growth</span>}
        {c.isHiring && <span className="badge">Hiring</span>}
      </span>
    ),
  },
];

const EXTRA_COLUMNS: Column<Company>[] = [
  { label: "Subindustry", value: (c) => c.subindustry },
  { label: "Stage", value: (c) => c.stage },
  { label: "Status", value: (c) => c.status },
  { label: "Remote", value: (c) => (c.isRemote ? "Yes" : "No") },
];

export function HelpWanted({ rows }: { rows: Company[] }) {
  const [hiringOnly, setHiringOnly] = useState(true);
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [sizes, setSizes] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>(SORTS[0]);
  const [moreColumns, setMoreColumns] = useState(false);
  const [shown, setShown] = useState(PAGE);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows
      .filter(
        (c) =>
          (!hiringOnly || c.isHiring) &&
          (!remoteOnly || c.isRemote) &&
          (sizes.length === 0 || (c.teamBucket != null && sizes.includes(c.teamBucket))) &&
          (!q || `${c.name} ${c.oneLiner ?? ""} ${c.tags.join(" ")}`.toLowerCase().includes(q)),
      )
      .sort(SORTERS[sort]);
  }, [rows, hiringOnly, remoteOnly, sizes, query, sort]);

  // any change to the result set starts the list over at the first page
  const resetPaging = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setShown(PAGE);
  };

  return (
    <section>
      <Section kicker="Classifieds" title="Find a company to join" />
      <div className="controls">
        <div className="controls-switches">
          <Switch label="Hiring now" checked={hiringOnly} onChange={resetPaging(setHiringOnly)} />
          <Switch label="Remote" checked={remoteOnly} onChange={resetPaging(setRemoteOnly)} />
        </div>
        <Field label="Team size">
          <Chips options={TEAM_BUCKETS} value={sizes} onChange={resetPaging(setSizes)} />
        </Field>
        <label className="search">
          <span className="field-label">Search name, description, tags</span>
          <input
            type="search"
            placeholder="e.g. developer tools"
            value={query}
            onChange={(e) => resetPaging(setQuery)(e.target.value)}
          />
        </label>
      </div>
      <div className="controls controls-row">
        <Field label="Sort by">
          <Radios<Sort> options={SORTS} value={sort} onChange={resetPaging(setSort)} inline />
        </Field>
        <Switch label="More columns" checked={moreColumns} onChange={setMoreColumns} />
      </div>
      <p className="caption">
        {fmtInt(results.length)} companies{results.length > shown && ` · showing ${fmtInt(shown)}`}
      </p>
      <DataTable columns={moreColumns ? [...BASE_COLUMNS, ...EXTRA_COLUMNS] : BASE_COLUMNS} rows={results.slice(0, shown)} />
      {results.length > shown && (
        <button type="button" className="more" onClick={() => setShown(shown + PAGE)}>
          Show {Math.min(PAGE, results.length - shown)} more
        </button>
      )}
    </section>
  );
}
