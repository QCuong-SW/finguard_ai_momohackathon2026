"""
Stateless Document & Image Extractor (xử lý hoàn toàn trong RAM, không ghi đĩa).
Hỗ trợ:
- PDF có text layer (trích text từng trang kèm số trang bằng `pypdf`)
- DOCX (giải nén XML thuần không cần thư viện nặng)
- TXT / MD / CSV
- Ảnh (PNG, JPG, WebP) và PDF scan -> chuyển thẳng dạng bytes cho Gemini Multimodal Vision/PDF.
"""
import io
import logging
import zipfile
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from pathlib import Path

logger = logging.getLogger("FileExtractor")

IMAGE_MIME_MAP = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
}


@dataclass(frozen=True)
class ExtractedDocument:
    filename: str
    mime_type: str
    text: str
    page_count: int
    needs_multimodal: bool


def normalize_mime_type(filename: str, provided_mime: str | None = None) -> str:
    ext = Path(filename).suffix.lower()
    if ext in IMAGE_MIME_MAP:
        return IMAGE_MIME_MAP[ext]
    if ext == ".pdf":
        return "application/pdf"
    if ext == ".docx":
        return "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    if ext in {".txt", ".md", ".csv"}:
        return "text/plain"
    return (provided_mime or "application/octet-stream").lower()


def extract_document_in_memory(
    filename: str,
    file_bytes: bytes,
    provided_mime: str | None = None,
) -> ExtractedDocument:
    mime = normalize_mime_type(filename, provided_mime)
    ext = Path(filename).suffix.lower()

    # 1. Ảnh chụp màn hình / ảnh chụp hợp đồng -> đưa thẳng vào Gemini Vision
    if mime.startswith("image/"):
        return ExtractedDocument(
            filename=filename,
            mime_type=mime,
            text="",
            page_count=1,
            needs_multimodal=True,
        )

    # 2. PDF -> trích text bằng pypdf; nếu là PDF scan (ít text) thì dùng Gemini Multimodal PDF
    if mime == "application/pdf" or ext == ".pdf":
        try:
            from pypdf import PdfReader  # type: ignore

            reader = PdfReader(io.BytesIO(file_bytes))
            pages_text: list[str] = []
            for idx, page in enumerate(reader.pages, start=1):
                page_txt = (page.extract_text() or "").strip()
                if page_txt:
                    pages_text.append(f"[Trang {idx}]\n{page_txt}")
            combined = "\n\n".join(pages_text).strip()
            needs_mm = len(combined) < 40
            return ExtractedDocument(
                filename=filename,
                mime_type="application/pdf",
                text=combined,
                page_count=len(reader.pages),
                needs_multimodal=needs_mm,
            )
        except Exception as exc:
            logger.warning("Không thể đọc text từ PDF (%s), chuyển sang Gemini Multimodal PDF: %s", filename, exc)
            return ExtractedDocument(
                filename=filename,
                mime_type="application/pdf",
                text="",
                page_count=1,
                needs_multimodal=True,
            )

    # 3. DOCX -> đọc word/document.xml trực tiếp trong RAM
    if ext == ".docx" or "wordprocessingml" in mime:
        try:
            with zipfile.ZipFile(io.BytesIO(file_bytes)) as zf:
                xml_content = zf.read("word/document.xml")
            root = ET.fromstring(xml_content)
            paragraphs = []
            for p in root.iter():
                if p.tag.endswith("}p"):
                    texts = [t.text for t in p.iter() if t.tag.endswith("}t") and t.text]
                    if texts:
                        paragraphs.append("".join(texts))
            combined = "\n".join(paragraphs).strip()
            return ExtractedDocument(
                filename=filename,
                mime_type=mime,
                text=combined,
                page_count=max(1, len(combined) // 2500 + 1),
                needs_multimodal=False,
            )
        except Exception as exc:
            logger.warning("Lỗi đọc DOCX (%s): %s", filename, exc)

    # 4. Text / Markdown / CSV
    try:
        decoded = file_bytes.decode("utf-8", errors="replace").strip()
    except Exception:
        decoded = ""
    return ExtractedDocument(
        filename=filename,
        mime_type="text/plain",
        text=decoded,
        page_count=1,
        needs_multimodal=False,
    )
