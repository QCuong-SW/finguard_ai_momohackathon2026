"""
Controller (FastAPI Router) cho Feature Scam Intelligence (Text, URL, Image & Universal Files).
"""
from typing import Optional
from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from features.scam.schema import ScamAnalyzeRequest, ScamAnalyzeResponse
from features.scam.service import ScamService

router = APIRouter(prefix="/api/v1/ai/scam", tags=["Scam Intelligence"])
_service = ScamService()

_MAX_FILE_BYTES = 15 * 1024 * 1024  # 15MB


@router.post("/analyze", response_model=ScamAnalyzeResponse)
def analyze_scam(req: ScamAnalyzeRequest) -> ScamAnalyzeResponse:
    return _service.analyze(req)


@router.post("/analyze-image", response_model=ScamAnalyzeResponse)
async def analyze_scam_image(
    file: UploadFile = File(...),
    context: Optional[str] = Form(default=None),
) -> ScamAnalyzeResponse:
    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Tệp ảnh trống.")
    if len(file_bytes) > _MAX_FILE_BYTES:
        raise HTTPException(status_code=413, detail="Tệp vượt quá giới hạn 15MB.")

    return _service.analyze_file(
        filename=file.filename or "screenshot.png",
        file_bytes=file_bytes,
        provided_mime=file.content_type,
        context=context,
    )


@router.post("/analyze-file", response_model=ScamAnalyzeResponse)
async def analyze_scam_file(
    file: UploadFile = File(...),
    context: Optional[str] = Form(default=None),
) -> ScamAnalyzeResponse:
    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Tệp tải lên trống.")
    if len(file_bytes) > _MAX_FILE_BYTES:
        raise HTTPException(status_code=413, detail="Tệp vượt quá giới hạn 15MB.")

    return _service.analyze_file(
        filename=file.filename or "document",
        file_bytes=file_bytes,
        provided_mime=file.content_type,
        context=context,
    )
