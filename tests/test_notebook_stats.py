"""Notebook metrics: definitions, missingness, filtering and notebook parity."""
import pandas as pd
from fastapi.testclient import TestClient

from api.index import app, companies
from src.notebook_stats import notebook_results

client = TestClient(app)


def test_notebook_api_and_filters():
    for params in [{}, {'industry': 'Fintech', 'year_min': 2018}, {'region': 'Outside US'}]:
        response = client.get('/api/notebook', params=params)
        assert response.status_code == 200
        result = response.json()
        df = companies()
        if 'industry' in params:
            df = df[df['industry'].eq('Fintech') & df['batch_year'].ge(2018)]
        if 'region' in params:
            df = df[~df['in_us']]
        for dimension in ['age', 'industry', 'country', 'team_size']:
            assert all(set(row) == {'group', 'n', 'successes', 'active', 'failures', 'public', 'rate', 'adjusted_rate'}
                       for row in result[dimension])
        assert result['companies'] == len(df)
        assert result['mature_companies'] == int(df['batch_year'].le(2021).sum())
        assert sum(r['successes'] for r in result['age']) == int(df['outcome'].eq('Successful').sum())
        assert sum(r['n'] for r in result['ai']) == len(df)
        assert sum(r['n'] for r in result['country']) + result['unknown_country'] + result['small_country_companies'] == result['mature_companies']
        assert sum(r['n'] for r in result['team_size']) + result['unknown_team_size'] == result['mature_companies']
        assert sum(r['n'] for r in result['hiring']) + result['active_unknown_size'] == int(df['status'].eq('Active').sum())
    empty = client.get('/api/notebook', params={'year_min': 2030}).json()
    assert empty['companies'] == 0
    assert all(empty[k] == [] for k in ['age', 'industry', 'country', 'team_size', 'hiring', 'ai'])


def test_definitions_and_missing_values():
    frame = pd.DataFrame({
        'id': range(1, 6), 'industry': ['B2B'] * 5,
        'outcome': ['Successful', 'Successful', 'Surviving', 'Surviving', 'Failed'],
        'status': ['Acquired', 'Public', 'Active', 'Active', 'Inactive'],
        'batch': ['Winter 2010'] * 5, 'batch_year': [2010] * 5,
        'country': ['USA', 'USA', None, '', 'USA'],
        'team_size': [500, 501, 0, 10, None],
        'is_hiring': [1, 1, 1, None, 0],
        'tags': [' AI ; SaaS ', '', None, 'Not AI', 'AI Assistant'],
    })
    before = frame.copy(deep=True)
    result = notebook_results(frame)
    pd.testing.assert_frame_equal(frame, before)
    assert result['age'][0]['successes'] == 1  # Public is separate, never successful.
    assert result['age'][0]['public'] == 1
    assert result['age'][0]['rate'] == 20
    for dimension in ['age', 'industry', 'country', 'team_size']:
        for row in result[dimension]:
            assert set(row) == {'group', 'n', 'successes', 'active', 'failures', 'public', 'rate', 'adjusted_rate'}
    assert result['unknown_country'] == 2
    assert result['unknown_team_size'] == 2
    assert [r['group'] for r in result['team_size']] == ['6–10', '101–500', '500+']
    assert result['hiring'] == [{'group': '6–10', 'n': 1, 'known': 0, 'hiring': 0, 'rate': None}]
    assert result['ai'][0] == {'year': 2010, 'n': 5, 'known': 3, 'missing': 2, 'ai': 2, 'rate': 200/3}


def test_adjustment_requires_band_coverage():
    frame = companies().copy()
    result = notebook_results(frame)
    mature = frame[frame['batch_year'].le(2021)].copy()
    mature['band'] = pd.cut(2026-mature['batch_year'], [4, 9, 14, float('inf')])
    weights = mature['band'].value_counts(normalize=True, sort=False)
    for row in result['industry']:
        cells = mature[mature['industry'].eq(row['group'])].groupby('band', observed=True)['is_successful'].agg(['size', 'mean']).reindex(weights.index)
        if cells['size'].ge(5).all():
            assert abs(row['adjusted_rate'] - float((cells['mean'] * weights).sum()*100)) < 1e-10
        else:
            assert row['adjusted_rate'] is None
