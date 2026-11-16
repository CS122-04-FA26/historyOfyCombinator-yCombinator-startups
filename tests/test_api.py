"""API tests. Expected numbers were cross-checked against the Streamlit dashboard and pandas.

Run from the repo root: .venv/bin/pytest
"""
from fastapi.testclient import TestClient

from api.index import app

client = TestClient(app)


def get(path, **params):
    res = client.get(path, params=params)
    assert res.status_code == 200, res.text
    return res.json()


def test_meta():
    m = get("/api/meta")
    assert m["total_companies"] == 5883  # the "Y Combinator" row with no batch is dropped
    assert m["batches"] == 48
    assert (m["year_min"], m["year_max"]) == (2005, 2026)
    assert "Fintech" in m["industries"]
    assert [d["id"] for d in m["dimensions"]][0] == "industry"


def test_summary_unfiltered():
    s = get("/api/summary")
    assert s["companies"] == 5883
    assert round(s["pct_successful"]) == 14
    assert round(s["pct_failed"]) == 18
    assert s["hiring"] == 1458


def test_summary_filters():
    s = get("/api/summary", industry="Fintech")
    assert s["companies"] == 622
    assert round(s["pct_successful"]) == 13

    several = get("/api/summary", industry=["Fintech", "Healthcare"])
    assert several["companies"] == 622 + get("/api/summary", industry="Healthcare")["companies"]

    years = get("/api/summary", year_min=2015, year_max=2026)
    assert years["companies"] == 5172

    us, abroad = get("/api/summary", region="United States"), get("/api/summary", region="Outside US")
    assert us["companies"] + abroad["companies"] == 5883


def test_summary_empty():
    s = get("/api/summary", year_min=2030)
    assert s == {"companies": 0, "pct_successful": None, "pct_failed": None, "hiring": 0}


def test_companies_default_sort_and_paging():
    page = get("/api/companies", hiring=True)
    assert page["total"] == 1458
    assert [c["name"] for c in page["items"][:3]] == ["DoorDash", "Stripe", "EquipmentShare"]
    assert len(page["items"]) == 50

    nxt = get("/api/companies", hiring=True, offset=50)
    assert nxt["items"][0]["id"] not in {c["id"] for c in page["items"]}


def test_companies_search_and_size():
    page = get("/api/companies", q="stripe")
    assert any(c["name"] == "Stripe" for c in page["items"])

    small = get("/api/companies", team_size=["1-5"], limit=200)
    assert all(c["teamSize"] is None or c["teamSize"] <= 5 for c in small["items"])


def test_companies_rejects_bad_params():
    assert client.get("/api/companies", params={"sort": "nope"}).status_code == 422
    assert client.get("/api/companies", params={"limit": 0}).status_code == 422


def test_outcomes_by_industry():
    o = get("/api/outcomes", dimension="industry", min_age=5, min_n=20)
    assert o["companies"] == 3203
    assert o["newest_batch_year"] == 2021
    rows = {r["group"]: r for r in o["rows"]}
    assert len(rows) == 8
    assert o["rows"][0]["group"] == "B2B"
    assert (rows["B2B"]["successful"], rows["B2B"]["n"]) == (25.5, 1366)
    assert rows["Consumer"]["failed"] == 44.5
    assert rows["Healthcare"]["successful"] == 12.6


def test_outcomes_boolean_dimension_reads_yes_no():
    o = get("/api/outcomes", dimension="ai_focused")
    assert {r["group"] for r in o["rows"]} <= {"Yes", "No"}


def test_outcomes_unknown_dimension():
    assert client.get("/api/outcomes", params={"dimension": "nope"}).status_code == 422


def test_trends():
    t = get("/api/trends")
    years = [y["year"] for y in t["outcomes_by_year"]]
    assert years == sorted(years) and years[0] == 2005 and years[-1] == 2026
    assert sum(y["successful"] + y["surviving"] + y["failed"] for y in t["outcomes_by_year"]) == 5883

    for row in t["industry_share"]:
        assert abs(sum(row["shares"].values()) - 100) < 0.5

    ai = {r["year"]: r["pct_ai"] for r in t["ai_share"]}
    assert ai[2025] == 78.0  # among tagged companies only
