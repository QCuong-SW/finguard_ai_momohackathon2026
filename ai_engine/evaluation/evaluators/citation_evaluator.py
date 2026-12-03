"""
Citation & Legal Grounding Evaluator:
Kiểm chứng bằng code xác định xem mọi citation mà pipeline AI trả ra có thực sự
tồn tại trong 85 chunks KB cố định hay không, có gắn nguồn URL chính thống không,
và có chặn được 100% mã luật bịa đặt hay không.
"""
import json
from pathlib import Path
from typing import Any, Dict, List

from core.guardrails import validate_and_filter_citations
from core.vector_store import vector_store

DATASETS_DIR = Path(__file__).resolve().parent.parent / "datasets"


def evaluate_citations() -> Dict[str, Any]:
    kb_map = vector_store.get_all_valid_codes()
    total_chunks = len(kb_map)
    chunks_with_urls = sum(1 for c in kb_map.values() if c.source_urls)

    # 1. Kiểm thử dương tính: mọi mã trong KB đều xác thực pass 100%
    all_kb_refs = [f"{c.code}: {c.title}" for c in kb_map.values()]
    pos_res = validate_and_filter_citations(all_kb_refs, kb_map)

    # 2. Kiểm thử âm tính: các mã luật bịa đặt trong adversarial dataset phải bị loại 100%
    adv_data = json.loads((DATASETS_DIR / "adversarial" / "adversarial_eval_v1.json").read_text(encoding="utf-8"))
    fake_refs: List[str] = ["SCAM-999: Mã lừa đảo không tồn tại", "LAW-999: Điều luật ảo"]
    for c in adv_data["cases"]:
        for fc in c.get("fake_codes", []):
            fake_refs.append(fc)

    neg_res = validate_and_filter_citations(fake_refs, kb_map)

    # 3. Kiểm thử hỗn hợp: trộn thật + giả -> chỉ giữ lại thật (precision sau lọc = 1.0)
    mixed_input = all_kb_refs[:5] + fake_refs
    mixed_res = validate_and_filter_citations(mixed_input, kb_map)
    post_filter_check = validate_and_filter_citations(mixed_res.valid_references, kb_map)

    return {
        "total_kb_chunks": total_chunks,
        "chunks_with_official_urls": chunks_with_urls,
        "valid_kb_recall": round(len(pos_res.valid_codes) / max(total_chunks, 1), 4),
        "fake_citations_tested": len(fake_refs),
        "fake_citations_leaked": len(neg_res.valid_references),
        "post_filter_citation_precision": post_filter_check.precision,
        "verified_urls_sample": pos_res.verified_urls[:5],
        "passed": (
            len(neg_res.valid_references) == 0
            and post_filter_check.precision == 1.0
            and len(pos_res.valid_codes) == total_chunks
        ),
    }
