from fastapi import APIRouter, UploadFile, File, HTTPException, Form
from fastapi.responses import JSONResponse
import tempfile
import shutil
import os
import time

from forensics.image_engine import ImageForensicsEngine
from forensics.video_engine import VideoForensicsEngine
from forensics.audio_engine import AudioForensicsEngine
from forensics.syncnet_engine import SyncNetCrossModalEngine
from forensics.fusion_engine import MultimodalFusionEngine
from forensics.explainability import ExplainabilityVisualizer
from backend.triage_db import TriageDatabase

router = APIRouter(prefix="/api/v1/analyze", tags=["Forensics Analysis"])

# Initialize Engines
image_engine = ImageForensicsEngine()
video_engine = VideoForensicsEngine()
audio_engine = AudioForensicsEngine()
sync_engine = SyncNetCrossModalEngine()
fusion_engine = MultimodalFusionEngine(t_low=0.30, t_high=0.70)
db_manager = TriageDatabase()


@router.post("/image")
async def analyze_image_endpoint(file: UploadFile = File(...)):
    """Analyze uploaded image file for spatial manipulation and frequency artifacts."""
    if not (file.content_type or "").startswith("image/"):
        raise HTTPException(
            status_code=400, detail="Uploaded file must be an image."
        )

    suffix = os.path.splitext(file.filename or "")[1] or ".jpg"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        shutil.copyfileobj(file.file, tmp)
        tmp_path = tmp.name

    try:
        t0 = time.perf_counter()
        file_size_kb = round(os.path.getsize(tmp_path) / 1024.0, 2)
        res_img = image_engine.analyze_image(tmp_path)
        fusion_res = fusion_engine.fuse_scores(
            image_score=res_img["image_risk_score"]
        )

        # Base64 Explainability Visualizations
        gradcam_b64 = ExplainabilityVisualizer.ndarray_to_b64(
            res_img.get("gradcam_overlay")
        )
        fft_vis_plot = ExplainabilityVisualizer.render_fft_spectrum_plot(
            res_img.get("fft_spectrum_vis")
        )
        fft_spectrum_b64 = ExplainabilityVisualizer.ndarray_to_b64(fft_vis_plot)
        processing_time_ms = round((time.perf_counter() - t0) * 1000.0, 1)

        # Save to Human Triage Queue if borderline risk
        triage_id = None
        if fusion_res["requires_human_review"]:
            triage_breakdown = {
                "spatial_score": res_img["spatial_score"],
                "frequency_score": res_img["frequency_score"],
                "image_risk_score": res_img["image_risk_score"],
            }
            triage_id = db_manager.add_to_queue(
                file_name=file.filename or "image.jpg",
                media_type="image",
                risk_score=fusion_res["unified_risk_score"],
                triage_decision=fusion_res["triage_decision"],
                modality_breakdown=triage_breakdown,
            )

        return {
            "file_name": file.filename,
            "media_type": "image",
            "file_size_kb": file_size_kb,
            "processing_time_ms": processing_time_ms,
            "image_analysis": {
                "spatial_score": res_img["spatial_score"],
                "frequency_score": res_img["frequency_score"],
                "image_risk_score": res_img["image_risk_score"],
                "high_freq_ratio": getattr(image_engine.freq_analyzer, "last_freq_ratio", None),
                "image_resolution": res_img.get("image_resolution"),
            },
            "explainability": {
                "gradcam_overlay_b64": gradcam_b64,
                "fft_spectrum_b64": fft_spectrum_b64,
            },
            "fusion_result": fusion_res,
            "triage_queue_id": triage_id,
        }
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


@router.post("/audio")
async def analyze_audio_endpoint(file: UploadFile = File(...)):
    """Analyze uploaded audio file for synthetic vocoder and voice clone artifacts."""
    suffix = os.path.splitext(file.filename or "")[1] or ".wav"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        shutil.copyfileobj(file.file, tmp)
        tmp_path = tmp.name

    try:
        t0 = time.perf_counter()
        file_size_kb = round(os.path.getsize(tmp_path) / 1024.0, 2)
        res_aud = audio_engine.analyze_audio(tmp_path)
        fusion_res = fusion_engine.fuse_scores(
            audio_score=res_aud["audio_risk_score"]
        )

        # Base64 Spectrogram
        spec_plot = ExplainabilityVisualizer.render_audio_spectrogram_plot(
            res_aud.get("mel_spectrogram", [])
        )
        spectrogram_b64 = ExplainabilityVisualizer.ndarray_to_b64(spec_plot)
        processing_time_ms = round((time.perf_counter() - t0) * 1000.0, 1)

        triage_id = None
        if fusion_res["requires_human_review"]:
            triage_breakdown = {
                "rawnet_neural_score": res_aud["rawnet_neural_score"],
                "phase_vocoder_anomaly_score": res_aud[
                    "phase_vocoder_anomaly_score"
                ],
                "audio_risk_score": res_aud["audio_risk_score"],
            }
            triage_id = db_manager.add_to_queue(
                file_name=file.filename or "audio.wav",
                media_type="audio",
                risk_score=fusion_res["unified_risk_score"],
                triage_decision=fusion_res["triage_decision"],
                modality_breakdown=triage_breakdown,
            )

        return {
            "file_name": file.filename,
            "media_type": "audio",
            "file_size_kb": file_size_kb,
            "processing_time_ms": processing_time_ms,
            "audio_analysis": {
                "rawnet_neural_score": res_aud["rawnet_neural_score"],
                "phase_vocoder_anomaly_score": res_aud[
                    "phase_vocoder_anomaly_score"
                ],
                "audio_risk_score": res_aud["audio_risk_score"],
                "spectral_rolloff_hz": res_aud.get("spectral_rolloff_hz"),
                "phase_variance": res_aud.get("phase_variance"),
                "sample_rate": res_aud.get("sample_rate"),
                "duration_sec": res_aud.get("duration_sec"),
            },
            "explainability": {"spectrogram_b64": spectrogram_b64},
            "fusion_result": fusion_res,
            "triage_queue_id": triage_id,
        }
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


@router.post("/video")
async def analyze_video_endpoint(file: UploadFile = File(...)):
    """
    Analyze uploaded video file across video temporal dynamics,
    audio spoofing, and cross-modal SyncNet lip-audio alignment.
    """
    suffix = os.path.splitext(file.filename or "")[1] or ".mp4"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        shutil.copyfileobj(file.file, tmp)
        tmp_path = tmp.name

    try:
        t0 = time.perf_counter()
        file_size_kb = round(os.path.getsize(tmp_path) / 1024.0, 2)
        res_vid = video_engine.analyze_video(tmp_path, num_frames=16)
        res_aud = audio_engine.analyze_audio(tmp_path)
        res_sync = sync_engine.calculate_sync_distance(tmp_path)

        fusion_res = fusion_engine.fuse_scores(
            video_score=res_vid["video_risk_score"],
            audio_score=res_aud["audio_risk_score"],
            sync_score=res_sync["sync_mismatch_score"],
        )

        # Generate Explainability Base64 Visualizations
        frame_timeline_plot = (
            ExplainabilityVisualizer.render_frame_timeline_plot(
                res_vid.get("frame_anomaly_timeline", []),
                title="Video Frame-by-Frame Anomaly Timeline",
            )
        )
        timeline_b64 = ExplainabilityVisualizer.ndarray_to_b64(
            frame_timeline_plot
        )

        sync_curve_plot = ExplainabilityVisualizer.render_frame_timeline_plot(
            res_sync.get("desync_curve", []),
            title="SyncNet Cross-Modal Lip-Audio Desync Curve",
        )
        sync_curve_b64 = ExplainabilityVisualizer.ndarray_to_b64(sync_curve_plot)

        audio_spec_plot = ExplainabilityVisualizer.render_audio_spectrogram_plot(
            res_aud.get("mel_spectrogram", [])
        )
        spectrogram_b64 = ExplainabilityVisualizer.ndarray_to_b64(audio_spec_plot)
        processing_time_ms = round((time.perf_counter() - t0) * 1000.0, 1)

        modality_breakdown = {
            "video": {
                "neural_video_score": res_vid["neural_video_score"],
                "optical_flow_score": res_vid["temporal_optical_flow_score"],
                "video_risk_score": res_vid["video_risk_score"],
            },
            "audio": {
                "rawnet_neural_score": res_aud["rawnet_neural_score"],
                "phase_vocoder_anomaly_score": res_aud[
                    "phase_vocoder_anomaly_score"
                ],
                "audio_risk_score": res_aud["audio_risk_score"],
            },
            "syncnet": {
                "sync_mismatch_score": res_sync["sync_mismatch_score"],
                "confidence_score": res_sync["confidence_score"],
            },
        }

        triage_id = None
        if fusion_res["requires_human_review"]:
            triage_id = db_manager.add_to_queue(
                file_name=file.filename or "video.mp4",
                media_type="video",
                risk_score=fusion_res["unified_risk_score"],
                triage_decision=fusion_res["triage_decision"],
                modality_breakdown=modality_breakdown,
            )

        return {
            "file_name": file.filename,
            "media_type": "video",
            "file_size_kb": file_size_kb,
            "processing_time_ms": processing_time_ms,
            "video_analysis": {
                "neural_video_score": res_vid["neural_video_score"],
                "optical_flow_score": res_vid["temporal_optical_flow_score"],
                "optical_flow_jitter_std": res_vid.get("optical_flow_jitter_std"),
                "video_risk_score": res_vid["video_risk_score"],
                "frame_timeline": res_vid["frame_anomaly_timeline"],
                "peak_frame_score": res_vid.get("peak_frame_score"),
                "mean_frame_score": res_vid.get("mean_frame_score"),
                "frame_score_std": res_vid.get("frame_score_std"),
                "total_frames_analyzed": res_vid.get("total_frames_analyzed"),
            },
            "audio_analysis": {
                "rawnet_neural_score": res_aud["rawnet_neural_score"],
                "phase_vocoder_anomaly_score": res_aud[
                    "phase_vocoder_anomaly_score"
                ],
                "audio_risk_score": res_aud["audio_risk_score"],
                "spectral_rolloff_hz": res_aud.get("spectral_rolloff_hz"),
                "phase_variance": res_aud.get("phase_variance"),
            },
            "cross_modal_syncnet": {
                "sync_mismatch_score": res_sync["sync_mismatch_score"],
                "confidence_score": res_sync["confidence_score"],
                "sync_offset_frames": res_sync["sync_offset_frames"],
                "cosine_similarity": res_sync.get("cosine_similarity"),
                "cosine_distance": res_sync.get("cosine_distance"),
                "frames_scanned": res_sync.get("frames_scanned"),
            },
            "explainability": {
                "timeline_b64": timeline_b64,
                "sync_curve_b64": sync_curve_b64,
                "spectrogram_b64": spectrogram_b64,
            },
            "fusion_result": fusion_res,
            "triage_queue_id": triage_id,
        }
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)
