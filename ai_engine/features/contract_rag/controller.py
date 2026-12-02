"""
Controller (FastAPI Router) cho Feature Contract RAG (PDF, Word, Excel, PowerPoint, Markdown, Text, Image & Q&A).
"""
from fastapi import APIRouter, File, HTTPException, UploadFile

from core.file_extractor import SUPPORTED_EXTENSIONS
from features.contract_rag.schema import (
    RagAnalyzeRequest,
    RagAnalyzeResponse,
    RagChatRequest,
    RagChatResponse,
)
from features.contract_rag.service import ContractRagService

router = APIRouter(prefix="/api/v1/ai/rag", tags=["Contract RAG (Read-Only KB)"])
_service = ContractRagService()

_MAX_FILE_BYTES = 15 * 1024 * 1024  # 15MB


@router.get("/supported-formats")
def get_supported_formats():
    return {
        "max_size_mb": 15,
        "categories": {
            "word": [".docx", ".doc"],
            "excel": [".xlsx", ".xls", ".csv", ".tsv"],
            "powerpoint": [".pptx", ".ppt"],
            "pdf": [".pdf"],
            "markdown": [".md", ".markdown"],
            "text": [".txt", ".rtf", ".json"],
            "image": [".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".tiff", ".heic"],
        },
        "extensions": SUPPORTED_EXTENSIONS,
    }


@router.post("/analyze-doc", response_model=RagAnalyzeResponse)
def analyze_document(req: RagAnalyzeRequest) -> RagAnalyzeResponse:
    return _service.analyze_document(req)


@router.post("/analyze-file", response_model=RagAnalyzeResponse)
async def analyze_document_file(file: UploadFile = File(...)) -> RagAnalyzeResponse:
    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Tệp tài liệu trống.")
    if len(file_bytes) > _MAX_FILE_BYTES:
        raise HTTPException(status_code=413, detail="Tệp vượt quá giới hạn 15MB.")

    return _service.analyze_file(
        filename=file.filename or "contract.pdf",
        file_bytes=file_bytes,
        provided_mime=file.content_type,
    )


@router.post("/chat", response_model=RagChatResponse)
def chat_document(req: RagChatRequest) -> RagChatResponse:
    return _service.chat_with_document(req)
