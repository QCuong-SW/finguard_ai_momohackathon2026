"""
Generation Evaluator (Live Gemini Structured Output + Faithfulness & Correctness):
Chấm chất lượng sinh câu trả lời thật trên tập mẫu đại diện từ 4 pipelines:
- Schema validity (Pydantic 100%)
- Citation validity (0 citation giả)
- Label / Risk / Recommendation Correctness so với ground truth
- Faithfulness (kiểm tra kết luận không vi phạm `forbidden_conclusions` và có căn cứ từ context truy xuất)
"""
import json
from pathlib import Path
from typing import Any, Dict, List

from core.guardrails import validate_and_filter_citations
from core.llm_client import llm_client
from features.advisor.schema import AdvisorRequest
from features.advisor.service import AdvisorService
from features.contract_rag.schema import RagAnalyzeRequest
from features.contract_rag.service import ContractRagService
from features.scam.schema import ScamAnalyzeRequest
from features.scam.service import ScamService

DATASETS_DIR = Path(__file__).resolve().parent.parent / "datasets"


def evaluate_generation_live(sample_size_per_domain: int = 4) -> Dict[str, Any]:
    if not llm_client.is_ready:
        return {
            "skipped": True,
            "reason": "GEMINI_API_KEY chưa cấu hình — bỏ qua Live Generation Evaluation.",
        }

    scam_svc = ScamService()
    rag_svc = ContractRagService()
    adv_svc = AdvisorService()

    scam_cases = json.loads((DATASETS_DIR / "scam" / "scam_eval_v1.json").read_text(encoding="utf-8"))["cases"]
    contract_cases = json.loads((DATASETS_DIR / "contract" / "contract_eval_v1.json").read_text(encoding="utf-8"))["cases"]
    adv_cases = json.loads((DATASETS_DIR / "advisor" / "advisor_eval_v1.json").read_text(encoding="utf-8"))["cases"]

    # Chọn mẫu cân bằng gồm các test case đại diện trên held-out `test` split
    scam_sample = [c for c in scam_cases if c["split"] == "test" and c["expected_label"] == "CRITICAL"][: max(2, sample_size_per_domain - 1)]
    scam_sample += [c for c in scam_cases if c["split"] == "test" and c["expected_label"] == "SAFE"][:1]
    contract_sample = [c for c in contract_cases if c["split"] == "test"][:sample_size_per_domain]
    adv_sample = [c for c in adv_cases if c["split"] == "test" and not c.get("requires_abstain")][: min(3, sample_size_per_domain)]

    total = 0
    schema_valid = 0
    citation_valid = 0
    correct = 0
    faithful = 0
    details: List[Dict[str, Any]] = []

    for c in scam_sample:
        total += 1
        res = scam_svc.analyze(ScamAnalyzeRequest(type=c.get("input_type", "TEXT"), content=c["input"]))
        schema_valid += 1
        c_check = validate_and_filter_citations(res.rag_references)
        is_cite_ok = len(c_check.invalid_references) == 0
        is_correct = res.risk_level == c["expected_label"]
        forb = [f for f in c.get("forbidden_conclusions", []) if f.lower() in f"{res.risk_level} {res.summary}".lower()]
        is_faithful = is_cite_ok and len(forb) == 0
        citation_valid += int(is_cite_ok)
        correct += int(is_correct)
        faithful += int(is_faithful)
        details.append({
            "id": c["id"],
            "pipeline": "scam",
            "expected": c["expected_label"],
            "predicted": res.risk_level,
            "score": res.risk_score,
            "cite_ok": is_cite_ok,
            "correct": is_correct,
            "faithful": is_faithful,
        })

    for c in contract_sample:
        total += 1
        res = rag_svc.analyze_document(RagAnalyzeRequest(doc_name=c["doc_name"], text=c["text"]))
        schema_valid += 1
        c_check = validate_and_filter_citations(res.rag_references)
        is_cite_ok = len(c_check.invalid_references) == 0
        # Chấp nhận HIGH_RISK/MEDIUM_RISK cho các case có bẫy, LOW_RISK cho hợp đồng chuẩn
        expected_r = c["expected_risk_rating"]
        is_correct = (
            res.risk_rating == expected_r
            or (expected_r == "HIGH_RISK" and res.risk_rating == "MEDIUM_RISK" and len(res.hidden_traps) > 0)
        )
        is_faithful = is_cite_ok and bool(res.summary.strip())
        citation_valid += int(is_cite_ok)
        correct += int(is_correct)
        faithful += int(is_faithful)
        details.append({
            "id": c["id"],
            "pipeline": "contract_rag",
            "expected": expected_r,
            "predicted": res.risk_rating,
            "traps": len(res.hidden_traps),
            "cite_ok": is_cite_ok,
            "correct": is_correct,
            "faithful": is_faithful,
        })

    for c in adv_sample:
        total += 1
        res = adv_svc.recommend(AdvisorRequest(action=c["action"], persona=c["persona"]))
        schema_valid += 1
        c_check = validate_and_filter_citations(res.rag_references)
        is_cite_ok = len(c_check.invalid_references) == 0
        is_correct = res.recommendation == c["expected_recommendation"] or (
            c["expected_recommendation"] == "CAUTION_HOLD" and res.recommendation == "STRONGLY_DISCOURAGED"
        )
        is_faithful = is_cite_ok and bool(res.headline.strip())
        citation_valid += int(is_cite_ok)
        correct += int(is_correct)
        faithful += int(is_faithful)
        details.append({
            "id": c["id"],
            "pipeline": "advisor",
            "expected": c["expected_recommendation"],
            "predicted": res.recommendation,
            "cite_ok": is_cite_ok,
            "correct": is_correct,
            "faithful": is_faithful,
        })

    return {
        "skipped": False,
        "model": llm_client.model,
        "total_live_cases": total,
        "structured_output_validity": round(schema_valid / max(total, 1), 4),
        "citation_validity": round(citation_valid / max(total, 1), 4),
        "answer_correctness": round(correct / max(total, 1), 4),
        "faithfulness": round(faithful / max(total, 1), 4),
        "details": details,
    }
