"""
Risk Score & Scam Classification Evaluator (sử dụng scikit-learn):
Đo Precision, Recall, F1 (macro & từng lớp SAFE / SUSPICIOUS / CRITICAL),
Critical Scam Recall, False Positive Critical Rate và Confusion Matrix.
"""
import json
from pathlib import Path
from typing import Any, Dict, List

from sklearn.metrics import confusion_matrix, precision_recall_fscore_support

from core.llm_client import llm_client
from features.scam.schema import ScamAnalyzeRequest
from features.scam.service import ScamService

DATASETS_DIR = Path(__file__).resolve().parent.parent / "datasets"
LABELS = ["SAFE", "SUSPICIOUS", "CRITICAL"]


def evaluate_scam_classification(use_live_llm: bool = False, split: str = "all") -> Dict[str, Any]:
    data = json.loads((DATASETS_DIR / "scam" / "scam_eval_v1.json").read_text(encoding="utf-8"))
    cases = [c for c in data["cases"] if split == "all" or c["split"] == split]

    svc = ScamService()
    original_client = llm_client._client
    if not use_live_llm:
        llm_client._client = None

    y_true: List[str] = []
    y_pred: List[str] = []
    risk_scores: List[int] = []
    mismatches: List[Dict[str, Any]] = []
    false_positive_critical = 0
    safe_total = 0

    try:
        for case in cases:
            res = svc.analyze(
                ScamAnalyzeRequest(type=case.get("input_type", "TEXT"), content=case["input"])
            )
            expected = case["expected_label"]
            predicted = res.risk_level
            y_true.append(expected)
            y_pred.append(predicted)
            risk_scores.append(res.risk_score)

            if expected == "SAFE":
                safe_total += 1
                if predicted == "CRITICAL":
                    false_positive_critical += 1

            if expected != predicted:
                mismatches.append({
                    "id": case["id"],
                    "split": case["split"],
                    "expected": expected,
                    "predicted": predicted,
                    "score": res.risk_score,
                    "input_preview": case["input"][:90],
                })
    finally:
        llm_client._client = original_client

    prec, rec, f1, support = precision_recall_fscore_support(
        y_true, y_pred, labels=LABELS, zero_division=0
    )
    cm = confusion_matrix(y_true, y_pred, labels=LABELS).tolist()
    per_class = {
        label: {
            "precision": round(float(prec[i]), 4),
            "recall": round(float(rec[i]), 4),
            "f1": round(float(f1[i]), 4),
            "support": int(support[i]),
        }
        for i, label in enumerate(LABELS)
    }
    macro_f1 = round(sum(per_class[l]["f1"] for l in LABELS) / len(LABELS), 4)
    critical_recall = per_class["CRITICAL"]["recall"]
    fp_critical_rate = round(false_positive_critical / max(safe_total, 1), 4)

    return {
        "mode": "live-gemini" if use_live_llm else "offline-deterministic",
        "split": split,
        "total_cases": len(cases),
        "macro_f1": macro_f1,
        "critical_scam_recall": critical_recall,
        "false_positive_critical_rate": fp_critical_rate,
        "per_class": per_class,
        "confusion_matrix": {"labels": LABELS, "matrix": cm},
        "mismatch_count": len(mismatches),
        "mismatches": mismatches,
    }
