"""
Controller (FastAPI Router) cho Feature Incident Summarizer.
"""
from fastapi import APIRouter

from features.incident.schema import IncidentSummarizeRequest, IncidentSummarizeResponse
from features.incident.service import IncidentService

router = APIRouter(prefix="/api/v1/ai/incidents", tags=["Incident AI Summarizer"])
_service = IncidentService()


@router.post("/summarize", response_model=IncidentSummarizeResponse)
def summarize_incident(req: IncidentSummarizeRequest) -> IncidentSummarizeResponse:
    return _service.summarize(req)
