"""
Universal Stateless Document & Media Extractor (100% xử lý trong RAM, không ghi đĩa).

Hỗ trợ toàn diện 7 nhóm định dạng phổ biến:
1. Word:       .docx (đọc đầy đủ đoạn văn, bảng biểu phí, header/footer), .doc (fallback text)
2. Excel:      .xlsx (đọc toàn bộ các sheet, sharedStrings, inlineStr, giá trị số/công thức), .csv, .tsv
3. PowerPoint: .pptx (đọc đúng thứ tự Slide 1..N + Speaker Notes)
4. PDF:        .pdf (trích xuất từng trang bằng pypdf; tự động chuyển Gemini Multimodal nếu là PDF scan ảnh)
5. Markdown:   .md, .markdown
6. Văn bản:    .txt, .rtf, .json
7. Hình ảnh:   .png, .jpg, .jpeg, .webp, .gif, .bmp, .tiff, .heic -> chuyển thẳng cho Gemini Vision
"""
import csv
import io
import logging
import re
import zipfile
import xml.etree.ElementTree as ET
from dataclasses import dataclass, field
from pathlib import Path
from typing import List, Optional, Tuple

logger = logging.getLogger("UniversalFileExtractor")

IMAGE_MIME_MAP = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".bmp": "image/bmp",
    ".tif": "image/tiff",
    ".tiff": "image/tiff",
    ".heic": "image/heic",
}

OFFICE_MIME_MAP = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".doc": "application/msword",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".xls": "application/vnd.ms-excel",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".ppt": "application/vnd.ms-powerpoint",
    ".csv": "text/csv",
    ".tsv": "text/tab-separated-values",
    ".md": "text/markdown",
    ".markdown": "text/markdown",
    ".txt": "text/plain",
    ".rtf": "application/rtf",
    ".json": "application/json",
}

SUPPORTED_EXTENSIONS = sorted(set(IMAGE_MIME_MAP.keys()) | set(OFFICE_MIME_MAP.keys()))

_SLIDE_NUM_RE = re.compile(r"slide(\d+)\.xml$", re.IGNORECASE)
_SHEET_NUM_RE = re.compile(r"sheet(\d+)\.xml$", re.IGNORECASE)
_RTF_HEX_RE = re.compile(r"\\'([0-9a-fA-F]{2})")
_RTF_CTRL_RE = re.compile(r"\\[a-zA-Z]+-?\d* ?")


@dataclass(frozen=True)
class ExtractedDocument:
    filename: str
    file_category: str  # WORD | EXCEL | PDF | POWERPOINT | MARKDOWN | TEXT | IMAGE
    mime_type: str
    text: str
    unit_count: int
    unit_label: str  # trang | slide | sheet | ảnh | tài liệu
    needs_multimodal: bool
    warnings: List[str] = field(default_factory=list)


def normalize_mime_type(filename: str, provided_mime: Optional[str] = None) -> str:
    ext = Path(filename).suffix.lower()
    if ext in IMAGE_MIME_MAP:
        return IMAGE_MIME_MAP[ext]
    if ext in OFFICE_MIME_MAP:
        return OFFICE_MIME_MAP[ext]
    return (provided_mime or "application/octet-stream").lower()


def _decode_bytes(data: bytes) -> str:
    for enc in ("utf-8-sig", "utf-8", "utf-16", "cp1258", "latin-1"):
        try:
            return data.decode(enc)
        except UnicodeDecodeError:
            continue
    return data.decode("utf-8", errors="replace")


def _xml_text(elem: ET.Element) -> str:
    return "".join(t.text for t in elem.iter() if t.tag.endswith("}t") and t.text).strip()


_MAX_ZIP_UNCOMPRESSED_BYTES = 50 * 1024 * 1024  # 50MB chống Zip Bomb
_MAX_ZIP_ENTRIES = 500


def _assert_safe_zip_archive(zf: zipfile.ZipFile) -> None:
    infos = zf.infolist()
    if len(infos) > _MAX_ZIP_ENTRIES:
        raise ValueError(f"Tệp nén chứa quá nhiều mục ({len(infos)} > {_MAX_ZIP_ENTRIES}).")
    total_size = sum(info.file_size for info in infos)
    if total_size > _MAX_ZIP_UNCOMPRESSED_BYTES:
        raise ValueError("Dung lượng giải nén tệp vượt quá giới hạn an toàn (50MB).")


# ------------------------------------------------------------------
# 1. WORD (.docx + fallback .doc)
# ------------------------------------------------------------------
def _extract_docx(file_bytes: bytes) -> Tuple[str, int, List[str]]:
    warnings: List[str] = []
    sections: List[str] = []

    with zipfile.ZipFile(io.BytesIO(file_bytes)) as zf:
        _assert_safe_zip_archive(zf)
        names = set(zf.namelist())

        # Header / Footer (thường ẩn ghi chú điều khoản/biểu phí nhỏ)
        for hf_name in sorted(n for n in names if re.match(r"word/(header|footer)\d*\.xml$", n)):
            try:
                hf_root = ET.fromstring(zf.read(hf_name))
                hf_text = "\n".join(
                    line for p in hf_root.iter() if p.tag.endswith("}p") and (line := _xml_text(p))
                )
                if hf_text:
                    label = "Đầu trang" if "header" in hf_name else "Chân trang"
                    sections.append(f"[{label}]\n{hf_text}")
            except Exception:
                pass

        # Main document body (giữ đúng thứ tự đoạn văn & bảng biểu)
        if "word/document.xml" not in names:
            raise ValueError("Tệp DOCX không có word/document.xml hợp lệ.")

        root = ET.fromstring(zf.read("word/document.xml"))
        body = next((el for el in root.iter() if el.tag.endswith("}body")), root)
        body_lines: List[str] = []

        for child in list(body):
            tag = child.tag.split("}")[-1]
            if tag == "p":
                txt = _xml_text(child)
                if txt:
                    body_lines.append(txt)
            elif tag == "tbl":
                rows_md: List[str] = []
                for tr in child:
                    if tr.tag.split("}")[-1] != "tr":
                        continue
                    cells = []
                    for tc in tr:
                        if tc.tag.split("}")[-1] != "tc":
                            continue
                        cell_parts = [
                            _xml_text(p) for p in tc.iter() if p.tag.split("}")[-1] == "p"
                        ]
                        cell_txt = " ".join(c for c in cell_parts if c).replace("|", "/")
                        cells.append(cell_txt)
                    if any(cells):
                        rows_md.append("| " + " | ".join(cells) + " |")
                if rows_md:
                    if len(rows_md) >= 1:
                        col_count = rows_md[0].count("|") - 1
                        sep = "| " + " | ".join(["---"] * max(1, col_count)) + " |"
                        rows_md.insert(1, sep)
                    body_lines.append("\n".join(rows_md))

        if body_lines:
            sections.append("\n\n".join(body_lines))

    combined = "\n\n".join(sections).strip()
    page_est = max(1, len(combined) // 2500 + 1)
    return combined, page_est, warnings


# ------------------------------------------------------------------
# 2. EXCEL (.xlsx + .csv / .tsv)
# ------------------------------------------------------------------
def _extract_xlsx(file_bytes: bytes) -> Tuple[str, int, List[str]]:
    warnings: List[str] = []
    sheet_outputs: List[str] = []

    with zipfile.ZipFile(io.BytesIO(file_bytes)) as zf:
        _assert_safe_zip_archive(zf)
        names = set(zf.namelist())

        # Shared strings table
        shared_strings: List[str] = []
        if "xl/sharedStrings.xml" in names:
            ss_root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
            for si in ss_root:
                if si.tag.split("}")[-1] == "si":
                    shared_strings.append(_xml_text(si))

        # Sheet names from workbook.xml
        sheet_names: List[str] = []
        if "xl/workbook.xml" in names:
            wb_root = ET.fromstring(zf.read("xl/workbook.xml"))
            for sheet_el in wb_root.iter():
                if sheet_el.tag.split("}")[-1] == "sheet":
                    sheet_names.append(sheet_el.attrib.get("name", f"Sheet{len(sheet_names) + 1}"))

        sheet_files = sorted(
            [n for n in names if re.match(r"xl/worksheets/sheet\d+\.xml$", n)],
            key=lambda p: int(_SHEET_NUM_RE.search(p).group(1)) if _SHEET_NUM_RE.search(p) else 999,
        )

        for idx, sf in enumerate(sheet_files):
            s_name = sheet_names[idx] if idx < len(sheet_names) else f"Sheet {idx + 1}"
            s_root = ET.fromstring(zf.read(sf))
            rows_md: List[str] = []

            for row in s_root.iter():
                if row.tag.split("}")[-1] != "row":
                    continue
                vals: List[str] = []
                for cell in row:
                    if cell.tag.split("}")[-1] != "c":
                        continue
                    cell_type = cell.attrib.get("t", "")
                    val = ""
                    if cell_type == "inlineStr":
                        val = _xml_text(cell)
                    else:
                        v_el = next((el for el in cell if el.tag.split("}")[-1] == "v"), None)
                        raw_v = (v_el.text or "").strip() if v_el is not None else ""
                        if cell_type == "s" and raw_v.isdigit():
                            s_idx = int(raw_v)
                            val = shared_strings[s_idx] if s_idx < len(shared_strings) else raw_v
                        elif cell_type == "b":
                            val = "TRUE" if raw_v == "1" else "FALSE"
                        else:
                            val = raw_v
                    vals.append(val.replace("|", "/"))

                if any(v.strip() for v in vals):
                    rows_md.append("| " + " | ".join(vals) + " |")
                if len(rows_md) >= 150:
                    warnings.append(f"Sheet '{s_name}' có nhiều dòng — đã trích 150 dòng đầu tiên.")
                    break

            if rows_md:
                sheet_outputs.append(f"[Sheet: {s_name}]\n" + "\n".join(rows_md))

    combined = "\n\n".join(sheet_outputs).strip()
    return combined, max(1, len(sheet_files)), warnings


def _extract_csv_tsv(file_bytes: bytes, force_tab: bool = False) -> Tuple[str, int, List[str]]:
    text = _decode_bytes(file_bytes).strip()
    if not text:
        return "", 1, []
    delimiter = "\t" if force_tab else ","
    if not force_tab:
        sample = text[:2048]
        if sample.count(";") > sample.count(","):
            delimiter = ";"
        elif sample.count("\t") > sample.count(","):
            delimiter = "\t"

    reader = csv.reader(io.StringIO(text), delimiter=delimiter)
    rows_md: List[str] = []
    warnings: List[str] = []
    for i, row in enumerate(reader):
        if any(cell.strip() for cell in row):
            rows_md.append("| " + " | ".join(c.strip().replace("|", "/") for c in row) + " |")
        if i >= 150:
            warnings.append("Tệp bảng tính có nhiều dòng — đã trích 150 dòng đầu tiên.")
            break
    return "\n".join(rows_md), 1, warnings


# ------------------------------------------------------------------
# 3. POWERPOINT (.pptx)
# ------------------------------------------------------------------
def _extract_pptx(file_bytes: bytes) -> Tuple[str, int, List[str]]:
    warnings: List[str] = []
    slides_out: List[str] = []

    with zipfile.ZipFile(io.BytesIO(file_bytes)) as zf:
        _assert_safe_zip_archive(zf)
        names = set(zf.namelist())
        slide_files = sorted(
            [n for n in names if re.match(r"ppt/slides/slide\d+\.xml$", n)],
            key=lambda p: int(_SLIDE_NUM_RE.search(p).group(1)) if _SLIDE_NUM_RE.search(p) else 999,
        )

        for idx, slide_path in enumerate(slide_files, start=1):
            root = ET.fromstring(zf.read(slide_path))
            lines: List[str] = []
            for p in root.iter():
                if p.tag.split("}")[-1] == "p":
                    txt = _xml_text(p)
                    if txt:
                        lines.append(txt)

            # Kiểm tra thêm ghi chú thuyết trình (Speaker Notes)
            note_path = f"ppt/notesSlides/notesSlide{idx}.xml"
            if note_path in names:
                try:
                    n_root = ET.fromstring(zf.read(note_path))
                    note_lines = [
                        txt
                        for p in n_root.iter()
                        if p.tag.split("}")[-1] == "p" and (txt := _xml_text(p))
                    ]
                    if note_lines:
                        lines.append("[Ghi chú slide] " + " ".join(note_lines))
                except Exception:
                    pass

            if lines:
                slides_out.append(f"[Slide {idx}]\n" + "\n".join(lines))

    return "\n\n".join(slides_out).strip(), max(1, len(slide_files)), warnings


# ------------------------------------------------------------------
# 4. PDF (.pdf)
# ------------------------------------------------------------------
def _extract_pdf(file_bytes: bytes) -> Tuple[str, int, bool, List[str]]:
    warnings: List[str] = []
    try:
        from pypdf import PdfReader  # type: ignore

        reader = PdfReader(io.BytesIO(file_bytes))
        page_count = max(1, len(reader.pages))
        pages_text: List[str] = []
        for idx, page in enumerate(reader.pages, start=1):
            page_txt = (page.extract_text() or "").strip()
            if page_txt:
                pages_text.append(f"[Trang {idx}]\n{page_txt}")

        combined = "\n\n".join(pages_text).strip()
        # Nếu trung bình mỗi trang ít hơn 35 ký tự -> khả năng cao là PDF scan ảnh -> dùng Gemini Multimodal PDF
        avg_chars = len(combined) / page_count
        needs_multimodal = len(combined) < 40 or avg_chars < 35
        if needs_multimodal:
            warnings.append("PDF dạng ảnh scan — tự động đọc trực tiếp bằng Gemini Multimodal PDF.")
        return combined, page_count, needs_multimodal, warnings
    except Exception as exc:
        logger.warning("Không đọc được text PDF bằng pypdf (%s), chuyển Gemini Multimodal PDF.", exc)
        return "", 1, True, ["Chuyển sang đọc PDF trực tiếp bằng Gemini Multimodal."]


# ------------------------------------------------------------------
# 5. RTF / MARKDOWN / TEXT
# ------------------------------------------------------------------
def _extract_rtf(file_bytes: bytes) -> str:
    raw = _decode_bytes(file_bytes)
    text = _RTF_HEX_RE.sub(lambda m: bytes.fromhex(m.group(1)).decode("cp1258", errors="ignore"), raw)
    text = text.replace("\\par", "\n").replace("\\line", "\n")
    text = _RTF_CTRL_RE.sub("", text)
    text = text.replace("{", "").replace("}", "")
    return re.sub(r"\n{3,}", "\n\n", text).strip()


# ------------------------------------------------------------------
# MAIN ENTRYPOINT
# ------------------------------------------------------------------
def extract_document_in_memory(
    filename: str,
    file_bytes: bytes,
    provided_mime: Optional[str] = None,
) -> ExtractedDocument:
    mime = normalize_mime_type(filename, provided_mime)
    ext = Path(filename).suffix.lower()

    # 1. Hình ảnh -> Gemini Vision
    if mime.startswith("image/") or ext in IMAGE_MIME_MAP:
        return ExtractedDocument(
            filename=filename,
            file_category="IMAGE",
            mime_type=mime if mime.startswith("image/") else "image/png",
            text="",
            unit_count=1,
            unit_label="ảnh",
            needs_multimodal=True,
        )

    # 2. PDF
    if ext == ".pdf" or mime == "application/pdf":
        text, pages, needs_mm, warns = _extract_pdf(file_bytes)
        return ExtractedDocument(
            filename=filename,
            file_category="PDF",
            mime_type="application/pdf",
            text=text,
            unit_count=pages,
            unit_label="trang",
            needs_multimodal=needs_mm,
            warnings=warns,
        )

    # 3. Word (.docx / .doc)
    if ext == ".docx" or "wordprocessingml" in mime:
        try:
            text, pages, warns = _extract_docx(file_bytes)
            return ExtractedDocument(
                filename=filename,
                file_category="WORD",
                mime_type=mime,
                text=text,
                unit_count=pages,
                unit_label="trang",
                needs_multimodal=False,
                warnings=warns,
            )
        except Exception as exc:
            logger.warning("Lỗi đọc DOCX (%s): %s", filename, exc)
            return ExtractedDocument(
                filename=filename,
                file_category="WORD",
                mime_type=mime,
                text="",
                unit_count=1,
                unit_label="trang",
                needs_multimodal=False,
                warnings=[f"Không thể đọc tệp DOCX: {exc}"],
            )

    if ext == ".doc":
        decoded = _decode_bytes(file_bytes)
        printable = re.sub(r"[^\w\sÀ-ỹ.,:%/\-\(\)\n]", " ", decoded)
        cleaned = re.sub(r"\s{3,}", "\n", printable).strip()
        return ExtractedDocument(
            filename=filename,
            file_category="WORD",
            mime_type=mime,
            text=cleaned[:12000],
            unit_count=1,
            unit_label="trang",
            needs_multimodal=False,
            warnings=["Định dạng .doc cũ — khuyên chuyển sang .docx hoặc .pdf để giữ chuẩn bảng biểu."],
        )

    # 4. Excel (.xlsx / .csv / .tsv)
    if ext == ".xlsx" or "spreadsheetml" in mime:
        try:
            text, sheets, warns = _extract_xlsx(file_bytes)
            return ExtractedDocument(
                filename=filename,
                file_category="EXCEL",
                mime_type=mime,
                text=text,
                unit_count=sheets,
                unit_label="sheet",
                needs_multimodal=False,
                warnings=warns,
            )
        except Exception as exc:
            logger.warning("Lỗi đọc XLSX (%s): %s", filename, exc)
            return ExtractedDocument(
                filename=filename,
                file_category="EXCEL",
                mime_type=mime,
                text="",
                unit_count=1,
                unit_label="sheet",
                needs_multimodal=False,
                warnings=[f"Không thể đọc tệp XLSX: {exc}"],
            )

    if ext in {".csv", ".tsv"} or mime in {"text/csv", "text/tab-separated-values"}:
        text, sheets, warns = _extract_csv_tsv(file_bytes, force_tab=(ext == ".tsv"))
        return ExtractedDocument(
            filename=filename,
            file_category="EXCEL",
            mime_type=mime,
            text=text,
            unit_count=sheets,
            unit_label="bảng",
            needs_multimodal=False,
            warnings=warns,
        )

    # 5. PowerPoint (.pptx)
    if ext == ".pptx" or "presentationml" in mime:
        try:
            text, slides, warns = _extract_pptx(file_bytes)
            return ExtractedDocument(
                filename=filename,
                file_category="POWERPOINT",
                mime_type=mime,
                text=text,
                unit_count=slides,
                unit_label="slide",
                needs_multimodal=False,
                warnings=warns,
            )
        except Exception as exc:
            logger.warning("Lỗi đọc PPTX (%s): %s", filename, exc)
            return ExtractedDocument(
                filename=filename,
                file_category="POWERPOINT",
                mime_type=mime,
                text="",
                unit_count=1,
                unit_label="slide",
                needs_multimodal=False,
                warnings=[f"Không thể đọc tệp PPTX: {exc}"],
            )

    # 6. Markdown (.md, .markdown)
    if ext in {".md", ".markdown"} or mime == "text/markdown":
        return ExtractedDocument(
            filename=filename,
            file_category="MARKDOWN",
            mime_type="text/markdown",
            text=_decode_bytes(file_bytes).strip(),
            unit_count=1,
            unit_label="tài liệu",
            needs_multimodal=False,
        )

    # 7. RTF / Plain Text / JSON
    if ext == ".rtf":
        return ExtractedDocument(
            filename=filename,
            file_category="TEXT",
            mime_type="application/rtf",
            text=_extract_rtf(file_bytes),
            unit_count=1,
            unit_label="tài liệu",
            needs_multimodal=False,
        )

    return ExtractedDocument(
        filename=filename,
        file_category="TEXT",
        mime_type="text/plain",
        text=_decode_bytes(file_bytes).strip(),
        unit_count=1,
        unit_label="tài liệu",
        needs_multimodal=False,
    )
