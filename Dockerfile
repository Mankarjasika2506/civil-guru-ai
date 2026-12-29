FROM python:3.12-slim

# Install Tesseract OCR binary for Answer Evaluator
RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr \
    && rm -rf /var/lib/apt/lists/*

# Non-root user required by Hugging Face Spaces (UID 1000)
RUN useradd -m -u 1000 user

WORKDIR /app

# Install CPU-only PyTorch first to avoid downloading huge CUDA wheels
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu

# Install lean backend Python dependencies (no Streamlit)
COPY requirements-backend.txt ./
RUN pip install --no-cache-dir -r requirements-backend.txt

# Copy backend API and shared agent modules
COPY --chown=user:user backend ./backend
COPY --chown=user:user SCRIPTS ./SCRIPTS

# Ensure Hugging Face / sentence-transformers cache is writable
ENV HF_HOME=/home/user/.cache/huggingface \
    SENTENCE_TRANSFORMERS_HOME=/home/user/.cache/sentence_transformers \
    PYTHONUNBUFFERED=1 \
    PORT=7860

RUN mkdir -p /home/user/.cache/huggingface /home/user/.cache/sentence_transformers \
    && chown -R user:user /home/user/.cache

USER user

EXPOSE 7860

CMD ["sh", "-c", "uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-7860}"]
