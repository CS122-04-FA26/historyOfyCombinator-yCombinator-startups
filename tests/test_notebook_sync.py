"""Check the notebook's independent calculations against dashboard metrics.

Execute the original analysis cells (with display suppressed), not copied formulas,
so edits to either the notebook or backend cannot silently drift apart.
"""
import json
from pathlib import Path

import matplotlib

matplotlib.use('Agg')
import matplotlib.pyplot as plt
import IPython.display


def test_original_notebook_matches_dashboard(monkeypatch):
    root = Path(__file__).resolve().parents[1]
    monkeypatch.chdir(root)
    monkeypatch.setattr(IPython.display, 'display', lambda *args, **kwargs: None)
    monkeypatch.setattr(plt, 'show', lambda: plt.close('all'))
    notebook = json.loads((root / 'notebooks/project_analysis.ipynb').read_text())
    namespace = {'__name__': '__notebook_test__'}
    # Original data loading, cleaning, definitions, and independently computed tables.
    for index in [1, 2, 4, 13, 14, 15, 23, 25, 27, 29, 31, 33]:
        source = ''.join(notebook['cells'][index]['source'])
        exec(compile(source, f'project_analysis.ipynb:cell{index}', 'exec'), namespace)
    sync_cell = next(c for c in notebook['cells'] if c.get('id') == 'dashboard-sync-data')
    exec(compile(''.join(sync_cell['source']), 'project_analysis.ipynb:dashboard-sync-data', 'exec'), namespace)
    assert namespace['shared_metrics']['companies'] == len(namespace['df'])
    plt.close('all')
