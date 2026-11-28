"""
HTTP wrapper around the DentIA RAG retrieval (rag/dentia_rag), speaking the same contract as
rag-mock: POST /search {query, top_k, min_score?} and GET /health.

It only does RETRIEVAL (embedding with bge-m3, French->English query expansion, evidence-type
bonus, minimum score, scope gate). The ANSWER is written by the DentIA backend, as before,
so the slow local generation of rag/ is not used.

Run from the rag/ folder (same venv as the module, plus fastapi and uvicorn):
    pip install fastapi "uvicorn[standard]"
    uvicorn service:app --port 8003
Then in backend/.env:  RAG_URL=http://localhost:8003
The watch agent also calls /pubmed and /ingest on RAG_URL: this wrapper forwards them to the
old rag-mock service (LEGACY_RAG_URL, default http://127.0.0.1:8001), which must keep running.
Needs Ollama running with the embedding model (ollama pull bge-m3) and, for French
questions, the model named in LLM_MODEL (qwen2.5:3b) to translate the question.
"""
import os

import httpx
from fastapi import FastAPI, Request, Response
from pydantic import BaseModel, Field

from dentia_rag.embed import load_env
from dentia_rag.generate import detect_language
from dentia_rag.query import GATE_BELOW, expand_queries, in_scope
from dentia_rag.retrieve import DEFAULT_MIN_SCORE, retrieve
from dentia_rag.store import get_collection

load_env()
app = FastAPI(title="DentIA RAG (retrieval wrapper)", version="1.0")


def _collection():
    return get_collection(os.environ.get("CHROMA_PATH", "chroma_db"),
                          os.environ.get("COLLECTION_NAME", "denti_documents"))


class SearchRequest(BaseModel):
    query: str = Field(min_length=1, max_length=4000)
    top_k: int = Field(default=3, ge=1, le=10)
    language: str | None = None
    min_score: float | None = Field(default=None, ge=0, le=1)


def _link(meta: dict) -> str:
    if meta.get("url"):
        return meta["url"]
    if meta.get("pmid"):
        return f"https://pubmed.ncbi.nlm.nih.gov/{meta['pmid']}/"
    if meta.get("doi"):
        return f"https://doi.org/{meta['doi']}"
    return ""


@app.get("/health")
def health():
    return {"status": "ok", "mock": False, "chunks": _collection().count(),
            "min_score": DEFAULT_MIN_SCORE, "engine": "dentia_rag (bge-m3)"}


@app.post("/search")
def search(req: SearchRequest):
    model = os.environ.get("LLM_MODEL", "qwen2.5:3b")
    url = os.environ.get("OLLAMA_URL", "http://localhost:11434")
    min_score = DEFAULT_MIN_SCORE if req.min_score is None else req.min_score

    extra = expand_queries(req.query, detect_language(req.query), model, url)   # [] for English
    hits = retrieve(req.query, k=req.top_k, min_score=min_score, extra_queries=extra)
    if hits and hits[0]["score"] < GATE_BELOW and not in_scope(req.query, extra, model, url):
        hits = []                                           # borderline match and not a dental question

    results = []
    for h in hits:
        m = h["meta"]
        year = m.get("year")
        results.append({
            "id": h["id"],
            "title": h["citation"],                         # "title, p.25" for PDFs
            "authors": m.get("organization") or "",
            "journal": m.get("evidence_type") or "",
            "year": int(year) if str(year).isdigit() else None,
            "doi": m.get("doi") or None,
            "url": _link(m),
            "passage": h["text"],
            "score": round(h["score"], 3),
        })
    return {"query": req.query, "results": results, "insufficient_evidence": len(results) == 0}


LEGACY = os.environ.get("LEGACY_RAG_URL", "http://127.0.0.1:8001")


@app.post("/pubmed")
@app.post("/ingest")
async def forward_to_legacy(request: Request):
    """The watch agent needs these two; they live in rag-mock (port 8001)."""
    async with httpx.AsyncClient(timeout=300) as client:
        r = await client.post(LEGACY + request.url.path, content=await request.body(),
                              headers={"Content-Type": "application/json",
                                       "X-Admin-Key": request.headers.get("x-admin-key", "")})
    return Response(content=r.content, status_code=r.status_code, media_type="application/json")
