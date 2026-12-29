FROM python:3.12-slim

# Install Tesseract OCR binary for Answer Evaluator
RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr \
    && rm -rf /var/lib/apt/lists/*

# Non-root user for container security
RUN useradd -m -u 1000 user

WORKDIR /app

# Install lightweight ONNX-based backend dependencies (no PyTorch!)
COPY requirements-backend.txt ./
RUN pip install --no-cache-dir -r requirements-backend.txt

# Pre-cache both ONNX models during build so cold starts stay fast & low-RAM
ENV FASTEMBED_CACHE_PATH=/home/user/.cache/fastembed \
    PYTHONUNBUFFERED=1 \
    PORT=10000

RUN mkdir -p /home/user/.cache/fastembed \
    && python -c "from fastembed import TextEmbedding; from fastembed.rerank.cross_encoder import TextCrossEncoder; TextEmbedding('sentence-transformers/all-MiniLM-L6-v2'); TextCrossEncoder('Xenova/ms-marco-MiniLM-L-6-v2')" \
    && chown -R user:user /home/user/.cache

# Copy backend API and shared agent modules
COPY --chown=user:user backend ./backend
COPY --chown=user:user SCRIPTS ./SCRIPTS

USER user

EXPOSE 10000

CMD ["sh", "-c", "uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-10000}"]
