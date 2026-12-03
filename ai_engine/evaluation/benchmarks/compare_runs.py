"""
So sánh hai báo cáo benchmark (Baseline vs Run mới) để phát hiện Regression trước khi release.
Cách chạy:
  python ai_engine/evaluation/benchmarks/compare_runs.py reports/baseline_retrieval.json reports/hybrid_retrieval.json
"""
import json
import sys
from pathlib import Path


def compare_retrieval_reports(path_a: Path, path_b: Path) -> None:
    a = json.loads(path_a.read_text(encoding="utf-8"))
    b = json.loads(path_b.read_text(encoding="utf-8"))
    oa, ob = a["overall"], b["overall"]
    print(f"Comparing `{a.get('strategy', 'A')}` vs `{b.get('strategy', 'B')}`:")
    for metric in ("hit_at_5", "recall_at_5", "precision_at_5", "mrr", "ndcg_at_5"):
        va, vb = float(oa[metric]), float(ob[metric])
        delta = vb - va
        sign = "+" if delta >= 0 else ""
        print(f"  - {metric:14s}: {va:.4f} -> {vb:.4f} ({sign}{delta:.4f})")
    print(f"  - failures      : {a['failure_count']} -> {b['failure_count']}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print("Usage: python compare_runs.py <report_a.json> <report_b.json>")
        sys.exit(1)
    compare_retrieval_reports(Path(sys.argv[1]), Path(sys.argv[2]))
