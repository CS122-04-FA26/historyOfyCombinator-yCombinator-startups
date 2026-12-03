"""API tests. Expected numbers were verified directly in pandas.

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
    assert s["pct_successful"] == 13.2
    assert round(s["pct_failed"]) == 18
    assert s["hiring"] == 1458


def test_summary_filters():
    s = get("/api/summary", industry="Fintech")
    assert s["companies"] == 622
    assert s["pct_successful"] == 12.5

    several = get("/api/summary", industry=["Fintech", "Healthcare"])
    assert several["companies"] == 622 + get("/api/summary", industry="Healthcare")["companies"]

    years = get("/api/summary", year_min=2015, year_max=2026)
    assert years["companies"] == 5172

    us, abroad = get("/api/summary", region="United States"), get("/api/summary", region="Outside US")
    assert us["companies"] + abroad["companies"] == 5883


def test_success_definition_is_acquired_across_endpoints():
    for params in [{}, {'industry': 'Fintech'}, {'year_min': 2015}, {'region': 'Outside US'}]:
        summary = get('/api/summary', **params)
        acquisitions = get('/api/acquisitions', **params)
        stats = get('/api/notebook', **params)
        trends = get('/api/trends', **params)
        assert summary['pct_successful'] == acquisitions['rate']
        assert sum(r['successes'] for r in stats['age']) == acquisitions['acquired']
        assert sum(r['successful'] for r in trends['outcomes_by_year']) == acquisitions['acquired']
        for row in stats['age']:
            assert row['successes'] + row['active'] + row['failures'] + row['public'] == row['n']
    assert sum(r['public'] for r in get('/api/notebook')['age']) == 23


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
    assert (rows["B2B"]["successful"], rows["B2B"]["n"]) == (25.0, 1366)
    assert rows["Consumer"]["failed"] == 44.5
    assert rows["Healthcare"]["successful"] == 11.5
    assert all(abs(sum(r[k] for k in ['successful', 'surviving', 'failed', 'public']) - 100) < 0.3 for r in o['rows'])


def test_outcomes_boolean_dimension_reads_yes_no():
    o = get("/api/outcomes", dimension="ai_focused")
    assert {r["group"] for r in o["rows"]} <= {"Yes", "No"}


def test_subindustry_drilldown_preserves_full_paths():
    from api.index import companies

    result = get('/api/outcomes', dimension='subindustry', industry='Fintech', min_age=5, min_n=1)
    df = companies()
    expected = df[df['industry'].eq('Fintech') & df['batch_year'].le(2021)]
    counts = expected.groupby('subindustry').size()
    assert {r['group']: r['n'] for r in result['rows']} == counts.to_dict()
    assert all(r['group'] == 'Fintech' or r['group'].startswith('Fintech -> ') for r in result['rows'])
    for row in result['rows']:
        group = expected[expected['subindustry'].eq(row['group'])]
        assert row['successful'] == round(float(group['is_successful'].mean()) * 100, 1)


def test_outcomes_unknown_dimension():
    assert client.get("/api/outcomes", params={"dimension": "nope"}).status_code == 422


def test_acquisitions_report():
    result = get("/api/acquisitions")
    assert (result["companies"], result["acquired"], result["rate"]) == (5883, 778, 13.2)
    assert (result["mature_companies"], result["mature_acquired"], result["mature_rate"]) == (3203, 669, 20.9)
    assert [r["acquired"] for r in result["age"]] == [109, 314, 238, 117]
    industries = {r["group"]: r for r in result["industry"]}
    assert industries["B2B"] == {"group": "B2B", "n": 1366, "acquired": 342, "rate": 25.0, "adjusted_rate": 24.9}
    assert industries["Healthcare"]["adjusted_rate"] == 16.1
    assert industries["Industrials"]["adjusted_rate"] is None
    countries = {r["group"]: r for r in result["country"]}
    assert countries["USA"]["acquired"] == 549
    assert countries["USA"]["rate"] == 23.8
    assert sum(r["n"] for r in result["country"]) + result["unknown_country"] + result["small_country_companies"] == 3203
    assert sum(r["n"] for r in result["team_size"]) + result["unknown_team_size"] == 3203
    assert result["team_size"][2]["rate"] == 25.5


def test_acquisitions_filters_and_empty():
    result = get("/api/acquisitions", industry="B2B", year_max=2021)
    assert (result["companies"], result["acquired"]) == (1366, 342)
    assert result["industry"][0]["adjusted_rate"] == result["rate"]
    abroad = get("/api/acquisitions", region="Outside US")
    us = get("/api/acquisitions", region="United States")
    assert abroad["acquired"] + us["acquired"] == 778
    empty = get("/api/acquisitions", year_min=2030)
    assert empty["companies"] == 0
    assert empty["rate"] is None and empty["mature_rate"] is None
    assert all(empty[key] == [] for key in ["age", "industry", "country", "team_size"])
    young = get("/api/acquisitions", year_min=2025)
    assert young["companies"] > 0 and young["mature_companies"] == 0
    assert young["industry"] == []
    # A filtered call must not mutate the cached data used by other requests.
    assert get("/api/acquisitions")["acquired"] == 778


def test_acquisition_definition_and_size_boundaries():
    import pandas as pd
    from src.acquisition_stats import acquisition_results

    frame = pd.DataFrame({
        "id": [1, 2, 3, 4], "industry": ["B2B"] * 4,
        "outcome": ["Successful", "Successful", "Surviving", "Failed"],
        "status": ["Acquired", "Public", "Active", "Inactive"],
        "batch": ["Winter 2010"] * 4, "batch_year": [2010] * 4,
        "country": ["USA", "USA", None, ""], "team_size": [500, 501, None, 0],
    })
    result = acquisition_results(frame)
    assert result["acquired"] == 1 and result["rate"] == 25.0
    assert result["unknown_country"] == 2
    assert result["unknown_team_size"] == 2
    assert [r["group"] for r in result["team_size"]] == ["101–500", "500+"]
    assert "acquired" not in frame.columns


def test_trends():
    t = get("/api/trends")
    years = [y["year"] for y in t["outcomes_by_year"]]
    assert years == sorted(years) and years[0] == 2005 and years[-1] == 2026
    assert sum(y["successful"] + y["surviving"] + y["failed"] + y["public"] for y in t["outcomes_by_year"]) == 5883

    assert sum(y['successful'] for y in t['outcomes_by_year']) == 778
    assert sum(y['public'] for y in t['outcomes_by_year']) == 23
    for row in t["industry_share"]:
        assert abs(sum(row["shares"].values()) - 100) < 0.5

    ai = {r["year"]: r["pct_ai"] for r in t["ai_share"]}
    assert ai[2025] == 78.0  # among tagged companies only


def test_top_company_distribution():
    from api.index import companies

    for params in [{}, {"industry": "Fintech", "year_min": 2018}, {"region": "Outside US"}]:
        result = get("/api/trends", **params)
        df = companies()
        if "industry" in params:
            df = df[df["industry"].eq(params["industry"]) & df["batch_year"].ge(params["year_min"])]
        if "region" in params:
            df = df[~df["in_us"]]
        for key, column in [("top_by_year", "batch_year"), ("top_by_cohort", "batch")]:
            rows = result[key]
            assert sum(r["companies"] for r in rows) == len(df)
            assert sum(r["top_companies"] for r in rows) == int(df["top_company"].sum())
            assert [r["year"] for r in rows] == sorted(r["year"] for r in rows)
            assert len(rows) == df[column].nunique()
            for row in rows:
                group = df[df[column].astype(str).eq(row["cohort"])]
                assert row["companies"] == len(group)
                assert row["top_companies"] == int(group["top_company"].sum())
                assert row["pct_top"] == round(float(group["top_company"].mean()) * 100, 1)
    empty = get("/api/trends", year_min=2030)
    assert empty["top_by_year"] == empty["top_by_cohort"] == []
