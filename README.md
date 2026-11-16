# History of Y Combinator

CS122 project. What factors are indicators of a successful Y Combinator startup?

Team: Tiffany Tran, Abhiram Segu

## Dataset

Y Combinator Startups Full Directory 2005-2026, from Kaggle:
https://www.kaggle.com/datasets/alibekmamyrbay/y-combinator-startups-full-directory-20052026

5,884 companies, 31 columns, one CSV. The CSV is not committed. Download it with the steps below.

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

## Dashboard

```
.venv/bin/streamlit run src/main.py
```

Three tabs: find companies (hiring, location, team size, search), what predicts success
(outcome rates by industry, location, team size, etc., limited to batches old enough for
outcomes to have played out), and trends over batch years.

## Layout

- `data/` downloaded CSV and SQLite db, ignored by git
- `notebooks/` exploratory analysis
- `src/main.py` Streamlit dashboard; `src/yc_data.py` loads the db and adds derived columns; `src/style.css` and `.streamlit/config.toml` hold the theme
- `setup/download_data.py` pulls the Kaggle dataset into `data/`
- `setup/load_db.py` loads the CSV into `data/yc_startups.db`
