import numpy as np
from typing import Dict, Any, Optional, List, Tuple


class MultimodalFusionEngine:
    """
    Multimodal Dempster-Shafer Evidence Fusion Engine for Deepfake & Synthetic Media Detection.
    Combines evidence mass functions across Image, Video, Audio, and SyncNet modalities.
    """

    def __init__(
        self, t_low: Optional[float] = None, t_high: Optional[float] = None
    ):
        # Empirically calibrated ROC thresholds from validation dataset splits
        # T_low: Cutoff for target FPR <= 1.0% (Automated Pass)
        # T_high: Cutoff for target FNR <= 1.0% (Automated Flag)
        self.t_low = t_low if t_low is not None else 0.30
        self.t_high = t_high if t_high is not None else 0.70

        # Empirical Modality Reliabilities r_i in (0, 1)
        self.reliability_map = {
            "image": 0.80,
            "video": 0.85,
            "audio": 0.85,
            "cross_modal_sync": 0.75,
        }

    def set_thresholds(self, t_low: float, t_high: float):
        """Dynamically update ROC calibrated thresholds."""
        self.t_low = float(t_low)
        self.t_high = float(t_high)

    @staticmethod
    def _ds_combine_two(
        m1: Dict[str, float], m2: Dict[str, float]
    ) -> Dict[str, float]:
        """
        Dempster's Rule of Combination for two mass functions m1 and m2 over frame of
        discernment Theta = {Real, Fake}.
        m(Fake), m(Real), m(Omega)
        """
        # Conflict factor K
        K = m1["Real"] * m2["Fake"] + m1["Fake"] * m2["Real"]
        K = float(np.clip(K, 0.0, 1.0 - 1e-6))
        norm = 1.0 / (1.0 - K)

        m_fake = norm * (
            m1["Fake"] * m2["Fake"]
            + m1["Fake"] * m2["Omega"]
            + m1["Omega"] * m2["Fake"]
        )
        m_real = norm * (
            m1["Real"] * m2["Real"]
            + m1["Real"] * m2["Omega"]
            + m1["Omega"] * m2["Real"]
        )
        m_omega = norm * (m1["Omega"] * m2["Omega"])

        # Normalize to ensure floating point stability sum = 1.0
        total = m_fake + m_real + m_omega + 1e-12
        return {
            "Fake": float(m_fake / total),
            "Real": float(m_real / total),
            "Omega": float(m_omega / total),
        }

    def fuse_scores(
        self,
        image_score: Optional[float] = None,
        video_score: Optional[float] = None,
        audio_score: Optional[float] = None,
        sync_score: Optional[float] = None,
    ) -> Dict[str, Any]:

        modalities: List[Tuple[str, float, float]] = []
        breakdown = {}

        if image_score is not None:
            modalities.append(
                ("image", float(image_score), self.reliability_map["image"])
            )
            breakdown["image"] = round(image_score, 4)

        if video_score is not None:
            modalities.append(
                ("video", float(video_score), self.reliability_map["video"])
            )
            breakdown["video"] = round(video_score, 4)

        if audio_score is not None:
            modalities.append(
                ("audio", float(audio_score), self.reliability_map["audio"])
            )
            breakdown["audio"] = round(audio_score, 4)

        if sync_score is not None:
            modalities.append(
                (
                    "cross_modal_sync",
                    float(sync_score),
                    self.reliability_map["cross_modal_sync"],
                )
            )
            breakdown["cross_modal_sync"] = round(sync_score, 4)

        if not modalities:
            return {
                "unified_risk_score": 0.0,
                "risk_percentage": 0.0,
                "triage_decision": "PASS",
                "verdict": "AUTHENTIC",
                "confidence_level": "HIGH",
                "modality_breakdown": {},
                "dempster_shafer_masses": {"Fake": 0.0, "Real": 1.0, "Omega": 0.0},
                "requires_human_review": False,
            }

        # 1. Initialize Dempster-Shafer Mass Functions m_i for each modality
        mass_functions = []
        per_modality_masses = {}
        for name, score, r in modalities:
            m_fake = r * score
            m_real = r * (1.0 - score)
            m_omega = 1.0 - r
            mass_functions.append({"Fake": m_fake, "Real": m_real, "Omega": m_omega})
            per_modality_masses[name] = {
                "Fake": round(m_fake, 4),
                "Real": round(m_real, 4),
                "Omega": round(m_omega, 4),
                "reliability": r,
            }

        # 2. Sequential Dempster-Shafer Combination (m1 (+) m2 (+) ... (+) mn)
        current_mass = mass_functions[0]
        conflict_factors = []
        for next_mass in mass_functions[1:]:
            raw_k = (
                current_mass["Real"] * next_mass["Fake"]
                + current_mass["Fake"] * next_mass["Real"]
            )
            conflict_factors.append(float(np.clip(raw_k, 0.0, 1.0 - 1e-6)))
            current_mass = self._ds_combine_two(current_mass, next_mass)

        max_conflict_k = max(conflict_factors) if conflict_factors else 0.0

        # 3. Calculate Unified Risk Score from Combined Mass Function
        # Bel(Fake) = m(Fake), Pl(Fake) = m(Fake) + m(Omega)
        bel_fake = current_mass["Fake"]
        bel_real = current_mass["Real"]
        unc_omega = current_mass["Omega"]
        pl_fake = bel_fake + unc_omega

        # Risk Score: Combined belief in Fake + scaled uncommitted belief
        unified_risk = bel_fake + (
            unc_omega * (bel_fake / (bel_fake + bel_real + 1e-8))
        )
        unified_risk = float(np.clip(unified_risk, 0.0, 1.0))
        risk_percentage = round(unified_risk * 100.0, 2)

        # 4. Triage Routing based on ROC Thresholds
        if unified_risk < self.t_low:
            triage_decision = "PASS"
            verdict = "AUTHENTIC MEDIA"
            requires_human_review = False
            confidence = "HIGH"
        elif unified_risk > self.t_high:
            triage_decision = "FLAG"
            verdict = "HIGH RISK DEEPFAKE"
            requires_human_review = False
            confidence = "HIGH"
        else:
            triage_decision = "HUMAN_TRIAGE"
            verdict = "SUSPICIOUS / BORDERLINE"
            requires_human_review = True
            confidence = "UNCERTAIN"

        return {
            "unified_risk_score": round(unified_risk, 4),
            "risk_percentage": risk_percentage,
            "triage_decision": triage_decision,
            "verdict": verdict,
            "confidence_level": confidence,
            "thresholds": {"t_low": self.t_low, "t_high": self.t_high},
            "modality_breakdown": breakdown,
            "dempster_shafer_masses": {
                "Fake": round(bel_fake, 4),
                "Real": round(bel_real, 4),
                "Omega": round(unc_omega, 4),
            },
            "belief_fake": round(bel_fake, 4),
            "plausibility_fake": round(pl_fake, 4),
            "conflict_factor_k": round(max_conflict_k, 4),
            "active_modality_count": len(modalities),
            "per_modality_masses": per_modality_masses,
            "requires_human_review": requires_human_review,
        }
