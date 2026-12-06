# History of Y Combinator

**Research question:** What factors are indicators/predictors of a successful startup?
Success means **acquired or public** throughout the notebook, dashboard, and API.
Active companies remain unresolved; inactive companies are failures.
These are descriptive associations, not validated predictions or causal effects.

CS122 project · Tiffany Tran and Abhiram Segu

## Requirements

- Python 3.10+ and `pip`.
- Node.js **20.19+ (20.x)** or **22.12+** (Vite's requirement), and npm.
- Internet access for the initial dependency and dataset downloads.

Commands below run from the repository root on macOS/Linux. On Windows, use
`.venv\Scripts\` in place of `.venv/bin/`.

## Setup

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/python setup/download_data.py
.venv/bin/python setup/load_db.py
cd web
npm ci
```

`requirements.txt` contains API runtime dependencies; `requirements-dev.txt` adds
the local server, tests, plotting, and notebook execution tools. `npm ci` installs
frontend dependencies from `web/package-lock.json`.

The public dataset needs no Kaggle account. `.env.example` documents optional
credentials; if needed, copy it to `.env`, which is ignored by Git.

## Run the app

Use two terminals, starting in the repository root:

**Backend**
```bash
.venv/bin/uvicorn api.index:app --reload --port 8123
```

**Frontend**
```bash
cd web
npm run dev
```

Open the URL Vite prints, usually **http://localhost:5173**. Vite proxies `/api`
to port 8123; interactive API documentation is at **http://127.0.0.1:8123/docs**.

| Tab | Content | Direct URL fragment |
| --- | --- | --- |
| Success factors | Interactive outcome comparisons; age, age-adjusted industry, country, and team-size analysis | `#who-makes-it` |
| Success detail | Acquired-or-public success rates by age, industry, country, and team size | `#success-detail` |
| Trends over time | Cohort outcomes, top-company shares, and industry mix | `#the-long-view` |
| AI & tags | AI concentration, selectable-tag trends, optional heatmap, and cohort/all-time rankings | `#tags` |
| Company explorer | Searchable, paginated companies, recruiting filters, and hiring by team size | `#help-wanted` |

Sidebar filters apply across tabs; **Reset filters** restores the full portfolio.
Tab selection is stored in the URL hash; filter selections are not encoded in the URL.
For subindustries, select an industry in the sidebar and choose
**Success factors → Compare by → Subindustry**. Company-table controls affect only
the explorer table, not the portfolio hiring chart beneath it.

## Data and statistical definitions

Source: [Y Combinator Startups Full Directory 2005–2026](https://www.kaggle.com/datasets/alibekmamyrbay/y-combinator-startups-full-directory-20052026),
by `alibekmamyrbay`. Dataset **version 1**, snapshot **2026-05-07**, contains 5,884
records and 31 columns. Cleaning leaves 5,883 companies, excluding YC's own entry.

- `src/yc_data.py::clean_companies` is shared by the notebook and dashboard. It
  normalizes IDs/labels and outcomes, rejects missing required fields and invalid
  or inconsistent batches, and deduplicates company IDs. Source files are unchanged.
- **Success** means `Acquired` or `Public`; **failure** means `Inactive`. Active
  companies remain unresolved. All companies remain in group denominators, and
  each company belongs to exactly one of the three outcome categories. API fields
  named `successful` and `pct_successful` include both acquired and public companies.
- **Mature** means at least five calendar years since the YC batch at the snapshot,
  not years since founding. Report industry comparisons require 50 mature companies;
  countries require 40. Industry age standardization uses the filtered mature
  population's 5–9, 10–14, and 15+ year mix, requiring at least five companies per
  represented age band. The interactive outcome chart has its own age/sample controls.
- Rates describe this fixed dataset, with company counts and minimum group sizes
  provided for context; they are not population estimates. Current headcount, location, tags, and hiring
  may reflect outcomes rather than predict them. There are no revenue or funding figures.
- **AI** and **Artificial Intelligence** are merged under **Artificial Intelligence**,
  counting each company once even if both tags occur. Other trimmed labels stay distinct.
  Tag shares use all companies in each group; multi-label shares need not sum to 100%.
  AI-concentration shares instead use companies with known tags.
- The tag trend selector uses the selected population's top 20 tags; each cohort's
  ranking has its own top 20. The year/era/batch dropdown sits beneath its cohort
  heading. **Show data** retains the full rankings. Missing eras are **Unassigned era**.

The loader prefers `data/yc_startups.db`, then a local `yc_companies_*.csv`, then a
Kaggle download pinned by `KAGGLE_DATASET` in `src/yc_data.py`. Both download paths
use that constant. Existing local files take precedence over downloads. After
changing CSV data, rerun `setup/load_db.py` and restart the backend to clear its
in-memory cache. Raw CSV/SQLite data is ignored by Git.

## Notebook and validation

`notebooks/project_analysis.ipynb` contains the analysis, saved tables and graphs,
and checks against the actual dashboard API. Open it in a notebook-capable editor,
select the repository's `.venv` Python environment, then **Restart Kernel and Run All**.
It runs from either the repository root or `notebooks/`. A notebook UI (such as VS Code's
Jupyter extension) is separate from the execution dependencies installed above.

```bash
# API values, filters, cleaning, tag normalization, and notebook/dashboard consistency
.venv/bin/pytest

# Type-check the frontend
cd web
npm run typecheck

# Type-check and generate the production bundle in web/dist/
npm run build
```

`tests/test_notebook_sync.py` executes the notebook's original analysis cells and
compares independently computed metrics with shared dashboard calculations. The
notebook's final cells additionally verify API parity when the whole notebook runs.

## Code map

| Path | Responsibility |
| --- | --- |
| `setup/download_data.py`, `setup/load_db.py` | Download the pinned CSV; load SQLite |
| `src/yc_data.py` | Loading, shared cleaning, tag normalization, derived columns, constants |
| `src/analysis.py` | Shared report populations, age adjustment, missing-data coverage |
| `src/success_stats.py` | Acquired-or-public success detail statistics |
| `src/notebook_stats.py` | Outcome, hiring, and AI statistics |
| `src/tag_stats.py` | Normalized tag counts and cohort distributions |
| `api/index.py` | FastAPI routes, global filters, response models, cached data |
| `web/src/api.ts` | Typed API contracts, request hooks, formatting |
| `web/src/views/`, `web/src/components/` | Tabs, shared analysis panels, filters, page layout |
| `web/src/charts/` | Responsive charts, tooltips, accessible data tables |
| `web/src/styles.css`, `web/src/theme.ts` | Layout, typography, surfaces, chart palette |
| `notebooks/project_analysis.ipynb`, `tests/` | Analysis reference and regression tests |
| `docs/architecture.md` | Data flow and implementation notes |
| `vercel.json` | Production build and routing |

### API

All data endpoints except `/api/meta` accept `industry` (repeatable), `year_min`,
`year_max`, and `region` (`Anywhere`, `SF Bay Area`, `United States`, `Outside US`).
See `/docs` for response schemas, defaults, and parameter limits.

| Endpoint | Purpose / additional controls |
| --- | --- |
| `/api/meta` | Dataset metadata and available filter/dimension values |
| `/api/summary` | Portfolio counts and headline rates |
| `/api/companies` | Explorer; `q`, `hiring`, `remote`, repeatable `team_size`, `sort`, `offset`, `limit` |
| `/api/outcomes` | Interactive comparisons; `dimension`, `min_age`, `min_n` |
| `/api/trends` | Yearly outcomes, industry/AI shares, top-company shares |
| `/api/success` | Acquired-or-public success detail statistics |
| `/api/notebook` | Notebook-backed outcome, hiring, and AI statistics |
| `/api/tags` | Full tag distributions; `grouping=year`, `era`, or `batch` |

When changing statistical definitions, update the shared Python modules, notebook
explanations/results, frontend labels/contracts, and regression tests together.
Keep `web/src/api.ts` aligned with `api/index.py` response models.
The old `#acquisition-results` link redirects to Success detail; `/api/acquisitions`
is a legacy alias of `/api/success` and returns the same `successful` fields.
Exported Markdown/Word reports in `docs/` are snapshots, not live outputs; regenerate
and review them after changing definitions or notebook results.

## Deploy and troubleshoot

Import the repository into Vercel with the **repository root** as Root Directory.
`vercel.json` runs `npm ci` and the frontend build in `web/`, serves `web/dist/`,
and routes API requests to the Python function. On a cold start without local data,
the function downloads the pinned dataset to `/tmp` and caches the loaded frame in
memory. Cold starts require network access and may be slower than subsequent requests.

- **Cannot reach API / proxy error:** start the backend on port 8123 and check `/docs`.
- **No companies:** reset sidebar filters; for comparisons, lower age/sample thresholds.
- **Changes to data not visible:** reload SQLite from the intended CSV and restart the backend.
- **Notebook imports fail:** select the project's `.venv` and start from the repo or notebook folder.
- **Vite rejects Node:** use a Node version meeting the requirements above.

## License and attribution

Data and adapted API/notebook data are licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/),
with attribution to `alibekmamyrbay` on Kaggle. Adaptations include cleaning, derived
columns, tag normalization, and aggregations. Adapted data is shared under the same
license. Project code is covered by [LICENSE](LICENSE).
