"""
Shared Qdrant client + lightweight ONNX retrieval used by all Civil Guru agents.
Uses FastEmbed (`sentence-transformers/all-MiniLM-L6-v2`) instead of PyTorch
so the backend fits comfortably inside 512 MB RAM free tiers while staying
100% vector-compatible with the existing Qdrant Cloud collections.
"""

import os
from functools import lru_cache
import numpy as np
from dotenv import load_dotenv
from fastembed import TextEmbedding
from qdrant_client import QdrantClient
from qdrant_client.models import Filter, FieldCondition, MatchValue

load_dotenv()

EMBEDDING_MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"

client = QdrantClient(
    url=os.getenv("QDRANT_URL"),
    api_key=os.getenv("QDRANT_API_KEY"),
    timeout=60,
)


@lru_cache(maxsize=1)
def get_embedding_model():
    """Load the shared FastEmbed ONNX embedding model once per process."""
    return TextEmbedding(model_name=EMBEDDING_MODEL_NAME)


def embed_texts(texts):
    """Embed a list of strings -> list of float32 numpy vectors."""
    if not texts:
        return []
    model = get_embedding_model()
    return [np.asarray(vec, dtype=np.float32) for vec in model.embed(texts)]


def embed_text(text):
    """Embed a single string -> 1D float32 numpy vector."""
    return embed_texts([text])[0]


def cosine_sim(query_vec, candidate_vecs):
    """Compute cosine similarity between a 1D vector and a 2D array (or 1D vector)."""
    q = np.asarray(query_vec, dtype=np.float32)
    q_norm = np.linalg.norm(q)
    if q_norm == 0:
        return np.zeros(1, dtype=np.float32)

    c = np.asarray(candidate_vecs, dtype=np.float32)
    if c.ndim == 1:
        c = c.reshape(1, -1)
    c_norms = np.linalg.norm(c, axis=1)
    denom = np.where(c_norms == 0, 1e-12, c_norms * q_norm)
    return (c @ q) / denom


def retrieve_context(question, collection_name, n_results=10):
    try:
        results = client.query_points(
            collection_name=collection_name,
            query=embed_text(question).tolist(),
            limit=n_results
        )
        docs = [hit.payload.get("text", "") for hit in results.points]
        return "\n\n".join(docs)
    except Exception as e:
        print(f"Error retrieving context: {e}")
        return ""


def query_collection(question, collection_name, n_results=10, subject_filter=None, min_score=None):
    query_filter = None
    if subject_filter:
        query_filter = Filter(
            must=[FieldCondition(key="subject", match=MatchValue(value=subject_filter))]
        )
    results = client.query_points(
        collection_name=collection_name,
        query=embed_text(question).tolist(),
        limit=n_results,
        query_filter=query_filter,
        score_threshold=min_score,
    )
    return results.points

def build_references(points):
    """Build references only from chunks that were actually sent to the LLM."""
    refs, seen_urls, pages = [], set(), {}
    for p in points:
        pl = p.payload
        url = pl.get("url")
        if url:
            if url in seen_urls:
                continue
            seen_urls.add(url)
            label = pl.get("title") or f"{pl.get('source', 'Official')} release"
            refs.append({"label": label, "url": url})
        else:
            subject = pl.get("subject", "General").title()
            pages.setdefault(subject, set()).add(str(pl.get("page", "?")))
    for subject, pg in pages.items():
        nums = sorted(pg, key=lambda x: int(x) if x.isdigit() else 0)
        refs.append({"label": f"Textbook corpus: {subject}, pp. {', '.join(nums)}", "url": None})
    return refs