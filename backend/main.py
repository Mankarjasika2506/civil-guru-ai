"""
Civil Guru FastAPI Backend

Exposes the four UPSC preparation agents over a clean JSON API:
  - GET  /api/health
  - POST /api/syllabus
  - POST /api/fact-check
  - POST /api/evaluate
  - POST /api/generate
"""

import asyncio
import os
import sys
import tempfile
import time
from collections import defaultdict, deque
from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# Ensure SCRIPTS/ modules are importable regardless of working directory
ROOT_DIR = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = ROOT_DIR / "SCRIPTS"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]
RATE_LIMIT_PER_MINUTE = int(os.getenv("RATE_LIMIT_PER_MINUTE", "30"))
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png"}
ALLOWED_IMAGE_MIMES = {"image/jpeg", "image/jpg", "image/png"}

_rate_buckets: dict[str, deque[float]] = defaultdict(deque)


def rate_limit(request: Request) -> None:
    """Simple per-IP sliding-window rate limiter (60s window)."""
    if RATE_LIMIT_PER_MINUTE <= 0:
        return
    client_ip = request.client.host if request.client else "unknown"
    now = time.monotonic()
    bucket = _rate_buckets[client_ip]
    cutoff = now - 60.0
    while bucket and bucket[0] < cutoff:
        bucket.popleft()
    if len(bucket) >= RATE_LIMIT_PER_MINUTE:
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded ({RATE_LIMIT_PER_MINUTE} requests/minute). Please wait and try again.",
        )
    bucket.append(now)


app = FastAPI(
    title="Civil Guru API",
    description="AI-powered UPSC exam preparation backend (Qdrant Cloud + Groq)",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


# ── Schemas ──

class ReferenceItem(BaseModel):
    label: str
    url: Optional[str] = None


class SyllabusRequest(BaseModel):
    topic: str = Field(..., min_length=2, max_length=500)


class SyllabusResponse(BaseModel):
    gs_paper: str
    also_relevant: Optional[str] = None
    confidence: float = 0.0
    subject: str
    topic: str
    subtopic: str = ""
    relevance: str = ""
    question_types: list[str] = Field(default_factory=list)
    related_topics: list[str] = Field(default_factory=list)
    sources: list[str] = Field(default_factory=list)
    references: list[ReferenceItem] = Field(default_factory=list)


class FactCheckRequest(BaseModel):
    claim: str = Field(..., min_length=5, max_length=1500)


class FactCheckResponse(BaseModel):
    verdict: str
    reason: Optional[str] = None
    full_report: str
    evidence_count: int = 0
    references: list[ReferenceItem] = Field(default_factory=list)


class ScoreItem(BaseModel):
    criterion: str
    score: Optional[int] = None
    max: int


class EvaluateResponse(BaseModel):
    question: str
    extracted_text: str
    scores: list[ScoreItem]
    total: Optional[int] = None
    partial_total: int
    max_total: int = 15
    all_parsed: bool
    strengths: str
    weaknesses: str
    improvements: str
    ocr_note: str
    report: str


class GenerateRequest(BaseModel):
    question: str = Field(..., min_length=5, max_length=1500)


class GenerateResponse(BaseModel):
    subject: str
    similarity: float
    answer: str
    references: list[ReferenceItem] = Field(default_factory=list)


# ── Endpoints ──

@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "groq_configured": bool(os.getenv("GROQ_API_KEY")),
        "qdrant_configured": bool(os.getenv("QDRANT_URL") and os.getenv("QDRANT_API_KEY")),
    }


@app.post("/api/syllabus", response_model=SyllabusResponse, dependencies=[Depends(rate_limit)])
async def syllabus_endpoint(payload: SyllabusRequest):
    from syllabus_mapper import map_to_syllabus

    topic = payload.topic.strip()
    if not topic:
        raise HTTPException(status_code=400, detail="Topic cannot be empty.")

    result = await asyncio.to_thread(map_to_syllabus, topic)
    if not result:
        raise HTTPException(status_code=500, detail="Syllabus mapping failed.")
    return result


@app.post("/api/fact-check", response_model=FactCheckResponse, dependencies=[Depends(rate_limit)])
async def fact_check_endpoint(payload: FactCheckRequest):
    from fact_checker import verify_claim

    claim = payload.claim.strip()
    if not claim:
        raise HTTPException(status_code=400, detail="Claim cannot be empty.")

    result = await asyncio.to_thread(verify_claim, claim)
    return result


@app.post("/api/evaluate", response_model=EvaluateResponse, dependencies=[Depends(rate_limit)])
async def evaluate_endpoint(
    question: str = Form(..., min_length=5, max_length=1000),
    file: UploadFile = File(...),
):
    from answer_evaluator_ocr import evaluate_handwritten_answer_structured

    q_text = question.strip()
    if not q_text:
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTS:
        raise HTTPException(status_code=400, detail="Only JPG, JPEG, and PNG images are supported.")
    if file.content_type and file.content_type.lower() not in ALLOWED_IMAGE_MIMES:
        raise HTTPException(status_code=400, detail="Invalid image content type.")

    content = await file.read(MAX_UPLOAD_BYTES + 1)
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds the 5 MB limit.")

    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
            tmp.write(content)
            temp_path = tmp.name

        data, error = await asyncio.to_thread(evaluate_handwritten_answer_structured, temp_path, q_text)
        if error:
            raise HTTPException(status_code=422, detail=error)
        return data
    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)


@app.post("/api/generate", response_model=GenerateResponse, dependencies=[Depends(rate_limit)])
async def generate_endpoint(payload: GenerateRequest):
    from answer_generator import generate_answer

    question = payload.question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    result = await asyncio.to_thread(generate_answer, question)
    if result.get("error"):
        raise HTTPException(status_code=502, detail=result["error"])
    return {
        "subject": result["subject"],
        "similarity": result["similarity"],
        "answer": result["answer"],
        "references": result["references"],
    }
