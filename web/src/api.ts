// Typed client for the FastAPI backend (api/index.py). Keep these types in sync with its models.
import { useEffect, useState } from "react";

export const OUTCOMES = ["Successful", "Surviving", "Failed", "Public"] as const;
export const OUTCOME_LABELS = { Successful: "Acquired", Surviving: "Active", Failed: "Inactive", Public: "Public" };
export type Outcome = (typeof OUTCOMES)[number];

export const REGIONS = ["Anywhere", "SF Bay Area", "United States", "Outside US"] as const;
export type Region = (typeof REGIONS)[number];

export interface Dimension {
  id: string;
  label: string;
  note: string | null;
}

export interface Meta {
  snapshot: string;
  total_companies: number;
  batches: number;
  year_min: number;
  year_max: number;
  industries: string[];
  team_buckets: string[];
  outcomes: Outcome[];
  industry_groups: string[];
  dimensions: Dimension[];
}

export interface Summary {
  companies: number;
  pct_successful: number | null;
  pct_failed: number | null;
  hiring: number;
}

export interface Company {
  id: number;
  name: string;
  batch: string;
  industry: string;
  subindustry: string;
  teamSize: number | null;
  location: string;
  stage: string;
  status: string;
  topCompany: boolean;
  isHiring: boolean;
  isRemote: boolean;
  oneLiner: string | null;
  website: string | null;
}

export interface CompanyPage {
  total: number;
  offset: number;
  items: Company[];
}

export interface OutcomeRow {
  group: string;
  n: number;
  successful: number;
  surviving: number;
  failed: number;
  public: number;
}

export interface Outcomes {
  companies: number;
  newest_batch_year: number;
  rows: OutcomeRow[];
}

export interface AcquisitionRow {
  group: string;
  n: number;
  acquired: number;
  rate: number;
  adjusted_rate: number | null;
}

export interface Acquisitions {
  snapshot: string;
  companies: number;
  acquired: number;
  rate: number | null;
  mature_companies: number;
  mature_acquired: number;
  mature_rate: number | null;
  newest_mature_year: number;
  age: AcquisitionRow[];
  industry: AcquisitionRow[];
  country: AcquisitionRow[];
  team_size: AcquisitionRow[];
  unknown_country: number;
  small_country_companies: number;
  unknown_team_size: number;
}

export interface TagDistribution {
  label: string;
  companies: number;
  tagged: number;
  distinct_tags: number;
  tags: { tag: string; count: number; pct: number }[];
}

export interface TagResults {
  all_time: TagDistribution;
  grouping: "year" | "era" | "batch";
  groups: TagDistribution[];
}

export interface NotebookOutcome {
  group: string; n: number; successes: number; active: number; failures: number; public: number;
  rate: number; adjusted_rate: number | null;
}

export interface NotebookResults {
  companies: number; mature_companies: number;
  age: NotebookOutcome[]; industry: NotebookOutcome[];
  country: NotebookOutcome[]; team_size: NotebookOutcome[];
  hiring: { group: string; n: number; known: number; hiring: number; rate: number | null }[];
  ai: { year: number; n: number; known: number; missing: number; ai: number; rate: number | null }[];
  unknown_country: number; small_country_companies: number; unknown_team_size: number;
  active_unknown_size: number; unknown_hiring: number;
}

export interface TopCompanyShare {
  cohort: string;
  year: number;
  companies: number;
  top_companies: number;
  pct_top: number;
}

export interface Trends {
  top_by_year: TopCompanyShare[];
  top_by_cohort: TopCompanyShare[];
  outcomes_by_year: { year: number; successful: number; surviving: number; failed: number; public: number }[];
  industry_share: { year: number; shares: Record<string, number> }[];
  ai_share: { year: number; pct_ai: number; tagged: number }[];
}

// ---- requests ----------------------------------------------------------------

export type Params = Record<string, string | number | boolean | string[] | undefined>;

export interface GlobalFilters {
  industries: string[];
  years: [number, number];
  region: Region;
}

export const filterParams = (f: GlobalFilters): Params => ({
  industry: f.industries,
  year_min: f.years[0],
  year_max: f.years[1],
  region: f.region,
});

export function apiUrl(path: string, params: Params = {}): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "" || value === false) continue;
    for (const v of Array.isArray(value) ? value : [value]) qs.append(key, String(v));
  }
  const s = qs.toString();
  return s ? `${path}?${s}` : path;
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} from ${url}`);
  return res.json();
}

/**
 * GET a URL and re-fetch whenever it changes. Cancels the stale request, and keeps showing the
 * previous data while the next response loads so charts don't flash empty.
 */
export function useApi<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!url) return;
    const ctrl = new AbortController();
    setLoading(true);
    fetchJson<T>(url, ctrl.signal).then(
      (d) => {
        setData(d);
        setError(null);
        setLoading(false);
      },
      (e: Error) => {
        if (e.name === "AbortError") return;
        setError(e.message);
        setLoading(false);
      },
    );
    return () => ctrl.abort();
  }, [url]);

  return { data, error, loading };
}

/** A value that only updates after it has stopped changing for `ms` (for search-as-you-type). */
export function useDebounced<T>(value: T, ms = 250): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

// ---- formatting ----------------------------------------------------------------

export const fmtInt = (x: number) => x.toLocaleString("en-US");
export const fmtPct = (x: number | null) => (x == null ? "–" : `${Math.round(x)}%`);
export const fmtShare = (x: number | null) => x == null ? "—" : `${x.toFixed(1)}%`;

export function toRoman(n: number): string {
  let out = "";
  for (const [v, s] of [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]] as const) {
    while (n >= v) {
      out += s;
      n -= v;
    }
  }
  return out;
}
