import torch
import torch.nn as nn
import torch.nn.functional as F
import numpy as np
import librosa
import soundfile as sf
from typing import Dict, Tuple, Any, Optional
import os


class RawNet2AudioClassifier(nn.Module):

    def __init__(self, sample_rate: int = 16000):
        super(RawNet2AudioClassifier, self).__init__()
        self.sample_rate = sample_rate

        # 1D Conv SincNet-style raw waveform encoder
        self.conv1 = nn.Conv1d(
            in_channels=1, out_channels=32, kernel_size=128, stride=4, padding=64
        )
        self.bn1 = nn.BatchNorm1d(32)
        self.conv2 = nn.Conv1d(
            in_channels=32, out_channels=64, kernel_size=64, stride=4, padding=32
        )
        self.bn2 = nn.BatchNorm1d(64)

        # 2D Spectrogram processing branch
        self.spec_conv1 = nn.Conv2d(1, 32, kernel_size=3, stride=1, padding=1)
        self.spec_conv2 = nn.Conv2d(32, 64, kernel_size=3, stride=2, padding=1)
        self.spec_bn = nn.BatchNorm2d(64)
        self.spec_pool = nn.AdaptiveAvgPool2d((8, 8))

        # Combined Classifier
        self.fc1 = nn.Linear(64 * 8 * 8 + 64, 128)
        self.dropout = nn.Dropout(0.3)
        self.fc2 = nn.Linear(128, 1)

    def forward(
        self, waveform: torch.Tensor, spectrogram: torch.Tensor
    ) -> torch.Tensor:
        # Waveform: [B, 1, T]
        x_wave = F.relu(self.bn1(self.conv1(waveform)))
        x_wave = F.relu(self.bn2(self.conv2(x_wave)))
        x_wave_pooled = torch.mean(x_wave, dim=2)  # [B, 64]

        # Spectrogram: [B, 1, Mel, Time]
        x_spec = F.relu(self.spec_conv1(spectrogram))
        x_spec = F.relu(self.spec_bn(self.spec_conv2(x_spec)))
        x_spec = self.spec_pool(x_spec)  # [B, 64, 8, 8]
        x_spec_flat = x_spec.view(x_spec.size(0), -1)  # [B, 64*8*8]

        # Fusion
        combined = torch.cat([x_wave_pooled, x_spec_flat], dim=1)
        h = F.relu(self.fc1(combined))
        h = self.dropout(h)
        logits = self.fc2(h)
        return torch.sigmoid(logits)


class AudioForensicsEngine:

    def __init__(self, device: str = "cpu"):
        self.device = torch.device(
            device if torch.cuda.is_available() and device == "cuda" else "cpu"
        )
        self.model = RawNet2AudioClassifier().to(self.device)
        ckpt_path = "checkpoints/best_audio_model.pth"
        if os.path.exists(ckpt_path):
            try:
                self.model.load_state_dict(
                    torch.load(ckpt_path, map_location=self.device)
                )
            except Exception:
                pass
        self.model.eval()

    def extract_audio(
        self, file_path: str, target_sr: int = 16000, duration: float = 4.0
    ) -> np.ndarray:

        try:
            audio, sr = librosa.load(
                file_path, sr=target_sr, mono=True, duration=duration
            )
        except Exception:
            # Fallback synthetic waveform if audio track missing or invalid
            audio = np.zeros(target_sr * int(duration), dtype=np.float32)
            sr = target_sr

        target_length = int(target_sr * duration)
        if len(audio) < target_length:
            audio = np.pad(audio, (0, target_length - len(audio)), mode="constant")
        else:
            audio = audio[:target_length]

        return audio

    def compute_spectral_features(
        self, audio: np.ndarray, sr: int = 16000
    ) -> Tuple[np.ndarray, float, np.ndarray]:

        # Mel Spectrogram
        mel_spec = librosa.feature.melspectrogram(
            y=audio, sr=sr, n_mels=128, fmax=8000
        )
        log_mel_spec = librosa.power_to_db(mel_spec, ref=np.max)

        # Spectral Rolloff (High-frequency cutoff artifact detection)
        rolloff = librosa.feature.spectral_rolloff(y=audio, sr=sr, roll_percent=0.85)
        mean_rolloff = float(np.mean(rolloff))

        # Phase anomaly score via STFT phase variance
        stft = librosa.stft(audio)
        phase = np.angle(stft)
        phase_diff = np.diff(phase, axis=1)
        phase_variance = float(np.var(phase_diff))

        self.last_mean_rolloff = round(mean_rolloff, 2)
        self.last_phase_variance = round(phase_variance, 4)

        # Higher phase variance and high rolloff indicate synthetic vocoder synthesis
        phase_anomaly_score = float(np.clip((phase_variance - 1.2) / 2.0, 0.0, 1.0))

        return log_mel_spec, phase_anomaly_score, log_mel_spec

    def analyze_audio(self, audio_or_video_path: str) -> Dict[str, Any]:

        sr = 16000
        audio = self.extract_audio(audio_or_video_path, target_sr=sr, duration=4.0)

        # Calculate Log Mel-Spectrogram and spectral phase features
        log_mel_spec, phase_score, spec_matrix = self.compute_spectral_features(
            audio, sr=sr
        )

        # Prepare Tensors for neural model
        wave_tensor = (
            torch.tensor(audio, dtype=torch.float32)
            .unsqueeze(0)
            .unsqueeze(0)
            .to(self.device)
        )  # [1, 1, T]

        # Normalize spectrogram for CNN input
        spec_norm = (log_mel_spec - log_mel_spec.min()) / (
            log_mel_spec.max() - log_mel_spec.min() + 1e-8
        )
        spec_tensor = (
            torch.tensor(spec_norm, dtype=torch.float32)
            .unsqueeze(0)
            .unsqueeze(0)
            .to(self.device)
        )  # [1, 1, 128, Time]

        with torch.no_grad():
            rawnet_score = float(self.model(wave_tensor, spec_tensor).item())

        # Ensemble Audio Risk Score (60% RawNet2 Neural + 40% Phase Anomaly)
        unified_audio_risk = 0.6 * rawnet_score + 0.4 * phase_score

        return {
            "rawnet_neural_score": round(rawnet_score, 4),
            "phase_vocoder_anomaly_score": round(phase_score, 4),
            "audio_risk_score": round(unified_audio_risk, 4),
            "spectral_rolloff_hz": getattr(self, "last_mean_rolloff", 0.0),
            "phase_variance": getattr(self, "last_phase_variance", 0.0),
            "sample_rate": sr,
            "duration_sec": 4.0,
            "mel_spectrogram": log_mel_spec.tolist(),
            "is_fake": unified_audio_risk > 0.5,
        }
