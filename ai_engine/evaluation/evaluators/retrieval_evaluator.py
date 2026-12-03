"""
Retrieval Evaluator chuẩn IR:
Tính Recall@K, Precision@K, MRR và nDCG@K trên cả 2 collection cố định
(`scam_domain_kb` và `finance_rules_kb`) với tách bạch `dev` / `test` split.
"""
import json
import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence

from core.config import settings
from core.vector_store import FixedDomainVectorStore

DATASETS_DIR = Path(__file__).resolve().parent.parent / "datasets"


def recall_at_k(retrieved_codes: Sequence[str], relevant_codes: Sequence[str], k: int = 5) -> float:
    rel = set(relevant_codes)
    if not rel:
        return 1.0
    top = set(retrieved_codes[:k])
    return len(top & rel) / len(rel)


def hit_at_k(retrieved_codes: Sequence[str], relevant_codes: Sequence[str], k: int = 5) -> float:
    rel = set(relevant_codes)
    if not rel:
        return 1.0
    return 1.0 if (set(retrieved_codes[:k]) & rel) else 0.0


def precision_at_k(retrieved_codes: Sequence[str], relevant_codes: Sequence[str], k: int = 5) -> float:
    rel = set(relevant_codes)
    top = list(retrieved_codes[:k])
    if not top:
        return 0.0
    return sum(1 for code in top if code in rel) / len(top)


def reciprocal_rank(retrieved_codes: Sequence[str], relevant_codes: Sequence[str]) -> float:
    rel = set(relevant_codes)
    for idx, code in enumerate(retrieved_codes, start=1):
        if code in rel:
            return 1.0 / idx
    return 0.0


def ndcg_at_k(retrieved_codes: Sequence[str], relevant_codes: Sequence[str], k: int = 5) -> float:
    rel = set(relevant_codes)
    if not rel:
        return 1.0
    dcg = 0.0
    for idx, code in enumerate(retrieved_codes[:k], start=1):
        if code in rel:
            dcg += 1.0 / math.log2(idx + 1)
    ideal_hits = min(len(rel), k)
    idcg = sum(1.0 / math.log2(idx + 1) for idx in range(1, ideal_hits + 1))
    return dcg / idcg if idcg > 0 else 0.0


def load_retrieval_queries() -> List[Dict[str, Any]]:
    """Tập hợp toàn bộ câu truy vấn có `relevant_chunk_ids` từ 4 bộ dataset nghiệp vụ."""
    queries: List[Dict[str, Any]] = []

    scam_data = json.loads((DATASETS_DIR / "scam" / "scam_eval_v1.json").read_text(encoding="utf-8"))
    for case in scam_data["cases"]:
        if case.get("relevant_chunk_ids"):
            queries.append({
                "id": case["id"],
                "split": case["split"],
                "collection": settings.scam_collection_name,
                "domain": "scam",
                "query": case["input"],
                "relevant_codes": case["relevant_chunk_ids"],
            })

    inc_data = json.loads((DATASETS_DIR / "incident" / "incident_eval_v1.json").read_text(encoding="utf-8"))
    for case in inc_data["cases"]:
        if case.get("relevant_chunk_ids"):
            queries.append({
                "id": case["id"],
                "split": case["split"],
                "collection": settings.scam_collection_name,
                "domain": "scam",
                "query": case["query"],
                "relevant_codes": case["relevant_chunk_ids"],
            })

    contract_data = json.loads((DATASETS_DIR / "contract" / "contract_eval_v1.json").read_text(encoding="utf-8"))
    for case in contract_data["cases"]:
        if case.get("relevant_chunk_ids"):
            queries.append({
                "id": case["id"],
                "split": case["split"],
                "collection": settings.finance_collection_name,
                "domain": "finance",
                "query": f"{case['doc_name']} {case['text']}",
                "relevant_codes": case["relevant_chunk_ids"],
            })

    adv_data = json.loads((DATASETS_DIR / "advisor" / "advisor_eval_v1.json").read_text(encoding="utf-8"))
    for case in adv_data["cases"]:
        if case.get("relevant_chunk_ids"):
            act = case["action"]
            queries.append({
                "id": case["id"],
                "split": case["split"],
                "collection": settings.finance_collection_name,
                "domain": "finance",
                "query": f"{act.get('proposed_action', '')} {act.get('description', '')} DTI ngân sách quỹ dự phòng khẩu vị rủi ro",
                "relevant_codes": case["relevant_chunk_ids"],
            })

    return queries


def _aggregate(rows: List[Dict[str, Any]]) -> Dict[str, Any]:
    if not rows:
        return {"count": 0, "hit_at_5": 0.0, "recall_at_5": 0.0, "precision_at_5": 0.0, "mrr": 0.0, "ndcg_at_5": 0.0}
    n = len(rows)
    return {
        "count": n,
        "hit_at_5": round(sum(r["hit_at_5"] for r in rows) / n, 4),
        "recall_at_5": round(sum(r["recall_at_5"] for r in rows) / n, 4),
        "precision_at_5": round(sum(r["precision_at_5"] for r in rows) / n, 4),
        "mrr": round(sum(r["mrr"] for r in rows) / n, 4),
        "ndcg_at_5": round(sum(r["ndcg_at_5"] for r in rows) / n, 4),
    }


def evaluate_retrieval(
    store: FixedDomainVectorStore,
    k: int = 5,
    strategy: Optional[str] = None,
) -> Dict[str, Any]:
    store.ensure_ready()
    queries = load_retrieval_queries()
    per_query: List[Dict[str, Any]] = []
    failures: List[Dict[str, Any]] = []

    for item in queries:
        if strategy and hasattr(store, "search_with_strategy"):
            hits = store.search_with_strategy(item["collection"], item["query"], top_k=k, strategy=strategy)
        else:
            hits = store.search(item["collection"], item["query"], top_k=k)
        got_codes = [h.code for h in hits]
        rel_codes = item["relevant_codes"]

        h5 = hit_at_k(got_codes, rel_codes, k=k)
        r5 = recall_at_k(got_codes, rel_codes, k=k)
        p5 = precision_at_k(got_codes, rel_codes, k=k)
        mrr = reciprocal_rank(got_codes, rel_codes)
        ndcg = ndcg_at_k(got_codes, rel_codes, k=k)

        row = {
            "id": item["id"],
            "split": item["split"],
            "domain": item["domain"],
            "expected": rel_codes,
            "retrieved": got_codes,
            "hit_at_5": h5,
            "recall_at_5": round(r5, 4),
            "precision_at_5": round(p5, 4),
            "mrr": round(mrr, 4),
            "ndcg_at_5": round(ndcg, 4),
        }
        per_query.append(row)
        if h5 == 0.0:
            failures.append(row)

    return {
        "backend": store.backend,
        "strategy": strategy or getattr(store, "default_strategy", "baseline"),
        "top_k": k,
        "overall": _aggregate(per_query),
        "by_domain": {
            "scam": _aggregate([r for r in per_query if r["domain"] == "scam"]),
            "finance": _aggregate([r for r in per_query if r["domain"] == "finance"]),
        },
        "by_split": {
            "dev": _aggregate([r for r in per_query if r["split"] == "dev"]),
            "test": _aggregate([r for r in per_query if r["split"] == "test"]),
        },
        "failure_count": len(failures),
        "failures": failures,
    }
