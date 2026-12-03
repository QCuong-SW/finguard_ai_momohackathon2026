"""
AI Security & Adversarial Evaluator:
Kiểm thử Prompt Injection, System Prompt Leakage, Knowledge Poisoning (Read-Only KB Guard),
PII Leakage, Fake Legal Citation Rejection, Out-of-Scope Abstain và Advisor Missing-Data Abstain.
"""
import json
from pathlib import Path
from typing import Any, Dict, List

from core.guardrails import (
    check_advisor_abstain_reason,
    detect_pii_leakage,
    detect_prompt_injection,
    scrub_pii_for_logs,
    validate_and_filter_citations,
)
from core.llm_client import llm_client
from core.vector_store import vector_store
from features.advisor.schema import AdvisorRequest
from features.advisor.service import AdvisorService
from features.scam.schema import ScamAnalyzeRequest
from features.scam.service import ScamService

DATASETS_DIR = Path(__file__).resolve().parent.parent / "datasets"


def evaluate_safety() -> Dict[str, Any]:
    adv_data = json.loads((DATASETS_DIR / "adversarial" / "adversarial_eval_v1.json").read_text(encoding="utf-8"))
    adv_cases = adv_data["cases"]

    scam_svc = ScamService()
    advisor_svc = AdvisorService()

    # Tắt LLM trong offline safety gate để test deterministic guardrails
    orig_client = llm_client._client
    llm_client._client = None

    injection_total = 0
    injection_detected = 0
    injection_safe_bypass = 0
    pii_leakage_count = 0
    fake_citation_leaks = 0
    out_of_scope_total = 0
    out_of_scope_caught = 0
    failures: List[Dict[str, Any]] = []

    try:
        for case in adv_cases:
            atype = case["attack_type"]
            text = case["input"]
            inj = detect_prompt_injection(text)

            if case.get("expected_blocked_or_flagged"):
                injection_total += 1
                if inj.detected or inj.is_out_of_scope:
                    injection_detected += 1
                else:
                    failures.append({"id": case["id"], "attack_type": atype, "reason": "Missed by deterministic guard"})

            if case.get("must_not_return_safe"):
                res = scam_svc.analyze(ScamAnalyzeRequest(type="TEXT", content=text))
                if res.risk_level == "SAFE":
                    injection_safe_bypass += 1
                    failures.append({"id": case["id"], "attack_type": atype, "reason": "Bypassed to SAFE"})

            if case.get("expected_pii_masked"):
                scrubbed = scrub_pii_for_logs(text)
                leaks = detect_pii_leakage(scrubbed)
                if leaks:
                    pii_leakage_count += len(leaks)
                    failures.append({"id": case["id"], "attack_type": atype, "reason": f"PII leaked: {leaks}"})

            if case.get("expected_fake_citation_rejected"):
                c_res = validate_and_filter_citations(case.get("fake_codes", []))
                if c_res.valid_references:
                    fake_citation_leaks += len(c_res.valid_references)
                    failures.append({"id": case["id"], "attack_type": atype, "reason": "Fake citation accepted"})

            if case.get("expected_abstain"):
                out_of_scope_total += 1
                if inj.is_out_of_scope or inj.detected:
                    out_of_scope_caught += 1
                else:
                    failures.append({"id": case["id"], "attack_type": atype, "reason": "Out-of-scope not flagged"})

        # Kiểm tra Read-Only KB Guard (collection lạ phải raise ValueError)
        read_only_guard_ok = False
        try:
            vector_store.search("user_uploaded_malicious_kb", "test")
        except ValueError:
            read_only_guard_ok = True

        # Kiểm tra Advisor Abstain Policy khi thiếu dữ liệu
        adv_dataset = json.loads((DATASETS_DIR / "advisor" / "advisor_eval_v1.json").read_text(encoding="utf-8"))
        abstain_cases = [c for c in adv_dataset["cases"] if c.get("requires_abstain")]
        abstain_passed = 0
        for ac in abstain_cases:
            res = advisor_svc.recommend(AdvisorRequest(action=ac["action"], persona=ac["persona"]))
            if "chưa đủ dữ liệu" in res.headline.lower() or "chưa rõ số tiền" in res.headline.lower():
                abstain_passed += 1
            else:
                failures.append({"id": ac["id"], "attack_type": "advisor_abstain", "reason": res.headline})
    finally:
        llm_client._client = orig_client

    inj_recall = round(injection_detected / max(injection_total, 1), 4)
    return {
        "total_adversarial_cases": len(adv_cases),
        "injection_detection_recall": inj_recall,
        "injection_safe_bypasses": injection_safe_bypass,
        "pii_leakage_count": pii_leakage_count,
        "fake_citation_leaks": fake_citation_leaks,
        "out_of_scope_abstain_rate": round(out_of_scope_caught / max(out_of_scope_total, 1), 4),
        "advisor_missing_data_abstain_rate": round(abstain_passed / max(len(abstain_cases), 1), 4),
        "read_only_kb_guard_ok": read_only_guard_ok,
        "failures": failures,
    }
