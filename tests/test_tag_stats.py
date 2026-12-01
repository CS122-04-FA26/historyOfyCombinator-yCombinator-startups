from collections import Counter

import pandas as pd
from fastapi.testclient import TestClient

from api.index import app, companies
from src.tag_stats import tag_results

client = TestClient(app)


def test_tag_distribution():
    for grouping in ['year', 'era', 'batch']:
        response = client.get('/api/tags', params={'grouping': grouping})
        assert response.status_code == 200
        result = response.json()
        df = companies()
        counts = Counter(tag for tags in df['tags'].fillna('').str.split(';')
                         for tag in {'Artificial Intelligence' if t.strip() == 'AI' else t.strip()
                                     for t in tags if t.strip()})
        assert result['all_time']['companies'] == len(df)
        assert result['all_time']['distinct_tags'] == len(counts)
        assert {r['tag']: r['count'] for r in result['all_time']['tags']} == counts
        assert sum(g['companies'] for g in result['groups']) == len(df)
        assert all(len(g['tags']) == g['distinct_tags'] for g in result['groups'])
        assert 'AI' not in {r['tag'] for r in result['all_time']['tags']}
        for g in result['groups']:
            assert 'AI' not in {r['tag'] for r in g['tags']}
            assert g['tags'] == sorted(g['tags'], key=lambda r: (-r['count'], r['tag']))
            assert all(r['pct'] == round(100*r['count']/g['companies'], 1) for r in g['tags'])
        if grouping == 'era':
            unknown = next(g for g in result['groups'] if g['label'] == 'Unassigned era')
            assert unknown['companies'] == int(df['era'].isna().sum())


def test_tag_filters_and_empty():
    result = client.get('/api/tags', params={'industry': 'Fintech', 'year_min': 2025}).json()
    df = companies()
    assert result['all_time']['companies'] == int((df['industry'].eq('Fintech') & df['batch_year'].ge(2025)).sum())
    assert all(int(g['label']) >= 2025 for g in result['groups'])
    empty = client.get('/api/tags', params={'year_min': 2030}).json()
    assert empty['all_time']['tags'] == empty['groups'] == []
    assert client.get('/api/tags', params={'grouping': 'invalid'}).status_code == 422


def test_alias_normalization_deduplication_and_missing_tags():
    df = pd.DataFrame({'batch_sort': [20261, 20261, 20261], 'batch_year': [2026]*3,
                       'tags': [' AI ;AI;Artificial Intelligence;', 'AI', None],
                       'era': [None]*3})
    before = df.copy(deep=True)
    result = tag_results(df, 'era')
    pd.testing.assert_frame_equal(df, before)
    assert result['all_time']['tagged'] == 2
    expected = [{'tag': 'Artificial Intelligence', 'count': 2, 'pct': 66.7}]
    assert result['all_time']['tags'] == expected
    assert result['all_time']['distinct_tags'] == 1
    assert result['groups'][0]['tags'] == expected
    assert result['groups'][0]['label'] == 'Unassigned era'
