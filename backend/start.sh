#!/bin/sh
# Start script for Railway deployment

# Use PORT environment variable from Railway, default to 8000
PORT=${PORT:-8000}

# Run the application
cd /app/src || cd src
exec python -m uvicorn app.main:app --host 0.0.0.0 --port "$PORT"

