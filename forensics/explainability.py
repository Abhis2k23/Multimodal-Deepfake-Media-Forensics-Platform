import numpy as np
import cv2
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import io
import base64
from PIL import Image
from typing import Dict, List, Any, Tuple, Optional


class ExplainabilityVisualizer:
    """
    Generates explainability artifacts and visual evidence plots
    for visual inspection in the forensics platform.
    """

    @staticmethod
    def ndarray_to_b64(img_np: np.ndarray) -> str:
        """Converts an RGB/BGR NumPy array image into a Base64 Data URL string."""
        if img_np is None:
            return ""
        if len(img_np.shape) == 3 and img_np.shape[2] == 3:
            # Assume RGB, convert to BGR for OpenCV encoding
            bgr = cv2.cvtColor(img_np, cv2.COLOR_RGB2BGR)
        else:
            bgr = img_np
        success, buffer = cv2.imencode(".png", bgr)
        if not success:
            return ""
        b64_data = base64.b64encode(buffer).decode("utf-8")
        return f"data:image/png;base64,{b64_data}"

    @staticmethod
    def render_fft_spectrum_plot(fft_spectrum: np.ndarray) -> np.ndarray:
        """
        Renders FFT frequency spectrum difference plot.
        """
        fig, ax = plt.subplots(figsize=(4, 4), dpi=100)
        ax.imshow(fft_spectrum)
        ax.set_title(
            "2D FFT Frequency Spectrum\n(GAN/Diffusion High-Freq Residual)", fontsize=9
        )
        ax.axis("off")
        plt.tight_layout()

        buf = io.BytesIO()
        plt.savefig(buf, format="png", bbox_inches="tight")
        plt.close(fig)
        buf.seek(0)

        img = Image.open(buf).convert("RGB")
        return np.array(img)

    @staticmethod
    def render_audio_spectrogram_plot(mel_spec: List[List[float]]) -> np.ndarray:
        """
        Renders Mel-Spectrogram with high-frequency vocoder phase anomaly highlighting.
        """
        spec_np = np.array(mel_spec)
        fig, ax = plt.subplots(figsize=(6, 3), dpi=100)
        im = ax.imshow(spec_np, aspect="auto", origin="lower", cmap="magma")
        ax.set_title("Audio Mel-Spectrogram & Vocoder Spectral Signature", fontsize=9)
        ax.set_xlabel("Time Frames", fontsize=8)
        ax.set_ylabel("Mel Frequency Bands", fontsize=8)
        plt.colorbar(im, ax=ax)
        plt.tight_layout()

        buf = io.BytesIO()
        plt.savefig(buf, format="png", bbox_inches="tight")
        plt.close(fig)
        buf.seek(0)

        img = Image.open(buf).convert("RGB")
        return np.array(img)

    @staticmethod
    def render_frame_timeline_plot(
        timeline: List[float], title: str = "Frame Anomaly Timeline"
    ) -> np.ndarray:
        """
        Plots frame-by-frame anomaly score sequence over time.
        """
        fig, ax = plt.subplots(figsize=(6, 2.5), dpi=100)
        ax.plot(
            timeline, marker="o", color="#ff4b4b", linewidth=2, label="Anomaly Risk"
        )
        ax.axhline(
            0.5, color="gray", linestyle="--", alpha=0.7, label="Threshold (0.5)"
        )
        ax.set_ylim(0, 1.05)
        ax.set_title(title, fontsize=9)
        ax.set_xlabel("Frame Index", fontsize=8)
        ax.set_ylabel("Risk Score", fontsize=8)
        ax.grid(True, alpha=0.3)
        ax.legend(loc="upper right", fontsize=8)
        plt.tight_layout()

        buf = io.BytesIO()
        plt.savefig(buf, format="png", bbox_inches="tight")
        plt.close(fig)
        buf.seek(0)

        img = Image.open(buf).convert("RGB")
        return np.array(img)
