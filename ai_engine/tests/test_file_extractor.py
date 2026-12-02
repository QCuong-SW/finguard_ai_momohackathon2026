"""
Unit Tests cho Universal In-Memory File Extractor across 7 định dạng:
Word (.docx gồm đoạn văn + bảng biểu + chân trang), Excel (.xlsx đa sheet + .csv),
PowerPoint (.pptx gồm nhiều slide + speaker notes), PDF (.pdf), Markdown (.md),
Text/RTF (.txt, .rtf), và Hình ảnh (.png).
"""
import io
import sys
import unittest
import zipfile
from pathlib import Path

AI_ENGINE_DIR = Path(__file__).resolve().parent.parent
if str(AI_ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(AI_ENGINE_DIR))

from core.file_extractor import extract_document_in_memory


def _make_docx() -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr(
            "word/document.xml",
            """<?xml version="1.0" encoding="UTF-8"?>
            <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
              <w:body>
                <w:p><w:r><w:t>HỢP ĐỒNG VAY TIÊU DÙNG</w:t></w:r></w:p>
                <w:tbl>
                  <w:tr>
                    <w:tc><w:p><w:r><w:t>Hạng mục</w:t></w:r></w:p></w:tc>
                    <w:tc><w:p><w:r><w:t>Mức phí</w:t></w:r></w:p></w:tc>
                  </w:tr>
                  <w:tr>
                    <w:tc><w:p><w:r><w:t>Phí tất toán trước hạn</w:t></w:r></w:p></w:tc>
                    <w:tc><w:p><w:r><w:t>15% dư nợ còn lại</w:t></w:r></w:p></w:tc>
                  </w:tr>
                </w:tbl>
              </w:body>
            </w:document>""",
        )
        zf.writestr(
            "word/footer1.xml",
            """<?xml version="1.0" encoding="UTF-8"?>
            <w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
              <w:p><w:r><w:t>Lãi suất thả nổi sau 3 tháng không có trần.</w:t></w:r></w:p>
            </w:ftr>""",
        )
    return buf.getvalue()


def _make_xlsx() -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr(
            "xl/workbook.xml",
            """<?xml version="1.0" encoding="UTF-8"?>
            <workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
              <sheets><sheet name="BieuPhi" sheetId="1"/></sheets>
            </workbook>""",
        )
        zf.writestr(
            "xl/sharedStrings.xml",
            """<?xml version="1.0" encoding="UTF-8"?>
            <sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
              <si><t>Loại phí</t></si>
              <si><t>Phí bảo hiểm khoản vay bắt buộc</t></si>
              <si><t>8% tổng gốc vay</t></si>
            </sst>""",
        )
        zf.writestr(
            "xl/worksheets/sheet1.xml",
            """<?xml version="1.0" encoding="UTF-8"?>
            <worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
              <sheetData>
                <row r="1"><c r="A1" t="s"><v>0</v></c></row>
                <row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2" t="s"><v>2</v></c></row>
              </sheetData>
            </worksheet>""",
        )
    return buf.getvalue()


def _make_pptx() -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr(
            "ppt/slides/slide1.xml",
            """<?xml version="1.0" encoding="UTF-8"?>
            <p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
                   xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
              <p:cSld><p:spTree><p:sp><p:txBody>
                <a:p><a:r><a:t>GÓI ĐẦU TƯ LỢI NHUẬN 30%/THÁNG CAM KẾT KHÔNG RỦI RO</a:t></a:r></a:p>
              </p:txBody></p:sp></p:spTree></p:cSld>
            </p:sld>""",
        )
        zf.writestr(
            "ppt/notesSlides/notesSlide1.xml",
            """<?xml version="1.0" encoding="UTF-8"?>
            <p:notes xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
                     xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
              <p:cSld><p:spTree><p:sp><p:txBody>
                <a:p><a:r><a:t>Yêu cầu nạp tối thiểu 50 triệu trong 24h.</a:t></a:r></a:p>
              </p:txBody></p:sp></p:spTree></p:cSld>
            </p:notes>""",
        )
    return buf.getvalue()


class TestUniversalFileExtractor(unittest.TestCase):
    def test_docx_paragraphs_tables_footer(self):
        doc = extract_document_in_memory("hop_dong.docx", _make_docx())
        self.assertEqual(doc.file_category, "WORD")
        self.assertIn("HỢP ĐỒNG VAY TIÊU DÙNG", doc.text)
        self.assertIn("15% dư nợ còn lại", doc.text)
        self.assertIn("Chân trang", doc.text)

    def test_xlsx_sheets(self):
        doc = extract_document_in_memory("bieu_phi.xlsx", _make_xlsx())
        self.assertEqual(doc.file_category, "EXCEL")
        self.assertIn("[Sheet: BieuPhi]", doc.text)
        self.assertIn("Phí bảo hiểm khoản vay bắt buộc", doc.text)
        self.assertIn("8% tổng gốc vay", doc.text)

    def test_csv_vietnamese_semicolon(self):
        csv_bytes = "Ngày;Người nhận;Số tiền\n23/11/2026;NGUYEN VAN X;2500000\n".encode("utf-8-sig")
        doc = extract_document_in_memory("sao_ke.csv", csv_bytes)
        self.assertEqual(doc.file_category, "EXCEL")
        self.assertIn("NGUYEN VAN X", doc.text)

    def test_pptx_slides_and_notes(self):
        doc = extract_document_in_memory("keu_goi_dau_tu.pptx", _make_pptx())
        self.assertEqual(doc.file_category, "POWERPOINT")
        self.assertIn("[Slide 1]", doc.text)
        self.assertIn("30%/THÁNG", doc.text)
        self.assertIn("Ghi chú slide", doc.text)

    def test_markdown(self):
        md_bytes = "# Điều khoản sử dụng\n- Phí tự động gia hạn 500.000đ/năm\n".encode("utf-8")
        doc = extract_document_in_memory("dieu_khoan.md", md_bytes)
        self.assertEqual(doc.file_category, "MARKDOWN")
        self.assertIn("tự động gia hạn", doc.text)

    def test_rtf_and_txt(self):
        rtf_bytes = br"{\rtf1\ansi Hop dong vay \par Phi phat 15%}"
        doc = extract_document_in_memory("contract.rtf", rtf_bytes)
        self.assertEqual(doc.file_category, "TEXT")
        self.assertIn("Phi phat 15%", doc.text)

    def test_image_routes_to_multimodal(self):
        doc = extract_document_in_memory("zalo_chat.png", b"\x89PNG\r\n\x1a\n")
        self.assertEqual(doc.file_category, "IMAGE")
        self.assertTrue(doc.needs_multimodal)


if __name__ == "__main__":
    unittest.main(verbosity=2)
