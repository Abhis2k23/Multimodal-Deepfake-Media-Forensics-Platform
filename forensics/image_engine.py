import torch
import torch.nn as nn
import torch.nn.functional as F
import torchvision.models as models
import torchvision.transforms as transforms
import numpy as np
import cv2
import os
from PIL import Image
from typing import Dict, Tuple, Any


class FrequencyDomainAnalyzer:

    def __init__(self):
        pass

    def compute_fft_spectrum(self, image_np: np.ndarray) -> Tuple[float, np.ndarray]:

        if len(image_np.shape) == 3:
            gray = cv2.cvtColor(image_np, cv2.COLOR_RGB2GRAY)
        else:
            gray = image_np.copy()

        f = np.fft.fft2(gray.astype(np.float32))
        fshift = np.fft.fftshift(f)
        magnitude_spectrum = 20 * np.log(np.abs(fshift) + 1e-8)

        # Center coordinates
        h, w = gray.shape
        cy, cx = h // 2, w // 2

        # Mask out low frequencies in center
        radius = min(h, w) // 8
        y, x = np.ogrid[:h, :w]
        dist_from_center = np.sqrt((x - cx) ** 2 + (y - cy) ** 2)

        high_pass_mask = dist_from_center > radius
        high_freq_energy = np.mean(np.abs(fshift)[high_pass_mask])
        total_energy = np.mean(np.abs(fshift)) + 1e-8

        freq_ratio = high_freq_energy / total_energy

        # Normalize spectrum visualization to 0-255
        spectrum_vis = cv2.normalize(
            magnitude_spectrum, None, 0, 255, cv2.NORM_MINMAX, dtype=cv2.CV_8U
        )
        spectrum_vis = cv2.applyColorMap(spectrum_vis, cv2.COLORMAP_JET)

        self.last_freq_ratio = round(float(freq_ratio), 4)
        # Frequency anomaly score (synthetic images exhibit inflated high-frequency residual energy)
        # Empirical baseline threshold around 0.65
        freq_anomaly_score = float(np.clip((freq_ratio - 0.45) / 0.40, 0.0, 1.0))
        return freq_anomaly_score, spectrum_vis


class SpatialResNetExtractor(nn.Module):

    def __init__(self, pretrained: bool = True):
        super(SpatialResNetExtractor, self).__init__()
        # Use resnet50 backbone
        weights = models.ResNet50_Weights.DEFAULT if pretrained else None
        self.resnet = models.resnet50(weights=weights)

        # Hooks for Grad-CAM
        self.gradients = None
        self.activations = None

        # Register hook on last conv layer (layer4)
        self.resnet.layer4.register_forward_hook(self._forward_hook)

        # Replace FC layer for binary classification (0: Real, 1: Fake)
        num_features = self.resnet.fc.in_features
        self.resnet.fc = nn.Sequential(
            nn.Dropout(0.3),
            nn.Linear(num_features, 1),
        )

    def _forward_hook(self, module, input, output):
        self.activations = output
        if output.requires_grad:
            output.register_hook(self._backward_hook)

    def _backward_hook(self, grad):
        self.gradients = grad

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return torch.sigmoid(self.resnet(x))

    def generate_gradcam(self, input_tensor: torch.Tensor) -> np.ndarray:

        self.eval()
        input_tensor.requires_grad_()
        output = self.forward(input_tensor)

        # Compute gradient wrt output score
        self.zero_grad()
        output.backward(retain_graph=True)

        if self.gradients is None or self.activations is None:
            # Fallback uniform heatmap if gradients unavailable
            return np.zeros((224, 224, 3), dtype=np.uint8)

        gradients = self.gradients.data.cpu().numpy()[0]
        activations = self.activations.data.cpu().numpy()[0]

        weights = np.mean(gradients, axis=(1, 2))
        cam = np.zeros(activations.shape[1:], dtype=np.float32)

        for i, w in enumerate(weights):
            cam += w * activations[i, :, :]

        cam = np.maximum(cam, 0)
        if np.max(cam) > 0:
            cam = cam / np.max(cam)

        cam = cv2.resize(cam, (224, 224))
        heatmap = cv2.applyColorMap(np.uint8(255 * cam), cv2.COLORMAP_JET)
        return cv2.cvtColor(heatmap, cv2.COLOR_BGR2RGB)


class ImageForensicsEngine:

    def __init__(self, device: str = "cpu"):
        self.device = torch.device(
            device if torch.cuda.is_available() and device == "cuda" else "cpu"
        )
        self.spatial_model = SpatialResNetExtractor(pretrained=True).to(self.device)
        ckpt_path = "checkpoints/best_image_model.pth"
        if os.path.exists(ckpt_path):
            try:
                self.spatial_model.load_state_dict(
                    torch.load(ckpt_path, map_location=self.device)
                )
            except Exception:
                pass
        self.spatial_model.eval()
        self.freq_analyzer = FrequencyDomainAnalyzer()

        self.transform = transforms.Compose(
            [
                transforms.Resize((224, 224)),
                transforms.ToTensor(),
                transforms.Normalize(
                    mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]
                ),
            ]
        )

    def analyze_image(self, image_path_or_pil: Any) -> Dict[str, Any]:

        if isinstance(image_path_or_pil, str):
            pil_img = Image.open(image_path_or_pil).convert("RGB")
        elif isinstance(image_path_or_pil, Image.Image):
            pil_img = image_path_or_pil.convert("RGB")
        elif isinstance(image_path_or_pil, np.ndarray):
            pil_img = Image.fromarray(
                cv2.cvtColor(image_path_or_pil, cv2.COLOR_BGR2RGB)
            )
        else:
            raise ValueError("Unsupported image input type")

        img_np = np.array(pil_img)

        # 1. Frequency Domain Analysis
        freq_score, fft_spectrum_vis = self.freq_analyzer.compute_fft_spectrum(img_np)

        # 2. Spatial CNN Inference
        input_tensor = self.transform(pil_img).unsqueeze(0).to(self.device)
        with torch.no_grad():
            spatial_score = float(self.spatial_model(input_tensor).item())

        # 3. Grad-CAM Generation
        try:
            gradcam_heatmap = self.spatial_model.generate_gradcam(input_tensor)
            # Overlay Grad-CAM onto original resized image
            resized_orig = cv2.resize(img_np, (224, 224))
            cam_overlay = cv2.addWeighted(resized_orig, 0.6, gradcam_heatmap, 0.4, 0)
        except Exception:
            cam_overlay = cv2.resize(img_np, (224, 224))

        # 4. Ensemble Score Fusion (60% Spatial + 40% Frequency)
        unified_image_score = 0.6 * spatial_score + 0.4 * freq_score

        return {
            "spatial_score": round(spatial_score, 4),
            "frequency_score": round(freq_score, 4),
            "image_risk_score": round(unified_image_score, 4),
            "fft_spectrum_vis": fft_spectrum_vis,
            "gradcam_overlay": cam_overlay,
            "is_fake": unified_image_score > 0.5,
            "image_resolution": f"{img_np.shape[1]}x{img_np.shape[0]}",
        }
