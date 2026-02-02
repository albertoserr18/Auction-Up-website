FROM python:3.12-slim

# Prevent Python from buffering stdout/stderr
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PYTHONPATH=/app/src

WORKDIR /app

# System deps (optional, but useful for building some wheels)
RUN apt-get update -y && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements and install
COPY requirements.txt /app/requirements.txt
RUN pip install --upgrade pip && \
    pip install -r /app/requirements.txt

# Copy source
COPY src /app/src

# Railway provides PORT environment variable
ENV PORT=8000

# Expose port (Railway will use PORT env var for actual binding)
EXPOSE 8000

# Run the app with uvicorn, using PORT from environment
# PYTHONPATH is set to /app/src so we can import app.main
CMD sh -c "python -m uvicorn app.main:app --host 0.0.0.0 --port \${PORT:-8000}"


