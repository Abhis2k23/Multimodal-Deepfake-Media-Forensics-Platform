import torch
import torch.nn as nn
import torch.nn.functional as F
import torchvision.models as models
import torchvision.transforms as transforms
import numpy as np
import cv2
import os
from typing import Dict, List, Tuple, Any


class TemporalAttentionModule(nn.Module):

    def __init__(self, feature_dim: int = 512, num_heads: int = 4):
        super(TemporalAttentionModule, self).__init__()
        self.attn = nn.MultiheadAttention(
            embed_dim=feature_dim, num_heads=num_heads, batch_first=True
        )
        self.norm = nn.LayerNorm(feature_dim)

    def forward(self, x: torch.Tensor) -> Tuple[torch.Tensor, torch.Tensor]:
        # x: [Batch, Seq_Len, Feature_Dim]
        attn_out, weights = self.attn(x, x, x)
        out = self.norm(x + attn_out)
        return out, weights


class SpatialBiLSTMAttentionVideoNet(nn.Module):

    def __init__(self, hidden_dim: int = 256, pretrained: bool = True):
        super(SpatialBiLSTMAttentionVideoNet, self).__init__()
        # Frame spatial backbone
        weights = models.ResNet18_Weights.DEFAULT if pretrained else None
        resnet = models.resnet18(weights=weights)
        self.feature_extractor = nn.Sequential(
            *list(resnet.children())[:-1]
        )  # Out: [B, 512, 1, 1]

        # BiLSTM for temporal sequence modeling
        self.bilstm = nn.LSTM(
            input_size=512,
            hidden_size=hidden_dim,
            num_layers=2,
            batch_first=True,
            bidirectional=True,
            dropout=0.2,
        )

        # Attention over temporal features
        self.temporal_attn = TemporalAttentionModule(
            feature_dim=hidden_dim * 2, num_heads=4
        )

        # Binary Classifier Head
        self.classifier = nn.Sequential(
            nn.Linear(hidden_dim * 2, 128),
            nn.ReLU(),
            nn.Dropout(0.3),
            nn.Linear(128, 1),
        )

    def forward(
        self, x: torch.Tensor
    ) -> Tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
        # x shape: [Batch, Seq_Len, C, H, W]
        b, seq_len, c, h, w = x.shape
        x_reshaped = x.view(b * seq_len, c, h, w)

        features = self.feature_extractor(x_reshaped)  # [B * S, 512, 1, 1]
        features = features.view(b, seq_len, 512)  # [B, S, 512]

        bilstm_out, _ = self.bilstm(features)  # [B, S, 512]
        attn_out, attn_weights = self.temporal_attn(bilstm_out)  # [B, S, 512]

        # Global temporal pooling (mean over sequence)
        pooled = torch.mean(attn_out, dim=1)  # [B, 512]
        logits = self.classifier(pooled)
        video_score = torch.sigmoid(logits)  # [B, 1]

        # Calculate per-frame anomaly risk scores
        frame_logits = self.classifier(attn_out)  # [B, S, 1]
        frame_scores = torch.sigmoid(frame_logits).squeeze(-1)  # [B, S]

        return video_score, frame_scores, attn_weights


class VideoForensicsEngine:

    def __init__(self, device: str = "cpu"):
        self.device = torch.device(
            device if torch.cuda.is_available() and device == "cuda" else "cpu"
        )
        self.model = SpatialBiLSTMAttentionVideoNet(pretrained=True).to(self.device)
        ckpt_path = "checkpoints/best_video_model.pth"
        if os.path.exists(ckpt_path):
            try:
                self.model.load_state_dict(
                    torch.load(ckpt_path, map_location=self.device)
                )
            except Exception:
                pass
        self.model.eval()

        self.transform = transforms.Compose(
            [
                transforms.ToPILImage(),
                transforms.Resize((160, 160)),
                transforms.ToTensor(),
                transforms.Normalize(
                    mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]
                ),
            ]
        )

    def extract_frames(self, video_path: str, max_frames: int = 16) -> List[np.ndarray]:

        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            raise ValueError(f"Cannot open video file: {video_path}")

        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        if total_frames <= 0:
            total_frames = max_frames

        indices = np.linspace(0, total_frames - 1, max_frames, dtype=int)
        frames = []

        for idx in range(total_frames):
            ret, frame = cap.read()
            if not ret:
                break
            if idx in indices:
                frame_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                frames.append(frame_rgb)
                if len(frames) >= max_frames:
                    break

        cap.release()

        # Pad frames if video was too short
        while len(frames) < max_frames and len(frames) > 0:
            frames.append(frames[-1])

        return frames

    def compute_temporal_consistency_score(self, frames: List[np.ndarray]) -> float:

        if len(frames) < 2:
            return 0.5

        flow_diffs = []
        prev_gray = cv2.cvtColor(frames[0], cv2.COLOR_RGB2GRAY)

        for i in range(1, len(frames)):
            curr_gray = cv2.cvtColor(frames[i], cv2.COLOR_RGB2GRAY)
            flow = cv2.calcOpticalFlowFarneback(
                prev_gray, curr_gray, None, 0.5, 3, 15, 3, 5, 1.2, 0
            )
            magnitude, _ = cv2.cartToPolar(flow[..., 0], flow[..., 1])
            flow_diffs.append(np.std(magnitude))
            prev_gray = curr_gray

        if len(flow_diffs) == 0:
            return 0.5

        jitter_std = float(np.std(flow_diffs))
        if np.isnan(jitter_std) or np.isinf(jitter_std):
            self.last_jitter_std = 0.0
            return 0.5
        self.last_jitter_std = round(jitter_std, 4)
        # Higher motion jitter variance indicates frame synthesis artifacts
        temporal_score = float(np.clip(jitter_std / 2.5, 0.0, 1.0))
        return temporal_score

    def analyze_video(self, video_path: str, num_frames: int = 16) -> Dict[str, Any]:

        frames = self.extract_frames(video_path, max_frames=num_frames)
        if len(frames) == 0:
            raise ValueError(f"No frames could be extracted from {video_path}")

        # Process tensor sequence
        tensor_list = [self.transform(f) for f in frames]
        sequence_tensor = (
            torch.stack(tensor_list).unsqueeze(0).to(self.device)
        )  # [1, Seq, C, H, W]

        with torch.no_grad():
            video_score_tensor, frame_scores_tensor, attn_weights_tensor = self.model(
                sequence_tensor
            )

        neural_video_score = float(video_score_tensor.item())
        frame_scores = frame_scores_tensor.squeeze(0).cpu().numpy().tolist()

        # Temporal consistency / optical flow score
        optical_flow_score = self.compute_temporal_consistency_score(frames)

        # Combined video risk score (70% BiLSTM-Attention Neural + 30% Optical Flow Jitter)
        unified_video_risk = 0.7 * neural_video_score + 0.3 * optical_flow_score
        peak_frame_score = float(max(frame_scores)) if frame_scores else 0.0
        mean_frame_score = float(np.mean(frame_scores)) if frame_scores else 0.0
        frame_score_std = float(np.std(frame_scores)) if frame_scores else 0.0

        return {
            "neural_video_score": round(neural_video_score, 4),
            "temporal_optical_flow_score": round(optical_flow_score, 4),
            "optical_flow_jitter_std": getattr(self, "last_jitter_std", 0.0),
            "video_risk_score": round(unified_video_risk, 4),
            "frame_anomaly_timeline": [round(s, 4) for s in frame_scores],
            "peak_frame_score": round(peak_frame_score, 4),
            "mean_frame_score": round(mean_frame_score, 4),
            "frame_score_std": round(frame_score_std, 4),
            "total_frames_analyzed": len(frames),
            "is_fake": unified_video_risk > 0.5,
        }
