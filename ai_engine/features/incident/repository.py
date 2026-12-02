"""
Repository (Read-Only RAG Retriever) cho Feature Incident Summarizer.
Truy vấn quy trình "Giờ vàng" & trình báo sự cố từ `scam_domain_kb`.
"""
from core.config import settings
from core.vector_store import vector_store


class IncidentRepository:
    def retrieve_playbook(self) -> str:
        chunks = vector_store.search(
            collection_name=settings.scam_collection_name,
            query="quy trình giờ vàng trình báo công an khóa thẻ bằng chứng sao kê sự cố lừa đảo",
            top_k=3,
        )
        if not chunks:
            return "Chưa có quy trình ứng cứu sự cố."
        return "\n\n---\n\n".join(c.content for c in chunks)
