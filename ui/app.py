import os
import sys
import tempfile
import streamlit as st

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from forensics.image_engine import ImageForensicsEngine
from forensics.video_engine import VideoForensicsEngine
from forensics.audio_engine import AudioForensicsEngine
from forensics.syncnet_engine import SyncNetCrossModalEngine
from forensics.fusion_engine import MultimodalFusionEngine
from forensics.explainability import ExplainabilityVisualizer
from forensics.calibration import calibration_engine
from backend.triage_db import TriageDatabase

st.set_page_config(
    page_title="Multimodal Deepfake & Media Forensics",
    layout="wide",
)


@st.cache_resource
def load_engines():
    return (
        ImageForensicsEngine(),
        VideoForensicsEngine(),
        AudioForensicsEngine(),
        SyncNetCrossModalEngine(),
        MultimodalFusionEngine(t_low=0.30, t_high=0.70),
        TriageDatabase(),
    )


img_engine, vid_engine, aud_engine, sync_engine, fusion_engine, db = load_engines()

st.title("Multimodal Deepfake & Media Forensics Platform")
st.caption("Streamlit Prototype Interface — ResNet-50/18, 2D FFT, BiLSTM-Attention, RawNet2, SyncNet & Dempster-Shafer Fusion")

tab_analyze, tab_triage, tab_calib = st.tabs(["Analyze Media", "Triage Queue", "ROC Calibration"])

with tab_analyze:
    uploaded = st.file_uploader(
        "Upload Image (JPG/PNG), Video (MP4/AVI), or Audio (WAV/MP3/FLAC)",
        type=["jpg", "jpeg", "png", "mp4", "avi", "wav", "mp3", "flac"],
    )
    if uploaded is not None and st.button("Run Forensic Analysis", type="primary"):
        ext = os.path.splitext(uploaded.name)[1].lower()
        with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
            tmp.write(uploaded.read())
            tmp_path = tmp.name

        try:
            with st.spinner("Running forensic engines..."):
                if ext in [".jpg", ".jpeg", ".png"]:
                    res = img_engine.analyze_image(tmp_path)
                    fused = fusion_engine.fuse_scores(image_score=res["image_risk_score"])
                    st.metric("Unified Risk Score", f"{fused['risk_percentage']}%", fused["triage_decision"])
                    st.json(fused)
                    c1, c2 = st.columns(2)
                    c1.image(res["gradcam_overlay"], caption="Grad-CAM Overlay")
                    c2.image(ExplainabilityVisualizer.render_fft_spectrum_plot(res["fft_spectrum_vis"]), caption="2D FFT Spectrum")
                elif ext in [".wav", ".mp3", ".flac"]:
                    res = aud_engine.analyze_audio(tmp_path)
                    fused = fusion_engine.fuse_scores(audio_score=res["audio_risk_score"])
                    st.metric("Unified Risk Score", f"{fused['risk_percentage']}%", fused["triage_decision"])
                    st.json(fused)
                    st.image(ExplainabilityVisualizer.render_audio_spectrogram_plot(res["mel_spectrogram"]), caption="Mel-Spectrogram")
                else:
                    res_v = vid_engine.analyze_video(tmp_path, num_frames=16)
                    res_a = aud_engine.analyze_audio(tmp_path)
                    res_s = sync_engine.calculate_sync_distance(tmp_path)
                    fused = fusion_engine.fuse_scores(
                        video_score=res_v["video_risk_score"],
                        audio_score=res_a["audio_risk_score"],
                        sync_score=res_s["sync_mismatch_score"],
                    )
                    st.metric("Unified Risk Score", f"{fused['risk_percentage']}%", fused["triage_decision"])
                    st.json(fused)
                    c1, c2 = st.columns(2)
                    c1.image(ExplainabilityVisualizer.render_frame_timeline_plot(res_v["frame_anomaly_timeline"], "Video Frame-by-Frame Anomaly Timeline"))
                    c2.image(ExplainabilityVisualizer.render_frame_timeline_plot(res_s["desync_curve"], "SyncNet Desync Curve"))
                    st.image(ExplainabilityVisualizer.render_audio_spectrogram_plot(res_a["mel_spectrogram"]), caption="Audio Mel-Spectrogram")

                if fused["requires_human_review"]:
                    item_id = db.add_to_queue(
                        file_name=uploaded.name,
                        media_type="image" if ext in [".jpg", ".jpeg", ".png"] else ("audio" if ext in [".wav", ".mp3", ".flac"] else "video"),
                        risk_score=fused["unified_risk_score"],
                        triage_decision=fused["triage_decision"],
                        modality_breakdown=fused["modality_breakdown"],
                    )
                    st.warning(f"Routed to Human Triage Queue: **{item_id}**")
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

with tab_triage:
    stats = db.get_queue_statistics()
    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Total", stats["total_triage_requests"])
    c2.metric("Pending", stats["pending_review"])
    c3.metric("Approved", stats["approved_authentic"])
    c4.metric("Rejected", stats["rejected_deepfake"])
    st.subheader("Pending Items")
    pending = db.get_pending_queue()
    if not pending:
        st.info("No pending borderline items.")
    for item in pending:
        with st.expander(f"{item['item_id']} — {item['file_name']} ({item['risk_score']*100:.1f}%)"):
            st.json(item["modality_breakdown"])
            notes = st.text_input("Analyst notes", key=f"notes_{item['item_id']}")
            b1, b2 = st.columns(2)
            if b1.button("Approve Authentic", key=f"app_{item['item_id']}"):
                db.update_verdict(item["item_id"], "APPROVE", notes)
                st.rerun()
            if b2.button("Reject Deepfake", key=f"rej_{item['item_id']}"):
                db.update_verdict(item["item_id"], "REJECT", notes)
                st.rerun()

with tab_calib:
    st.subheader("Empirical ROC Threshold Calibration")
    if st.button("Compute ROC Metrics"):
        metrics = calibration_engine.calibrate(sample_limit=50)
        st.write(f"**AUC:** {metrics['auc_score']} | **T-low:** {metrics['t_low']} | **T-high:** {metrics['t_high']}")
        st.caption(f"Real samples: {metrics['total_real_samples']} | Fake samples: {metrics['total_fake_samples']}")
        st.line_chart({"TPR": [p["tpr"] for p in metrics["roc_curve"]], "FPR": [p["fpr"] for p in metrics["roc_curve"]]})
