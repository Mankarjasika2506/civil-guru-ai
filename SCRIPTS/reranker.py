from functools import lru_cache
from sentence_transformers import CrossEncoder


@lru_cache(maxsize=1)
def get_reranker_model():
    """Load the cross-encoder reranker once per process."""
    return CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2")


def rerank_chunks(query, chunks, top_k=5):
    if not chunks:
        return []

    candidates = chunks[:15]
    reranker_model = get_reranker_model()

    pairs = [[query, chunk] for chunk in candidates]
    scores = reranker_model.predict(pairs)

    ranked = sorted(
        zip(scores, candidates),
        key=lambda x: x[0],
        reverse=True
    )

    best_chunks = [chunk for score, chunk in ranked[:top_k]]
    print(f"✅ Reranked {len(candidates)} chunks → top {top_k} selected")
    return best_chunks


def rerank_points(query, points, top_k=5):
    """Rerank Qdrant ScoredPoint objects while preserving payload/metadata."""
    if not points:
        return []

    candidates = [p for p in points[:15] if (p.payload or {}).get("text")]
    if not candidates:
        return []

    reranker_model = get_reranker_model()
    pairs = [[query, p.payload["text"]] for p in candidates]
    scores = reranker_model.predict(pairs)

    ranked = sorted(
        zip(scores, candidates),
        key=lambda x: x[0],
        reverse=True
    )

    best_points = [p for score, p in ranked[:top_k]]
    print(f"✅ Reranked {len(candidates)} points → top {top_k} selected")
    return best_points