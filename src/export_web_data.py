"""Export the company table to JSON for the React dashboard in web/.

Run from anywhere after setup/load_db.py:  .venv/bin/python src/export_web_data.py
"""
import json
from pathlib import Path

import pandas as pd

from yc_data import ROOT, SNAPSHOT_YEAR, load_companies

OUT_PATH = ROOT / "web" / "public" / "data" / "companies.json"

# web/src/data.ts declares the matching Company type; keep the two in sync
COLUMNS = {
    "id": "id",
    "name": "name",
    "batch": "batch",
    "batch_year": "batchYear",
    "batch_season": "batchSeason",
    "batch_sort": "batchSort",
    "company_age": "age",
    "outcome": "outcome",
    "status": "status",
    "stage": "stage",
    "top_company": "topCompany",
    "team_size": "teamSize",
    "team_bucket": "teamBucket",
    "industry": "industry",
    "industry_group": "industryGroup",
    "subindustry_name": "subindustry",
    "tag_list": "tags",
    "is_ai": "isAi",
    "location": "location",
    "country": "country",
    "in_sf_bay": "inSfBay",
    "in_us": "inUs",
    "is_remote": "isRemote",
    "is_hiring": "isHiring",
    "one_liner": "oneLiner",
    "website": "website",
}


def clean(value):
    """JSON-safe scalars: NaN -> None, numpy types -> Python types."""
    if isinstance(value, list):
        return value
    if pd.isna(value):
        return None
    if hasattr(value, "item"):
        return value.item()
    return value


def main() -> None:
    df = load_companies()
    df["team_bucket"] = df["team_bucket"].astype(object)
    df["batch_sort"] = df["batch_sort"].astype(int)
    df["team_size"] = df["team_size"].astype("Int64")

    rows = [
        {key: clean(row[col]) for col, key in COLUMNS.items()}
        for row in df[list(COLUMNS)].to_dict("records")
    ]
    payload = {
        "snapshot": f"{SNAPSHOT_YEAR}-05-07",
        "companies": rows,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")))
    print(f"Wrote {len(rows):,} companies to {OUT_PATH} ({OUT_PATH.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
