# Multi-stage Docker build for Multimodal Deepfake & Media Forensics Platform
FROM python:3.11-slim

WORKDIR /app

# Install system dependencies (OpenCV & Audio libraries)
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    libsm6 \
    libxext6 \
    libgl1 \
    libsndfile1 \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000 8501

CMD ["python", "run_system.py"]
