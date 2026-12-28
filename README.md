# Multimodal Deepfake & Media Forensics Platform

An end-to-end multimodal deepfake detection and media forensics platform combining spatial, temporal, audio, and cross-modal lip-sync engines with Dempster-Shafer evidence fusion, empirical ROC threshold calibration, explainability artefacts, and a human-in-the-loop analyst triage workflow.

## Architecture Overview

- **Image Engine (`forensics/image_engine.py`)**: Spatial ResNet-50 classifier with Grad-CAM + 2-D FFT high-frequency residual analyzer (`0.6 * spatial + 0.4 * freq`).
- **Video Engine (`forensics/video_engine.py`)**: ResNet-18 frame feature extractor + 2-layer BiLSTM + 4-head Multi-Head Attention + Farnebäck optical-flow jitter (`0.7 * neural + 0.3 * flow`).
- **Audio Engine (`forensics/audio_engine.py`)**: Dual-branch RawNet2-style waveform (1-D CNN) & mel-spectrogram (2-D CNN) classifier + STFT phase-difference variance cue (`0.6 * neural + 0.4 * phase`).
- **Cross-Modal Sync Engine (`forensics/syncnet_engine.py`)**: SyncNet-style 3-D visual lip-ROI encoder + 2-D MFCC audio encoder producing L2-normalized 128-D embeddings and desync mismatch score.
- **Fusion Engine (`forensics/fusion_engine.py`)**: Dempster-Shafer evidence theory combining belief masses over `{Real, Fake, Omega}` with dual thresholds (`PASS` < `T_low`, `FLAG` > `T_high`, else `HUMAN_TRIAGE`).
- **Calibration Engine (`forensics/calibration.py`)**: ROC sweep over `dataset/validation/{real,fake}` with synthetic Beta fallback when no validation images are present.
- **Explainability (`forensics/explainability.py`)**: Base64 PNG renderers for Grad-CAM overlays, 2-D FFT spectra, mel-spectrograms, frame anomaly timelines, and lip-audio desync curves.
- **Backend API (`backend/`)**: FastAPI REST service with SQLite triage queue (`forensics_triage.db`).
- **Frontend (`frontend/`)**: React + Vite + Tailwind CSS + Chart.js dashboard.
- **Prototype UI (`ui/app.py`)**: Lightweight Streamlit interface.

## Project Structure

```text
.
├── backend/
│   ├── app.py
│   ├── triage_db.py
│   └── routes/
│       ├── analyze.py
│       ├── triage.py
│       └── calibration.py
├── forensics/
│   ├── image_engine.py
│   ├── video_engine.py
│   ├── audio_engine.py
│   ├── syncnet_engine.py
│   ├── fusion_engine.py
│   ├── calibration.py
│   └── explainability.py
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── src/
│       ├── App.jsx
│       ├── main.jsx
│       ├── index.css
│       └── components/
│           ├── Navbar.jsx
│           ├── CyberBackground.jsx
│           ├── LiveConsole.jsx
│           ├── ExplainabilityStudio.jsx
│           ├── ForensicSummaryCard.jsx
│           ├── TriageQueue.jsx
│           └── CalibrationStats.jsx
├── ui/app.py
├── checkpoints/          # Place trained .pth model weights here
├── tests/
│   ├── conftest.py
│   ├── test_phase1_forensics.py
│   ├── test_phase2_backend.py
│   └── test_phase3_calibration.py
├── prepare_audio_dataset.py
├── run_system.py
├── requirements.txt
├── Dockerfile
└── docker-compose.yml
```

## Quick Start

### 1. Python Backend Dependencies
```bash
pip install -r requirements.txt
```

### 2. Frontend Dependencies
```bash
cd frontend
npm install
cd ..
```

### 3. Run Both Services
```bash
python run_system.py
```
- **React Dashboard**: http://localhost:5173
- **FastAPI Docs**: http://localhost:8000/docs

### 4. Run Streamlit Prototype (Optional)
```bash
streamlit run ui/app.py
```

### 5. Run Automated Tests
```bash
pytest tests/
```

### 6. Docker
```bash
docker-compose up --build
```

## Notes

- **Trained Checkpoints**: Place trained `best_image_model.pth`, `best_video_model.pth`, `best_audio_model.pth`, and `best_syncnet_model.pth` files in `checkpoints/`. When checkpoints are absent, the engines run using ImageNet-pretrained backbones and initialized heads so all API endpoints and tests continue to work.
- **Validation Data & Calibration**: Populate `dataset/validation/real/` and `dataset/validation/fake/` with JPG/PNG files for empirical calibration. If those folders are empty, `ROCCalibrationEngine` falls back to synthetic Beta distributions (`is_synthetic_fallback: true`) and surfaces a warning banner in the ROC Calibration tab.
- **Decision Support**: Outputs are calibrated probability-like risk estimates intended to support human analyst review rather than act as autonomous or legal proof.
