# History of Y Combinator

CS122 project. What factors are indicators of a successful Y Combinator startup?

Team: Tiffany Tran, Abhiram Segu

## Dataset

Y Combinator Startups Full Directory 2005-2026, from Kaggle:
https://www.kaggle.com/datasets/alibekmamyrbay/y-combinator-startups-full-directory-20052026

5,884 companies, 31 columns, one CSV. The CSV is not committed. Download it with the steps below.

**License and attribution.** The dataset is by `alibekmamyrbay` on Kaggle and licensed
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). `web/public/data/companies.json`
is an adapted version (derived columns added, the Y Combinator row removed) and is shared under
the same CC BY-SA 4.0 license. The code in this repo is under the repo's LICENSE file.

## Setup

Create the virtual environment:

```
python3 -m venv .venv
```

Install the dependencies:

```
.venv/bin/pip install -r requirements.txt
```

Log in to Kaggle once. Copy `.env.example` to `.env` and fill in your Kaggle username and API key from https://www.kaggle.com/settings.

```
cp .env.example .env
```

Download the data into `data/`, then load it into SQLite (`data/yc_startups.db`):

```
.venv/bin/python setup/download_data.py
.venv/bin/python setup/load_db.py
```

## Web dashboard (React)

The main dashboard is a static React app in `web/`. Python exports the data to one JSON file,
and the browser does all the filtering, so there is no backend.

Export the data (re-run whenever the dataset or `src/yc_data.py` changes):

```
.venv/bin/python src/export_web_data.py
```

Run it locally (needs Node 20+):

```
cd web
npm install
npm run dev
```

Build for production with `npm run build` (output in `web/dist/`). To deploy on Vercel, import
the repo and set the Root Directory to `web`; Vercel detects Vite and needs no other settings.

Three tabs: Help wanted (find companies to join: hiring, remote, team size, search), Who makes
it (outcome rates by industry, location, team size, etc., limited to batches old enough for
outcomes to have played out), and The long view (trends over batch years).

## Streamlit dashboard (older version)

The original Python version still runs and shows the same numbers:

```
.venv/bin/streamlit run src/main.py
```

## Layout

- `data/` downloaded CSV and SQLite db, ignored by git
- `notebooks/` exploratory analysis
- `setup/download_data.py` pulls the Kaggle dataset into `data/`
- `setup/load_db.py` loads the CSV into `data/yc_startups.db`
- `src/yc_data.py` loads the db and adds derived columns (shared by both dashboards)
- `src/export_web_data.py` writes `web/public/data/companies.json` for the React app
- `web/` React dashboard: `src/views/` one file per tab, `src/charts/` SVG chart components,
  `src/data.ts` types and filtering, `src/theme.ts` + `src/styles.css` the look
- `src/main.py`, `src/theme.py`, `src/style.css`, `.streamlit/` Streamlit dashboard
- `docs/react-migration-plan.md` design spec and migration notes
