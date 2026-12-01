"""Descriptive acquisition-only results, shared by the dashboard API.

Age is calendar years since YC batch at the fixed dataset snapshot, not founding age.
"""
import pandas as pd

from .analysis import adjusted_industry_rates, analysis_population, coverage_counts
from .yc_data import SNAPSHOT_YEAR


def acquisition_results(data: pd.DataFrame) -> dict:
    df, mature = analysis_population(data, acquired_only=True)

    def rows(frame, group, minimum=1):
        grouped = frame.groupby(group, observed=True)["success"].agg(["size", "sum"])
        return [
            {"group": str(label), "n": int(r["size"]), "acquired": int(r["sum"]),
             "rate": round(100 * r["sum"] / r["size"], 1), "adjusted_rate": None}
            for label, r in grouped.iterrows() if r["size"] >= minimum
        ]

    industries = rows(mature, "industry", 50)
    adjusted = adjusted_industry_rates(mature)
    for row in industries:
        rate = adjusted.get(row["group"])
        row["adjusted_rate"] = round(float(rate), 1) if pd.notna(rate) else None
    industries.sort(key=lambda r: r["rate"], reverse=True)

    countries = sorted(rows(mature, "country", 40), key=lambda r: r["rate"], reverse=True)
    return {
        "snapshot": f"{SNAPSHOT_YEAR}-05-07",
        "companies": len(df), "acquired": int(df["success"].sum()),
        "rate": round(float(df["success"].mean() * 100), 1) if len(df) else None,
        "mature_companies": len(mature), "mature_acquired": int(mature["success"].sum()),
        "mature_rate": round(float(mature["success"].mean() * 100), 1) if len(mature) else None,
        "newest_mature_year": SNAPSHOT_YEAR - 5,
        "age": rows(df, "age_band"), "industry": industries, "country": countries,
        "team_size": rows(mature, "size_group"),
        **coverage_counts(mature, countries),
    }
