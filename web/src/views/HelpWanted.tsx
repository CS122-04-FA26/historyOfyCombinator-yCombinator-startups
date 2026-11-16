import { useEffect, useState } from "react";
import { apiUrl, fetchJson, fmtInt, useDebounced, type Company, type CompanyPage, type Params } from "../api";
import { DataTable, type Column } from "../charts/DataTable";
import { Chips, Field, Radios, Section, Switch } from "../components/controls";

const SORTS = {
  "YC top company, then team size": "top",
  "Team size": "team",
  "Newest batch": "newest",
} as const;
type SortLabel = keyof typeof SORTS;
const SORT_LABELS = Object.keys(SORTS) as SortLabel[];

const PAGE = 50;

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

export function HelpWanted({ filters, teamBuckets }: { filters: Params; teamBuckets: string[] }) {
  const [hiringOnly, setHiringOnly] = useState(true);
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [sizes, setSizes] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortLabel>(SORT_LABELS[0]);
  const [moreColumns, setMoreColumns] = useState(false);
  const q = useDebounced(query.trim());

  // everything except the page offset; a change here starts the list over
  const base = apiUrl("/api/companies", {
    ...filters,
    hiring: hiringOnly,
    remote: remoteOnly,
    team_size: sizes,
    q,
    sort: SORTS[sort],
    limit: PAGE,
  });

  const [list, setList] = useState<{ base: string; total: number; items: Company[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    fetchJson<CompanyPage>(base, ctrl.signal).then(
      (page) => {
        setList({ base, total: page.total, items: page.items });
        setError(null);
      },
      (e: Error) => e.name !== "AbortError" && setError(e.message),
    );
    return () => ctrl.abort();
  }, [base]);

  const loadMore = async () => {
    if (!list) return;
    setLoadingMore(true);
    try {
      const page = await fetchJson<CompanyPage>(`${base}&offset=${list.items.length}`);
      setList((cur) => (cur && cur.base === base ? { ...cur, items: [...cur.items, ...page.items] } : cur));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoadingMore(false);
    }
  };

  const stale = list != null && list.base !== base;
  const remaining = list ? list.total - list.items.length : 0;

  return (
    <section>
      <Section kicker="Classifieds" title="Find a company to join" />
      <div className="controls">
        <div className="controls-switches">
          <Switch label="Hiring now" checked={hiringOnly} onChange={setHiringOnly} />
          <Switch label="Remote" checked={remoteOnly} onChange={setRemoteOnly} />
        </div>
        <Field label="Team size">
          <Chips options={teamBuckets} value={sizes} onChange={setSizes} />
        </Field>
        <label className="search">
          <span className="field-label">Search name, description, tags</span>
          <input
            type="search"
            placeholder="e.g. developer tools"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      <div className="controls controls-row">
        <Field label="Sort by">
          <Radios<SortLabel> options={SORT_LABELS} value={sort} onChange={setSort} inline />
        </Field>
        <Switch label="More columns" checked={moreColumns} onChange={setMoreColumns} />
      </div>
      {error && <p className="empty">Couldn't load companies: {error}</p>}
      {list && (
        <>
          <p className="caption">
            {fmtInt(list.total)} companies
            {remaining > 0 && ` · showing ${fmtInt(list.items.length)}`}
          </p>
          <div className={stale ? "is-stale" : undefined}>
            <DataTable columns={moreColumns ? [...BASE_COLUMNS, ...EXTRA_COLUMNS] : BASE_COLUMNS} rows={list.items} />
          </div>
          {remaining > 0 && (
            <button type="button" className="more" onClick={loadMore} disabled={loadingMore || stale}>
              {loadingMore ? "Loading…" : `Show ${Math.min(PAGE, remaining)} more`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
