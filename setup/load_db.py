"""Load the downloaded YC CSV in ./data into SQLite at data/yc_startups.db."""
import sqlite3
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
DB_PATH = DATA_DIR / "yc_startups.db"


def main() -> None:
    # the Kaggle file name carries a date, so take the newest one
    csvs = sorted(DATA_DIR.glob("yc_companies_*.csv"))
    if not csvs:
        raise SystemExit(f"No yc_companies_*.csv in {DATA_DIR}. Run setup/download_data.py first.")

    # load csv file into a pandas dataframe
    df = pd.read_csv(csvs[-1])

    # observe contents
    print(df.head())
    print(df.columns)
    print(df.shape)

    # place into sqlite database
    with sqlite3.connect(DB_PATH) as conn:
        df.to_sql("yc_companies", conn, if_exists="replace", index=False)
    print(f"Loaded {csvs[-1].name} into {DB_PATH}")


if __name__ == "__main__":
    main()
