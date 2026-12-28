from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os

from backend.routes import analyze, triage, calibration

app = FastAPI(
    title="Multimodal Deepfake & Media Forensics Platform API",
    description=(
        "Enterprise-grade REST API for multi-modal media authenticity detection, "
        "SyncNet audio-visual consistency verification, empirical ROC calibration, "
        "and human-in-the-loop triage queue management."
    ),
    version="1.0.0",
)

# Enable CORS for Streamlit / Frontend Clients
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(analyze.router)
app.include_router(triage.router)
app.include_router(calibration.router)


@app.get("/")
def read_root():
    return {
        "status": "ONLINE",
        "service": "Multimodal Deepfake & Media Forensics Platform",
        "version": "1.0.0",
        "docs_url": "/docs",
    }


@app.get("/api/v1/health")
def health_check():
    try:
        import torch

        gpu_available = bool(torch.cuda.is_available())
    except Exception:
        gpu_available = False

    return {
        "status": "HEALTHY",
        "gpu_available": gpu_available,
        "active_modules": [
            "Spatial_ResNet_CNN",
            "FFT_Frequency_Analyzer",
            "Video_BiLSTM_Attention",
            "RawNet2_Audio_Classifier",
            "SyncNet_Cross_Modal_Layer",
            "ROC_Calibrated_Fusion_Engine",
            "Human_Triage_Database",
        ],
    }
