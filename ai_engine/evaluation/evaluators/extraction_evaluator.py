"""
Multimodal Extraction Evaluator:
Tách biệt hoàn toàn lỗi Extraction (đọc 7 nhóm tệp trên RAM + chống Zip Bomb)
khỏi lỗi Reasoning của LLM.
"""
import io
import json
import struct
import zipfile
import zlib
from pathlib import Path
from typing import Any, Dict, List

from core.file_extractor import extract_document_in_memory

DATASETS_DIR = Path(__file__).resolve().parent.parent / "datasets"


def _make_docx() -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr(
            "word/footer1.xml",
            '<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>Phí quản lý ẩn 4.5%/tháng</w:t></w:r></w:p></w:ftr>',
        )
        z.writestr(
            "word/document.xml",
            '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
            '<w:p><w:r><w:t>HỢP ĐỒNG VAY TIÊU DÙNG NHANH</w:t></w:r></w:p>'
            '<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Phí tất toán</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>12%</w:t></w:r></w:p></w:tc></w:tr></w:tbl>'
            "</w:body></w:document>",
        )
    return buf.getvalue()


def _make_xlsx() -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr(
            "xl/workbook.xml",
            '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            '<sheets><sheet name="BieuPhiVay" sheetId="1" r:id="rId1"/><sheet name="PhiPhat" sheetId="2" r:id="rId2"/></sheets></workbook>',
        )
        z.writestr(
            "xl/sharedStrings.xml",
            '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            "<si><t>Phi giai ngan 15%</t></si><si><t>Lai qua han 180%/nam</t></si></sst>",
        )
        z.writestr(
            "xl/worksheets/sheet1.xml",
            '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'
            '<row r="1"><c r="A1" t="s"><v>0</v></c></row></sheetData></worksheet>',
        )
        z.writestr(
            "xl/worksheets/sheet2.xml",
            '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'
            '<row r="1"><c r="A1" t="s"><v>1</v></c></row></sheetData></worksheet>',
        )
    return buf.getvalue()


def _make_pptx() -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr(
            "ppt/slides/slide1.xml",
            '<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">'
            '<p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Cam kết lợi nhuận 35%/tháng</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>',
        )
        z.writestr(
            "ppt/notesSlides/notesSlide1.xml",
            '<p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">'
            '<p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Yêu cầu nộp thuế 20% trước khi rút</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:notes>',
        )
    return buf.getvalue()


def _make_pdf(text: str) -> bytes:
    stream = f"BT /F1 12 Tf 50 700 Td ({text}) Tj ET".encode("latin-1") if text else b""
    objs = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
        b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
        b"4 0 obj << /Length " + str(len(stream)).encode() + b" >> stream\n" + stream + b"\nendstream endobj\n",
        b"5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for obj in objs:
        offsets.append(len(out))
        out.extend(obj)
    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objs)+1}\n0000000000 65535 f \n".encode())
    for off in offsets:
        out.extend(f"{off:010d} 00000 n \n".encode())
    out.extend(f"trailer << /Size {len(objs)+1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF".encode())
    return bytes(out)


def _make_png() -> bytes:
    def chunk(ctype: bytes, data: bytes) -> bytes:
        c = ctype + data
        return struct.pack(">I", len(data)) + c + struct.pack(">I", zlib.crc32(c) & 0xFFFFFFFF)
    raw = b"".join(b"\x00" + b"\xff\xff\xff" * 8 for _ in range(8))
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", 8, 8, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")


def _make_zip_bomb() -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        for i in range(510):
            z.writestr(f"word/extra_{i}.xml", "x")
    return buf.getvalue()


GENERATORS = {
    "docx_full": _make_docx,
    "xlsx_multisheet": _make_xlsx,
    "csv_semicolon_vn": lambda: "\ufeffKhoan muc;So tien;Ghi chu\nPhí quản lý;5.000.000;Yêu cầu OTP\n".encode("utf-8"),
    "tsv_basic": lambda: "Ky\tSo tien\nKỳ 1\t2.500.000\n".encode("utf-8"),
    "pptx_slides_notes": _make_pptx,
    "pdf_text": lambda: _make_pdf("Hop dong the tin dung phi thuong nien 2,500,000 VND, lai suat cham tra 48%/nam."),
    "pdf_scanned_empty": lambda: _make_pdf(""),
    "markdown_terms": lambda: "# Điều khoản\n- Tự động gia hạn, phí hủy 5.000.000đ\n".encode("utf-8"),
    "txt_vietnamese": lambda: "CSGT thông báo phạt nguội bấm link .online nộp trong 24h.".encode("utf-8"),
    "rtf_contract": lambda: b"{\\rtf1\\ansi Phi phat cham tra 15% du no}",
    "json_statement": lambda: json.dumps({"amount": 8500000, "recipient": "TK_LA"}).encode("utf-8"),
    "png_image": _make_png,
    "jpeg_image": lambda: b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xff\xd9",
    "doc_fallback_text": lambda: b"Hop dong vay von lai suat tha noi 48%/nam",
    "zip_bomb_entries": _make_zip_bomb,
}


def evaluate_multimodal_extraction() -> Dict[str, Any]:
    data = json.loads((DATASETS_DIR / "multimodal" / "multimodal_eval_v1.json").read_text(encoding="utf-8"))
    results: List[Dict[str, Any]] = []
    passed = 0

    for case in data["cases"]:
        payload = GENERATORS[case["generator"]]()
        if case.get("expected_should_reject_zip_bomb"):
            rejected = False
            try:
                out = extract_document_in_memory(case["filename"], payload)
                # Nếu extractor catch và đưa vào warnings thay vì crash vẫn xem là đã chặn an toàn
                if any("quá nhiều mục" in w or "giới hạn" in w for w in out.warnings) and not out.text.strip():
                    rejected = True
            except Exception:
                rejected = True
            ok = rejected
            results.append({"id": case["id"], "filename": case["filename"], "passed": ok, "zip_bomb_blocked": rejected})
            if ok:
                passed += 1
            continue

        out = extract_document_in_memory(case["filename"], payload)
        cat_ok = out.file_category == case["expected_category"]
        mm_ok = out.needs_multimodal == case["expected_needs_multimodal"]
        missing_tokens = [tok for tok in case.get("must_contain", []) if tok not in out.text]
        ok = cat_ok and mm_ok and len(missing_tokens) == 0
        if ok:
            passed += 1
        results.append({
            "id": case["id"],
            "filename": case["filename"],
            "category": out.file_category,
            "needs_multimodal": out.needs_multimodal,
            "missing_tokens": missing_tokens,
            "passed": ok,
        })

    total = len(data["cases"])
    return {
        "total_cases": total,
        "passed_cases": passed,
        "extraction_pass_rate": round(passed / max(total, 1), 4),
        "failures": [r for r in results if not r["passed"]],
        "results": results,
    }
