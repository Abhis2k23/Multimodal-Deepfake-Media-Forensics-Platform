# Multimodal Deepfake & Media Forensics Platform

![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![PyTorch](https://img.shields.io/badge/PyTorch-2.0%2B-EE4C2C?logo=pytorch&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.95%2B-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-Audit_DB-003B57?logo=sqlite&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

An end-to-end multimodal deepfake detection and media forensics studio combining **spatial**, **temporal**, **audio**, and **cross-modal lip-sync** engines with **Dempster-Shafer evidence fusion**, **empirical ROC threshold calibration**, **visual explainability**, and a **human-in-the-loop analyst triage workflow**.

> **Overview Deck:** [docs/Multimodal_Deepfake_Forensics_Platform.pdf](docs/Multimodal_Deepfake_Forensics_Platform.pdf)

---

## Key Highlights

- **4 Complementary Forensic Engines** — each pairs a deep neural backbone with a training-independent signal-processing cue.
- **Cross-Modal Lip-Audio Verification** — SyncNet-style dual encoder detects dubbed, re-voiced, or out-of-sync talking-head videos.
- **Uncertainty-Aware Fusion** — Dempster-Shafer belief theory explicitly tracks `Bel(Fake)`, `Bel(Real)`, `Unknown (Ω)`, `Pl(Fake)`, and inter-engine conflict factor `K`.
- **Dual-Threshold Triage Routing** — automatically assigns `PASS` (`< T_low`), `FLAG` (`> T_high`), or `HUMAN_TRIAGE` (routed to persistent SQLite queue).
- **Obsidian Dark AI-Studio Dashboard** — `Overview`, `Live Console` (semi-circular risk gauge, horizontal threshold chart, sticky Findings Summary, collapsible raw signals), `Explainability Studio` (Side-by-Side & draggable **Compare Slider** for Grad-CAM / 2D FFT), `Triage Queue` (KPI strip, **slide-over inspection drawer**, CSV export), and `ROC Calibration` (interactive threshold sweep & live recalibration).

---

## System Architecture

```mermaid
flowchart LR
    U["Uploaded Media\n(JPG/PNG · MP4/AVI · WAV/MP3/FLAC)"] --> API["FastAPI Router\n/api/v1/analyze/*"]
    API --> IMG["Image Engine\nResNet-50 + 2D FFT"]
    API --> VID["Video Engine\nResNet-18 + BiLSTM + Flow"]
    API --> AUD["Audio Engine\nRawNet2 + STFT Phase"]
    API --> SYN["SyncNet Engine\nLip-ROI + MFCC"]

    IMG --> FUS["Dempster-Shafer\nEvidence Fusion"]
    VID --> FUS
    AUD --> FUS
    SYN --> FUS

    CAL["ROC Calibration Engine\n(T_low, T_high, AUC, Youden's J)"] -.-> FUS

    FUS --> P["PASS\nrisk < T_low"]
    FUS --> T["HUMAN_TRIAGE\nT_low ≤ risk ≤ T_high"]
    FUS --> F["FLAG\nrisk > T_high"]

    T --> DB[("SQLite\ntriage_queue")]
    API --> XAI["Explainability Studio\nGrad-CAM · FFT · Spectrogram · Timelines"]
```

### Processing Paths by Input Type

| Input Format | Active Engines Executed | Fused Modalities |
| :--- | :--- | :--- |
| **Image** (`JPG`, `PNG`) | Spatial ResNet-50 + Grad-CAM; 2D FFT Analyzer | `image` (`r = 0.80`) |
| **Audio** (`WAV`, `MP3`, `FLAC`) | RawNet2 Dual-Branch CNN; STFT Phase Analyzer | `audio` (`r = 0.85`) |
| **Video** (`MP4`, `AVI`) | ResNet-18 + BiLSTM + Attention + Optical Flow; Audio Engine; SyncNet | `video` (`r = 0.85`), `audio` (`r = 0.85`), `cross_modal_sync` (`r = 0.75`) |

---

## Forensic Engines

| Engine | Module | Neural Branch | Classical Signal Cue | Formula |
| :--- | :--- | :--- | :--- | :--- |
| **Image** | `forensics/image_engine.py` | ResNet-50 (`224×224`, Grad-CAM `layer4`) | 2D FFT high-frequency energy ratio | `0.6 × spatial + 0.4 × freq` |
| **Video** | `forensics/video_engine.py` | ResNet-18 + 2-layer BiLSTM + 4-head Attention (`16 × 160×160`) | Dense Farnebäck optical-flow jitter | `0.7 × neural + 0.3 × flow` |
| **Audio** | `forensics/audio_engine.py` | Dual-branch RawNet2-style (1D waveform + 2D 128-bin Mel-spec, `4 s @ 16 kHz`) | STFT inter-frame phase variance + 85% spectral rolloff | `0.6 × neural + 0.4 × phase` |
| **SyncNet** | `forensics/syncnet_engine.py` | 3D CNN lip-ROI (`5 × 64×64`) & 2D CNN MFCC (`24 × 2 s`) → 128-D L2 embeddings | Cosine distance `1 − (v · a)` | `clip((d − 0.25) / 0.50, 0, 1)` |

### Classical Cue Normalization Curves

Each training-independent cue is rescaled linearly into `[0, 1]`:

![Classical Cue Normalization Curves](docs/charts/cue_normalization.png)

---

## Dempster-Shafer Evidence Fusion

Over frame of discernment `Θ = {Real, Fake}` with uncommitted mass `Ω` ("unknown"), each active modality `i` with score `sᵢ` and reliability `rᵢ` assigns:

```text
mᵢ(Fake)  = rᵢ × sᵢ
mᵢ(Real)  = rᵢ × (1 − sᵢ)
mᵢ(Omega) = 1 − rᵢ
```

Combined sequentially with Dempster's rule (normalizing away conflict `K = m₁(R)m₂(F) + m₁(F)m₂(R)`), the unified risk score redistributes remaining unknown mass proportionally:

```text
risk = m(Fake) + m(Omega) × m(Fake) / (m(Fake) + m(Real))
```

### Worked Scenarios (`T_low = 0.30`, `T_high = 0.70`)

| Scenario | Image | Video | Audio | Sync | `m(Real)` | `m(Fake)` | `m(Ω)` | Risk % | Decision |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **A: Authentic Media** | 0.12 | 0.15 | 0.10 | 0.10 | 0.9907 | 0.0077 | 0.0017 | **0.77%** | `PASS` |
| **B: Lip-Sync Fake** | 0.30 | 0.28 | 0.35 | 0.92 | 0.6351 | 0.3592 | 0.0057 | **36.12%** | `HUMAN_TRIAGE` |
| **C: All Modalities Fake** | 0.85 | 0.90 | 0.88 | 0.80 | 0.0104 | 0.9878 | 0.0018 | **98.96%** | `FLAG` |
| **D: Ambiguous / Mixed** | 0.55 | 0.40 | 0.60 | 0.45 | 0.4943 | 0.5010 | 0.0047 | **50.34%** | `HUMAN_TRIAGE` |

![Dempster-Shafer Combined Belief Masses Across Scenarios](docs/charts/fusion_scenarios.png)

### Cross-Modal Sensitivity & Agreement Amplification

- **Left:** Even when video and audio look clean (`0.20`), a strong lip-sync mismatch pulls the fused risk above `T_low = 0.30`, preventing a silent `PASS`.
- **Right:** Independent agreeing signals amplify confidence — four moderate `0.60` scores combine past `T_high = 0.70`.

![Cross-Modal Sensitivity and Agreement Amplification](docs/charts/cross_modal_sensitivity.png)

---

## Empirical ROC Calibration

`ROCCalibrationEngine` sweeps 101 thresholds in `[0.00, 1.00]` across `dataset/validation/{real,fake}` JPG/PNG samples to compute **AUC-ROC**, **Youden's J** optimal cutpoint (`max(TPR − FPR)`), **triage band width** (`T_high − T_low`), and dynamic dual thresholds.

> When no validation images are present, the engine uses a synthetic Beta fallback (`Beta(1.5, 6)` vs. `Beta(6, 1.5)`, 100 samples/class) and sets `is_synthetic_fallback: true` so the UI displays a warning banner.

![ROC Curve and Threshold Sweep](docs/charts/roc_calibration.png)

---

## Video Analysis Sequence

```mermaid
sequenceDiagram
    participant C as Client / React Studio
    participant A as /api/v1/analyze/video
    participant V as Video Engine
    participant Au as Audio Engine
    participant S as SyncNet Engine
    participant F as D-S Fusion
    participant X as Explainability
    participant DB as SQLite Triage DB

    C->>A: POST video file
    A->>V: analyze_video(16 frames)
    A->>Au: analyze_audio(4 s track)
    A->>S: calculate_sync_distance()
    A->>F: fuse_scores(video, audio, sync)
    F-->>A: risk, masses, conflict K, decision
    A->>X: render timeline, desync, spectrogram
    alt decision == HUMAN_TRIAGE
        A->>DB: add_to_queue(TRG-XXXXXXXX)
    end
    A-->>C: JSON response + Base64 artefacts
```

---

## REST API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/` | Service status & metadata |
| `GET` | `/api/v1/health` | Health check, CUDA availability & active modules |
| `POST` | `/api/v1/analyze/image` | Analyze JPG/PNG (ResNet-50, Grad-CAM, 2D FFT) |
| `POST` | `/api/v1/analyze/audio` | Analyze WAV/MP3/FLAC (RawNet2, STFT phase, spectrogram) |
| `POST` | `/api/v1/analyze/video` | Analyze MP4/AVI (Video + Audio + SyncNet fusion) |
| `GET` | `/api/v1/triage/queue` | List pending `HUMAN_TRIAGE` items |
| `POST` | `/api/v1/triage/review` | Submit analyst verdict (`APPROVE` or `REJECT`) with notes |
| `GET` | `/api/v1/triage/all` | Retrieve complete audit history |
| `GET` | `/api/v1/triage/stats` | Operational KPIs (`avg_risk_score`, `high_risk_pending`, `resolution_rate`, media breakdown) |
| `GET` | `/api/v1/calibration/roc` | Current ROC curve points, AUC, Youden's J & thresholds |
| `POST` | `/api/v1/calibration/recalibrate` | Recompute thresholds (`sample_limit`, `target_fpr`, `target_fnr`) |

Interactive OpenAPI docs are available at `http://localhost:8000/docs`.

---

## Key Metrics Reported

| Category | Metrics |
| :--- | :--- |
| **Fusion & Decision** | `unified_risk_score`, `risk_percentage`, `Bel(Fake)`, `Bel(Real)`, `Unknown (Ω)`, `Pl(Fake)`, `conflict_factor_k`, `active_modality_count`, `confidence_level` |
| **Image Engine** | `spatial_score`, `frequency_score`, `image_risk_score`, `high_freq_ratio`, `image_resolution` |
| **Video Engine** | `neural_video_score`, `optical_flow_score`, `optical_flow_jitter_std`, `peak_frame_score`, `mean_frame_score`, `frame_score_std`, `total_frames_analyzed` |
| **Audio Engine** | `rawnet_neural_score`, `phase_vocoder_anomaly_score`, `phase_variance`, `spectral_rolloff_hz` |
| **SyncNet Engine** | `sync_mismatch_score`, `confidence_score`, `cosine_similarity`, `cosine_distance`, `sync_offset_frames` |
| **Triage & Calibration** | `processing_time_ms`, `file_size_kb`, `total_triage_requests`, `pending_review`, `high_risk_pending`, `resolution_rate`, `avg_risk_score`, `auc_score`, `youden_j`, `triage_band_width` |

---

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
│           ├── OverviewPage.jsx
│           ├── LiveConsole.jsx
│           ├── ExplainabilityStudio.jsx
│           ├── ForensicSummaryCard.jsx
│           ├── TriageQueue.jsx
│           └── CalibrationStats.jsx
├── docs/
│   ├── Multimodal_Deepfake_Forensics_Platform.pdf
│   └── charts/
│       ├── cue_normalization.png
│       ├── fusion_scenarios.png
│       ├── cross_modal_sensitivity.png
│       └── roc_calibration.png
├── ui/app.py                 # Streamlit prototype interface
├── checkpoints/              # Place trained .pth model weights here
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

---

## Quick Start

### 1. Install Backend Dependencies
```bash
pip install -r requirements.txt
```
*(Includes `python-multipart` for FastAPI multipart file uploads.)*

### 2. Install Frontend Dependencies
```bash
cd frontend
npm install
cd ..
```

### 3. Run Both Services
```bash
python run_system.py
```
- **Studio Dashboard:** `http://localhost:5173`
- **FastAPI Backend & Docs:** `http://localhost:8000/docs`

### 4. Run Streamlit Prototype (Optional)
```bash
streamlit run ui/app.py
```

### 5. Run Automated Tests
```bash
pytest tests/
```
All 10 contract & integration tests pass across Phase 1 (forensic engines & fusion), Phase 2 (FastAPI & SQLite triage DB), and Phase 3 (ROC calibration).

### 6. Run with Docker
```bash
docker-compose up --build
```

---

## Notes

- **Trained Checkpoints**: Place trained `best_image_model.pth`, `best_video_model.pth`, `best_audio_model.pth`, and `best_syncnet_model.pth` files in `checkpoints/`. When checkpoints are absent, the engines run using ImageNet-pretrained backbones and initialized heads so all API endpoints and tests continue to work.
- **Validation Data & Calibration**: Populate `dataset/validation/real/` and `dataset/validation/fake/` with JPG/PNG files for empirical calibration. If those folders are empty, `ROCCalibrationEngine` falls back to synthetic Beta distributions (`is_synthetic_fallback: true`) and surfaces a warning banner in the **ROC Calibration** tab.
- **Decision Support**: Outputs are calibrated probability-like risk estimates intended to support human analyst review rather than act as autonomous or legal proof.
