import pytest
import os
import numpy as np
from PIL import Image

from forensics.image_engine import ImageForensicsEngine
from forensics.video_engine import VideoForensicsEngine
from forensics.audio_engine import AudioForensicsEngine
from forensics.syncnet_engine import SyncNetCrossModalEngine
from forensics.fusion_engine import MultimodalFusionEngine
from forensics.explainability import ExplainabilityVisualizer


def test_image_forensics_engine(tmp_path):
    # Create temporary dummy test image
    img_path = os.path.join(tmp_path, "test_img.jpg")
    img = Image.new("RGB", (256, 256), color=(120, 150, 200))
    img.save(img_path)

    engine = ImageForensicsEngine(device="cpu")
    res = engine.analyze_image(img_path)

    assert "spatial_score" in res
    assert "frequency_score" in res
    assert "image_risk_score" in res
    assert 0.0 <= res["image_risk_score"] <= 1.0
    assert isinstance(res["fft_spectrum_vis"], np.ndarray)
    assert isinstance(res["gradcam_overlay"], np.ndarray)


def test_audio_forensics_engine(tmp_path):
    # Dummy audio analysis test using fallback synthesis
    dummy_file = os.path.join(tmp_path, "non_existent.wav")
    engine = AudioForensicsEngine(device="cpu")
    res = engine.analyze_audio(dummy_file)

    assert "rawnet_neural_score" in res
    assert "audio_risk_score" in res
    assert 0.0 <= res["audio_risk_score"] <= 1.0
    assert "mel_spectrogram" in res


def test_syncnet_cross_modal_engine(tmp_path):
    dummy_video = os.path.join(tmp_path, "non_existent.mp4")
    engine = SyncNetCrossModalEngine(device="cpu")
    res = engine.calculate_sync_distance(dummy_video)

    assert "sync_mismatch_score" in res
    assert 0.0 <= res["sync_mismatch_score"] <= 1.0
    assert "confidence_score" in res
    assert "desync_curve" in res


def test_multimodal_fusion_engine():
    fusion = MultimodalFusionEngine(t_low=0.30, t_high=0.70)

    # 1. Low Risk Case (Pass)
    res_pass = fusion.fuse_scores(
        image_score=0.15, video_score=0.20, audio_score=0.10
    )
    assert res_pass["triage_decision"] == "PASS"
    assert res_pass["requires_human_review"] == False

    # 2. High Risk Case (Flag)
    res_flag = fusion.fuse_scores(
        image_score=0.88, video_score=0.92, audio_score=0.85
    )
    assert res_flag["triage_decision"] == "FLAG"
    assert res_flag["requires_human_review"] == False

    # 3. Borderline Case (Human Triage)
    res_triage = fusion.fuse_scores(
        image_score=0.45, video_score=0.55, audio_score=0.40
    )
    assert res_triage["triage_decision"] == "HUMAN_TRIAGE"
    assert res_triage["requires_human_review"] == True


def test_explainability_visualizer():
    dummy_spec = [[0.1, 0.2], [0.3, 0.4]]
    img_spec = ExplainabilityVisualizer.render_audio_spectrogram_plot(dummy_spec)
    assert isinstance(img_spec, np.ndarray)

    img_timeline = ExplainabilityVisualizer.render_frame_timeline_plot(
        [0.1, 0.5, 0.8]
    )
    assert isinstance(img_timeline, np.ndarray)
