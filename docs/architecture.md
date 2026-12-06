# Current architecture

The dashboard is a React + TypeScript frontend (`web/`) backed by FastAPI
(`api/index.py`). Vite proxies `/api` to port 8123 locally; Vercel builds the
frontend and routes API requests to the Python function. See [README](../README.md)
for setup and run commands. There is no Streamlit app or static JSON export step.

## Data flow

1. `setup/download_data.py` downloads the version pinned by `KAGGLE_DATASET` in
   `src/yc_data.py` into `data/`. `setup/load_db.py` loads the CSV into SQLite.
2. `src/yc_data.py::read_raw` prefers the SQLite database, then a local CSV, then
   downloads the same pinned Kaggle version (using `/tmp` for the Vercel cache).
   Existing local files take precedence; pinning does not replace them automatically.
3. `clean_companies` normalizes IDs/grouping labels and outcomes, rejects missing
   required fields and invalid/inconsistent batches, and keeps one row per ID.
   It returns a copy and never modifies the source database. The notebook, dashboard
   loader, success metrics, and notebook metrics all use this function.
4. `load_companies` adds derived columns. FastAPI caches this dataset in memory;
   restart the server after replacing local data. Sidebar filters select subsets
   before endpoint-specific aggregations.
5. `web/src/api.ts` defines the frontend API contracts and request hooks. Views and
   `components/PortfolioAnalysis.tsx` render API results rather than aggregate raw data.

## Statistics and definitions

`src/analysis.py` shares population preparation, age standardization, and missing-data
coverage between the success detail and three-category outcome analyses.

- `/api/meta`, `/api/summary`, `/api/companies`: metadata, headline counts, explorer.
- `/api/outcomes`, `/api/trends`: acquired-or-public success, active, and inactive outcomes and yearly trends.
- `/api/notebook`: `src/notebook_stats.py` computes age, age-adjusted industry,
  geography, current team size, active-company hiring, and AI metrics.
- `/api/success`: `src/success_stats.py` computes acquired-or-public success detail.
  `/api/acquisitions` remains a legacy URL alias with the same response.
- `/api/tags`: `src/tag_stats.py` counts trimmed tags per company after merging
  `AI` into `Artificial Intelligence`. `src/yc_data.py::normalize_tags` provides the
  same per-company deduplication to the loader and notebook metrics.

All success metrics count **acquired or public**. `clean_companies` maps company
status to three disjoint outcomes: Successful (Acquired/Public), Surviving (Active),
and Failed (Inactive). API `successful` fields include acquired and public companies;
public companies are not counted again in a separate chart segment. Keep labels and tests aligned. Mature cohorts are at least five calendar years past their YC
batch at the fixed snapshot year. Current headcount, location, tags, and hiring
flags are descriptive measurements, not validated pre-outcome predictors.

## Validation

`notebooks/project_analysis.ipynb` uses the shared cleaner, independently computes
its original descriptive tables, and checks them against dashboard statistics.
`tests/test_notebook_sync.py` executes the relevant analysis cells to catch drift.
Other tests cover API values, filtering, missingness, cleaning, and metric definitions.
Run `.venv/bin/pytest` and `cd web && npm run build` before publishing changes.

The maintained setup, endpoint reference, code map, and troubleshooting guide are
in [README](../README.md). Obsolete migration instructions are available in Git history.
