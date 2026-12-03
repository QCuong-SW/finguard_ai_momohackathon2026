"""
Read-Only Fixed Domain Vector Store (ChromaDB + Hybrid BM25-RRF tiếng Việt).
- Chỉ quản lý 2 collection cố định: `scam_domain_kb` và `finance_rules_kb`.
- Tuyệt đối KHÔNG cung cấp API cho user ghi/chỉnh sửa dữ liệu ở runtime.
- Hỗ trợ 2 chiến lược truy xuất:
  1. `baseline`: ChromaDB dense cosine (hoặc raw lexical cosine khi chưa cài chromadb).
  2. `hybrid` (mặc định): Kết hợp BM25 (có chuẩn hóa dấu tiếng Việt, lọc stopword, bigram từ ghép
     và tăng trọng số tiêu đề) + Dense/TF-IDF Cosine thông qua Reciprocal Rank Fusion (RRF).
"""
import logging
import math
import re
import unicodedata
from collections import Counter
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

from core.config import settings
from core.kb_loader import KBChunk, load_markdown_chunks

logger = logging.getLogger("ReadOnlyVectorStore")

_TOKEN_RE = re.compile(r"[a-z0-9_]+", re.UNICODE)
_RAW_TOKEN_RE = re.compile(r"\w+", re.UNICODE)

# Stopwords tiếng Việt phổ biến (dạng không dấu) để giảm nhiễu khi tính IDF/BM25
_VI_STOPWORDS = frozenset({
    "va", "cua", "la", "cac", "nhung", "mot", "cho", "khi", "voi", "trong",
    "tai", "den", "tu", "duoc", "bi", "co", "khong", "da", "se", "dang",
    "nay", "do", "de", "nhu", "ve", "theo", "hay", "hoac", "neu", "thi",
    "nguoi", "ban", "toi", "minh", "anh", "chi", "em", "nha", "ngay", "thang",
    "nam", "sau", "truoc", "tren", "duoi", "qua", "lai", "ra", "vao", "len",
    "xuong", "viec", "su", "so", "muc", "loai", "cac", "the", "rat", "chi",
})


def fold_vietnamese(text: str) -> str:
    """Chuyển tiếng Việt có dấu sang chữ thường không dấu (đ -> d) để khớp cả văn bản có/không dấu."""
    lowered = (text or "").lower().replace("đ", "d")
    decomposed = unicodedata.normalize("NFD", lowered)
    return "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")


def tokenize_vi_hybrid(text: str, include_bigrams: bool = True) -> List[str]:
    """Tách từ tiếng Việt không dấu + loại stopword + sinh bigram cụm từ ghép (vd: phat_nguoi, bat_coc)."""
    folded = fold_vietnamese(text)
    raw_tokens = [t for t in _TOKEN_RE.findall(folded) if len(t) >= 2]
    unigrams = [t for t in raw_tokens if t not in _VI_STOPWORDS]
    if not include_bigrams or len(unigrams) < 2:
        return unigrams or raw_tokens
    bigrams = [f"{unigrams[i]}_{unigrams[i + 1]}" for i in range(len(unigrams) - 1)]
    return unigrams + bigrams


@dataclass(frozen=True)
class RetrievedChunk:
    chunk_id: str
    code: str
    title: str
    source_file: str
    content: str
    score: float
    source_urls: Tuple[str, ...] = field(default_factory=tuple)


@dataclass
class _BM25Index:
    chunks: List[KBChunk]
    doc_term_freqs: List[Counter]
    doc_lengths: List[int]
    avg_dl: float
    idf: Dict[str, float]
    tfidf_norms: List[float]


class FixedDomainVectorStore:
    """
    Kho Vector cố định, chỉ đọc ở runtime.
    Dữ liệu chỉ được nạp từ `knowledge_base/` thông qua `ingest_fixed_kb()`.
    """

    ALLOWED_COLLECTIONS = {
        settings.scam_collection_name: ("scam", settings.scam_kb_dir),
        settings.finance_collection_name: ("finance", settings.finance_kb_dir),
    }

    def __init__(self, default_strategy: str = "hybrid"):
        self._chroma_client = None
        self._memory_cache: Dict[str, List[KBChunk]] = {}
        self._bm25_indices: Dict[str, _BM25Index] = {}
        self._chunks_by_code: Dict[str, KBChunk] = {}
        self._backend = "memory-fallback"
        self.default_strategy = default_strategy

        try:
            import chromadb  # type: ignore

            settings.vector_store_dir.mkdir(parents=True, exist_ok=True)
            self._chroma_client = chromadb.PersistentClient(
                path=str(settings.vector_store_dir)
            )
            self._backend = "chromadb"
            logger.info(
                "Khởi tạo ChromaDB PersistentClient tại %s", settings.vector_store_dir
            )
        except ImportError:
            logger.warning(
                "Chưa cài `chromadb` — tạm dùng in-memory hybrid BM25-RRF. "
                "Chạy `pip install -r requirements.txt` để bật ChromaDB thật."
            )
        except Exception as exc:
            logger.warning(
                "Không thể mở ChromaDB (%s) — tạm dùng in-memory hybrid BM25-RRF.", exc,
            )

    @property
    def backend(self) -> str:
        return self._backend

    def _build_bm25_index(self, chunks: List[KBChunk]) -> _BM25Index:
        doc_term_freqs: List[Counter] = []
        doc_lengths: List[int] = []
        df: Counter = Counter()

        for chunk in chunks:
            # Tăng trọng số tiêu đề + mã điều khoản (x2) vì mang mật độ ngữ nghĩa cao nhất
            title_tokens = tokenize_vi_hybrid(f"{chunk.code} {chunk.title}", include_bigrams=True)
            body_tokens = tokenize_vi_hybrid(chunk.content, include_bigrams=True)
            combined = body_tokens + title_tokens
            tf = Counter(combined)
            doc_term_freqs.append(tf)
            doc_lengths.append(len(combined))
            for term in tf.keys():
                df[term] += 1

        n_docs = max(len(chunks), 1)
        avg_dl = (sum(doc_lengths) / n_docs) if doc_lengths else 1.0
        idf: Dict[str, float] = {}
        for term, doc_freq in df.items():
            idf[term] = math.log(1.0 + (n_docs - doc_freq + 0.5) / (doc_freq + 0.5))

        tfidf_norms: List[float] = []
        for tf in doc_term_freqs:
            norm = math.sqrt(sum((cnt * idf.get(t, 0.0)) ** 2 for t, cnt in tf.items())) or 1.0
            tfidf_norms.append(norm)

        return _BM25Index(
            chunks=chunks,
            doc_term_freqs=doc_term_freqs,
            doc_lengths=doc_lengths,
            avg_dl=avg_dl,
            idf=idf,
            tfidf_norms=tfidf_norms,
        )

    def ingest_fixed_kb(self, reset: bool = True) -> Dict[str, int]:
        """
        Nạp cố định toàn bộ file Markdown từ `knowledge_base/` vào 2 collection.
        Chỉ gọi từ `scripts/ingest_kb.py` hoặc lúc khởi động server nếu DB chưa có dữ liệu.
        """
        stats: Dict[str, int] = {}
        self._chunks_by_code.clear()

        for collection_name, (domain, kb_dir) in self.ALLOWED_COLLECTIONS.items():
            chunks = load_markdown_chunks(kb_dir, domain=domain)
            self._memory_cache[collection_name] = chunks
            self._bm25_indices[collection_name] = self._build_bm25_index(chunks)
            for c in chunks:
                self._chunks_by_code[c.code.upper()] = c
            stats[collection_name] = len(chunks)

            if self._chroma_client is not None:
                if reset:
                    try:
                        self._chroma_client.delete_collection(name=collection_name)
                    except Exception:
                        pass

                collection = self._chroma_client.get_or_create_collection(
                    name=collection_name,
                    metadata={"hnsw:space": "cosine", "domain": domain, "read_only": "true"},
                )
                if chunks:
                    collection.upsert(
                        ids=[c.chunk_id for c in chunks],
                        documents=[c.content for c in chunks],
                        metadatas=[c.to_metadata() for c in chunks],
                    )
                logger.info(
                    "Đã ingest %d chunks vào ChromaDB collection `%s`.",
                    len(chunks),
                    collection_name,
                )

        return stats

    def ensure_ready(self) -> None:
        """
        Đảm bảo 2 collection cố định đã sẵn sàng để đọc (Read-Only).
        Nếu chưa được ingest thì tự động nạp 1 lần từ `knowledge_base/`.
        """
        if not self._memory_cache or not self._bm25_indices:
            self.ingest_fixed_kb(reset=False)
            return

        if self._chroma_client is not None:
            needs_ingest = False
            for collection_name in self.ALLOWED_COLLECTIONS:
                try:
                    col = self._chroma_client.get_collection(name=collection_name)
                    if col.count() == 0:
                        needs_ingest = True
                except Exception:
                    needs_ingest = True
            if needs_ingest:
                self.ingest_fixed_kb(reset=False)

    def get_all_valid_codes(self) -> Dict[str, KBChunk]:
        self.ensure_ready()
        return dict(self._chunks_by_code)

    def get_chunk_by_code(self, code: str) -> Optional[KBChunk]:
        self.ensure_ready()
        return self._chunks_by_code.get((code or "").strip().upper())

    def search(
        self,
        collection_name: str,
        query: str,
        top_k: Optional[int] = None,
    ) -> List[RetrievedChunk]:
        """Truy vấn CHỈ ĐỌC (Read-Only) trên 1 trong 2 collection cố định bằng chiến lược mặc định."""
        return self.search_with_strategy(
            collection_name=collection_name,
            query=query,
            top_k=top_k,
            strategy=self.default_strategy,
        )

    def search_with_strategy(
        self,
        collection_name: str,
        query: str,
        top_k: Optional[int] = None,
        strategy: str = "hybrid",
    ) -> List[RetrievedChunk]:
        if collection_name not in self.ALLOWED_COLLECTIONS:
            raise ValueError(
                f"Collection không hợp lệ: {collection_name}. "
                f"Chỉ cho phép: {list(self.ALLOWED_COLLECTIONS.keys())}"
            )

        self.ensure_ready()
        k = top_k or settings.default_top_k
        cleaned_query = (query or "").strip()
        if not cleaned_query:
            return []

        if strategy == "baseline":
            if self._chroma_client is not None:
                return self._search_chroma(collection_name, cleaned_query, k)
            return self._search_memory_baseline(collection_name, cleaned_query, k)

        # Chiến lược Hybrid RRF: BM25 (accent-folded + bigrams) + Dense/TF-IDF Cosine
        pool_k = max(k * 3, 15)
        bm25_hits = self._search_bm25(collection_name, cleaned_query, pool_k)
        secondary_hits = (
            self._search_chroma(collection_name, cleaned_query, pool_k)
            if self._chroma_client is not None
            else self._search_tfidf_cosine(collection_name, cleaned_query, pool_k)
        )
        return self._rrf_fuse([bm25_hits, secondary_hits], top_k=k, rrf_k=60)

    def _rrf_fuse(
        self,
        ranked_lists: List[List[RetrievedChunk]],
        top_k: int,
        rrf_k: int = 60,
    ) -> List[RetrievedChunk]:
        rrf_scores: Dict[str, float] = {}
        chunk_map: Dict[str, RetrievedChunk] = {}

        for ranked in ranked_lists:
            for rank, item in enumerate(ranked, start=1):
                rrf_scores[item.chunk_id] = rrf_scores.get(item.chunk_id, 0.0) + 1.0 / (rrf_k + rank)
                if item.chunk_id not in chunk_map:
                    chunk_map[item.chunk_id] = item

        if not rrf_scores:
            return []

        max_rrf = max(rrf_scores.values()) or 1.0
        fused: List[RetrievedChunk] = []
        for cid, raw_score in sorted(rrf_scores.items(), key=lambda kv: kv[1], reverse=True)[:top_k]:
            base = chunk_map[cid]
            fused.append(
                RetrievedChunk(
                    chunk_id=base.chunk_id,
                    code=base.code,
                    title=base.title,
                    source_file=base.source_file,
                    content=base.content,
                    score=round(raw_score / max_rrf, 4),
                    source_urls=base.source_urls,
                )
            )
        return fused

    def _search_bm25(
        self, collection_name: str, query: str, top_k: int, k1: float = 1.5, b: float = 0.75
    ) -> List[RetrievedChunk]:
        idx = self._bm25_indices.get(collection_name)
        if not idx or not idx.chunks:
            return []

        q_tokens = tokenize_vi_hybrid(query, include_bigrams=True)
        if not q_tokens:
            return []

        scored: List[RetrievedChunk] = []
        for i, chunk in enumerate(idx.chunks):
            tf = idx.doc_term_freqs[i]
            dl = idx.doc_lengths[i]
            score = 0.0
            for term in q_tokens:
                freq = tf.get(term, 0)
                if freq == 0:
                    continue
                idf = idx.idf.get(term, 0.0)
                denom = freq + k1 * (1.0 - b + b * (dl / max(idx.avg_dl, 1.0)))
                # Thưởng nhẹ thêm cho bigram khớp chính xác cụm từ chuyên ngành
                weight = 1.4 if "_" in term else 1.0
                score += weight * idf * (freq * (k1 + 1.0)) / denom

            if score > 0:
                scored.append(
                    RetrievedChunk(
                        chunk_id=chunk.chunk_id,
                        code=chunk.code,
                        title=chunk.title,
                        source_file=chunk.source_file,
                        content=chunk.content,
                        score=round(score, 4),
                        source_urls=chunk.source_urls,
                    )
                )

        scored.sort(key=lambda item: item.score, reverse=True)
        return scored[:top_k]

    def _search_tfidf_cosine(
        self, collection_name: str, query: str, top_k: int
    ) -> List[RetrievedChunk]:
        idx = self._bm25_indices.get(collection_name)
        if not idx or not idx.chunks:
            return []

        q_counts = Counter(tokenize_vi_hybrid(query, include_bigrams=True))
        if not q_counts:
            return []

        q_weights = {t: cnt * idx.idf.get(t, 0.0) for t, cnt in q_counts.items() if t in idx.idf}
        q_norm = math.sqrt(sum(w * w for w in q_weights.values())) or 1.0

        scored: List[RetrievedChunk] = []
        for i, chunk in enumerate(idx.chunks):
            tf = idx.doc_term_freqs[i]
            dot = sum(
                q_w * (tf[t] * idx.idf.get(t, 0.0))
                for t, q_w in q_weights.items()
                if t in tf
            )
            score = round(dot / (q_norm * idx.tfidf_norms[i]), 4)
            if score > 0:
                scored.append(
                    RetrievedChunk(
                        chunk_id=chunk.chunk_id,
                        code=chunk.code,
                        title=chunk.title,
                        source_file=chunk.source_file,
                        content=chunk.content,
                        score=score,
                        source_urls=chunk.source_urls,
                    )
                )

        scored.sort(key=lambda item: item.score, reverse=True)
        return scored[:top_k]

    def _search_chroma(
        self, collection_name: str, query: str, top_k: int
    ) -> List[RetrievedChunk]:
        collection = self._chroma_client.get_collection(name=collection_name)
        count = collection.count()
        if count == 0:
            return []

        result = collection.query(
            query_texts=[query],
            n_results=min(top_k, count),
            include=["documents", "metadatas", "distances"],
        )

        ids = result.get("ids", [[]])[0]
        docs = result.get("documents", [[]])[0]
        metas = result.get("metadatas", [[]])[0]
        distances = result.get("distances", [[]])[0]

        retrieved: List[RetrievedChunk] = []
        for cid, doc, meta, dist in zip(ids, docs, metas, distances):
            score = max(0.0, round(1.0 - float(dist), 4))
            urls = tuple(u for u in (meta.get("source_urls", "") or "").split(",") if u)
            retrieved.append(
                RetrievedChunk(
                    chunk_id=cid,
                    code=meta.get("code", ""),
                    title=meta.get("title", ""),
                    source_file=meta.get("source_file", ""),
                    content=doc,
                    score=score,
                    source_urls=urls,
                )
            )
        return retrieved

    def _search_memory_baseline(
        self, collection_name: str, query: str, top_k: int
    ) -> List[RetrievedChunk]:
        chunks = self._memory_cache.get(collection_name, [])
        if not chunks:
            return []

        q_tokens = Counter(_RAW_TOKEN_RE.findall(query.lower()))
        q_norm = math.sqrt(sum(v * v for v in q_tokens.values())) or 1.0

        scored: List[RetrievedChunk] = []
        for chunk in chunks:
            c_tokens = Counter(_RAW_TOKEN_RE.findall(chunk.content.lower()))
            c_norm = math.sqrt(sum(v * v for v in c_tokens.values())) or 1.0
            dot = sum(q_tokens[t] * c_tokens[t] for t in q_tokens if t in c_tokens)
            score = round(dot / (q_norm * c_norm), 4)
            if score > 0:
                scored.append(
                    RetrievedChunk(
                        chunk_id=chunk.chunk_id,
                        code=chunk.code,
                        title=chunk.title,
                        source_file=chunk.source_file,
                        content=chunk.content,
                        score=score,
                        source_urls=chunk.source_urls,
                    )
                )

        scored.sort(key=lambda item: item.score, reverse=True)
        return scored[:top_k]


# Singleton Read-Only Vector Store dùng chung cho các feature repositories
vector_store = FixedDomainVectorStore()
