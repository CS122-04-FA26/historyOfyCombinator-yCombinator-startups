import { useEffect, useRef, useState } from "react";
import { apiUrl, fmtInt, useApi, useDebounced, type Company, type CompanyPage, type Params } from "../api";
import { DataTable, type Column } from "../charts/DataTable";
import { Chips, Field, Radios, Section, Switch } from "../components/controls";
import { HiringAnalysis } from "../components/PortfolioAnalysis";

const SORTS = {
  "YC top company, then team size": "top",
  "Team size": "team",
  "Newest batch": "newest",
} as const;
type SortLabel = keyof typeof SORTS;
const SORT_LABELS = Object.keys(SORTS) as SortLabel[];

const PAGE = 25;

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
  const [hiringOnly, setHiringOnly] = useState(false);
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [sizes, setSizes] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortLabel>(SORT_LABELS[0]);
  const [moreColumns, setMoreColumns] = useState(false);
  const q = useDebounced(query.trim());

  // everything except the page offset; a change here goes back to page 1
  const base = apiUrl("/api/companies", {
    ...filters,
    hiring: hiringOnly,
    remote: remoteOnly,
    team_size: sizes,
    q,
    sort: SORTS[sort],
    limit: PAGE,
  });

  // the page number belongs to one query; a new query starts at page 0
  const [paging, setPaging] = useState({ base, page: 0 });
  const page = paging.base === base ? paging.page : 0;
  const { data, error, loading } = useApi<CompanyPage>(`${base}&offset=${page * PAGE}`);

  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const tableRef = useRef<HTMLDivElement>(null);

  // step from the latest page (not the last rendered one) so held-down / rapid keys keep going
  const step = (delta: number) => {
    setPaging((cur) => {
      const from = cur.base === base ? cur.page : 0;
      const to = Math.min(pages - 1, Math.max(0, from + delta));
      return to === from ? cur : { base, page: to };
    });
    // turning the page from the bottom pager: bring the top of the table back into view
    const top = tableRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) window.scrollBy({ top: top - 96 });
  };

  // ← / → turn pages, except while typing or using a control that owns the arrow keys
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const el = e.target as HTMLElement;
      if (el.closest("input, select, textarea, [contenteditable]")) return;
      e.preventDefault();
      step(e.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const pager = data && total > PAGE && (
    <Pager page={page} pages={pages} total={total} onStep={step} busy={loading} />
  );

  return (
    <section>
      <Section kicker="Company explorer" title="Explore the companies behind the patterns" />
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
      <details className="caption">
        <summary>Startup flags &amp; available columns</summary>
        <p>
          <strong>Signals:</strong> Top co. = YC’s top-company flag; Growth = the directory’s Growth stage;
          Hiring = marked as hiring in the dataset. Flags reflect the 7 May 2026 snapshot, not live updates.
        </p>
        <p>
          <strong>More columns:</strong> Subindustry, Stage (Early or Growth), Status (Active, Acquired,
          Inactive or Public), and Remote (the dataset’s remote flag).
        </p>
        <p>
          <strong>Other dataset flags:</strong> SF Bay Area, United States, and nonprofit.
          Analysis also derives AI-focused from tags, successful from Acquired/Public status,
          and failed from Inactive status. These are not additional table badges.
        </p>
        <p>
          <strong>Other source columns:</strong> ID, slug, batch year, batch season, era, outcome,
          team-size bucket, industry hierarchy, tags, city, region, country, geographic regions,
          company age, launch date, and long description. These are not exposed by the More columns switch.
        </p>
      </details>
      {error && <p className="empty">Couldn't load companies: {error}</p>}
      {data && (
        <div ref={tableRef}>
          <div className="table-head">
            <p className="caption">{fmtInt(total)} companies</p>
            {pager}
          </div>
          <div className={loading ? "is-stale" : undefined}>
            <DataTable columns={moreColumns ? [...BASE_COLUMNS, ...EXTRA_COLUMNS] : BASE_COLUMNS} rows={data.items} />
          </div>
          {pager && <div className="table-foot">{pager}</div>}
        </div>
      )}
      <HiringAnalysis filters={filters} />
    </section>
  );
}

function Pager({
  page,
  pages,
  total,
  onStep,
  busy,
}: {
  page: number;
  pages: number;
  total: number;
  onStep: (delta: number) => void;
  busy: boolean;
}) {
  const first = page * PAGE + 1;
  const last = Math.min(total, (page + 1) * PAGE);
  return (
    <nav className="pager" aria-label="Pages of companies">
      <button type="button" className="pager-btn" onClick={() => onStep(-1)} disabled={page === 0} aria-label="Previous page">
        ←
      </button>
      <span className="pager-status" aria-live="polite" aria-busy={busy}>
        {fmtInt(first)}–{fmtInt(last)} of {fmtInt(total)}
        <span className="pager-page">
          {" "}
          · page {page + 1} of {fmtInt(pages)}
        </span>
      </span>
      <button
        type="button"
        className="pager-btn"
        onClick={() => onStep(1)}
        disabled={page >= pages - 1}
        aria-label="Next page"
      >
        →
      </button>
    </nav>
  );
}
