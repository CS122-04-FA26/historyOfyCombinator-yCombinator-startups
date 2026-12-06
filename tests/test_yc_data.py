"""Shared cleaning contract and pinned setup download, without network access."""
import importlib.util
import sys
from pathlib import Path
from types import SimpleNamespace

import pandas as pd

from src.yc_data import KAGGLE_DATASET, clean_companies, load_companies, normalize_tags, read_raw


def test_cleaning_normalizes_rejects_and_deduplicates_without_mutation():
    frame = pd.DataFrame([
        [" 1 ", " B2B ", " SUCCESSFUL ", " Winter 2010 ", "2010"],
        [1, "Consumer", "Failed", "Winter 2010", 2010],  # duplicate after normalization
        [2, "B2B", "surviving", "Summer 2011", 2011],
        [3, "B2B", "Failed", "Winter 2010", 2011],  # mismatched year
        [4, "B2B", "Failed", "Autumn 2010", 2010],  # unknown season
        [5, " ", "Failed", "Winter 2010", 2010],
        [6, "B2B", "unknown", "Winter 2010", 2010],
        [None, "B2B", "Failed", "Winter 2010", 2010],
        [7, "B2B", "Failed", None, None],
        [8, "B2B", "Failed", "Winter 2010", "not a year"],
        [9, "B2B", "Failed", "Winter 2010", 2010.5],
    ], columns=["id", "industry", "outcome", "batch", "batch_year"])
    before = frame.copy(deep=True)
    result = clean_companies(frame)
    pd.testing.assert_frame_equal(frame, before)
    assert result["id"].tolist() == ["1", "2"]
    assert result["industry"].tolist() == ["B2B", "B2B"]
    assert result["outcome"].tolist() == ["Successful", "Surviving"]
    assert result["batch"].tolist() == ["Winter 2010", "Summer 2011"]
    assert result["batch_year"].tolist() == [2010, 2011]
    pd.testing.assert_frame_equal(clean_companies(result), result)  # safe to clean twice
    assert clean_companies(frame.iloc[:0]).empty


def test_cleaner_counts_public_and_acquired_as_success():
    frame = pd.DataFrame({
        'id': [1, 2, 3, 4], 'industry': ['B2B'] * 4,
        'batch': ['Winter 2010'] * 4, 'batch_year': [2010] * 4,
        'outcome': ['Successful', 'Successful', 'Surviving', 'Failed'],
        'status': ['Acquired', 'Public', 'Active', 'Inactive'],
    })
    before = frame.copy(deep=True)
    result = clean_companies(frame)
    assert result['outcome'].tolist() == ['Successful', 'Successful', 'Surviving', 'Failed']
    pd.testing.assert_frame_equal(clean_companies(result), result)
    pd.testing.assert_frame_equal(frame, before)


def test_normalize_tags_merges_only_the_ai_alias():
    assert normalize_tags(' AI ; Artificial Intelligence;AI;AI Assistant;Generative AI;SaaS ') == [
        'AI Assistant', 'Artificial Intelligence', 'Generative AI', 'SaaS',
    ]
    assert normalize_tags(None) == normalize_tags(pd.NA) == normalize_tags(' ; ') == []
    loaded = load_companies()
    assert not loaded['tag_list'].apply(lambda tags: 'AI' in tags).any()


def test_loader_uses_notebook_population():
    cleaned = clean_companies(read_raw())
    loaded = load_companies()
    assert len(cleaned) == len(loaded) == 5883
    for column in ["id", "industry", "outcome", "batch", "batch_year"]:
        pd.testing.assert_series_equal(cleaned[column], loaded[column])


def test_setup_download_uses_api_dataset_version(tmp_path, monkeypatch):
    path = Path(__file__).resolve().parents[1] / "setup/download_data.py"
    spec = importlib.util.spec_from_file_location("download_data_under_test", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    cache = tmp_path / "cache"
    cache.mkdir()
    (cache / "yc_companies_test.csv").write_text("id,name\n1,Example\n")
    calls = []

    def download(dataset):
        calls.append(dataset)
        return str(cache)

    monkeypatch.setitem(sys.modules, "kagglehub", SimpleNamespace(dataset_download=download))
    monkeypatch.setattr(module, "DATA_DIR", tmp_path / "data")
    monkeypatch.setattr(module, "ENV_FILE", tmp_path / "missing.env")
    module.main()
    assert calls == [KAGGLE_DATASET]
    assert KAGGLE_DATASET.endswith("/versions/1")
    assert (module.DATA_DIR / "yc_companies_test.csv").read_text() == (cache / "yc_companies_test.csv").read_text()
