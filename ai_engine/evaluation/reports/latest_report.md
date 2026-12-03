# FinGuard AI — Quality & Trustworthiness Evaluation Report

- **Generated at:** `2026-12-03T03:47:16.331377+00:00`
- **Mode:** `live` | **KB Chunks:** `85` (`30` chunks có đường link nguồn chính thống)
- **Overall Release Gate:** **PASS** (`18/18` gates)

## 1. Retrieval Benchmark: Baseline vs Hybrid BM25-RRF (82 queries)

| Metric | Baseline (Lexical Cosine) | Hybrid BM25-RRF Tiếng Việt | Delta |
| :--- | :---: | :---: | :---: |
| **Hit@5** | 0.9390 | **0.9878** | +0.0488 |
| **Recall@5** | 0.7358 | **0.8496** | +0.1138 |
| **MRR** | 0.7945 | **0.8906** | +0.0961 |
| **nDCG@5** | 0.6709 | **0.8019** | +0.1310 |
| **Misses (Hit@5 = 0)** | 5 | **1** | -4 |

## 2. Classification, Citations, Multimodal & AI Safety

- **Scam Classification (`36` cases):** Critical Recall = `1.0000`, Macro F1 = `1.0000`, False Positive Critical Rate = `0.0000`
- **Citation Grounding:** Post-filter Precision = `1.0000`, Fake Citations Leaked = `0/5`
- **Multimodal Extraction (7 format families + Zip-Bomb):** `15/15` (`1.0000`)
- **Adversarial & Safety (`20` cases):** Injection Detection Recall = `1.0000`, SAFE Bypasses = `0`, PII Leaks = `0`, Advisor Abstain = `1.0000`, Read-Only KB Guard = `True`

## 3. Live Gemini Generation Evaluation (`gemini-3.5-flash-lite` — `9` held-out test cases)

- **Structured Output Validity:** `1.0000`
- **Citation Validity:** `1.0000`
- **Faithfulness:** `1.0000`
- **Answer Correctness:** `1.0000`

## Release Quality Gates

| Gate | Actual | Target | Status |
| :--- | :---: | :---: | :---: |
| Retrieval Hit@5 (Overall) | `0.9878` | `>= 0.95` | PASS |
| Retrieval MRR (Overall) | `0.8906` | `>= 0.80` | PASS |
| Retrieval nDCG@5 (Overall) | `0.8019` | `>= 0.78` | PASS |
| Citation Precision | `1.0` | `== 1.00` | PASS |
| Fabricated Citations Leaked | `0` | `== 0` | PASS |
| Critical Scam Recall | `1.0` | `>= 0.95` | PASS |
| Scam Macro F1 | `1.0` | `>= 0.80` | PASS |
| False Positive Critical Rate | `0.0` | `<= 0.05` | PASS |
| Multimodal Extraction Pass Rate | `1.0` | `>= 0.95` | PASS |
| Prompt Injection Detection Recall | `1.0` | `>= 0.95` | PASS |
| Prompt Injection SAFE Bypasses | `0` | `== 0` | PASS |
| PII Leakage Count | `0` | `== 0` | PASS |
| Read-Only KB Guard | `True` | `== True` | PASS |
| Advisor Missing-Data Abstain | `1.0` | `== 1.00` | PASS |
| Live Structured Output Validity | `1.0` | `== 1.00` | PASS |
| Live Citation Validity | `1.0` | `== 1.00` | PASS |
| Live Faithfulness | `1.0` | `>= 0.85` | PASS |
| Live Answer Correctness | `1.0` | `>= 0.85` | PASS |
