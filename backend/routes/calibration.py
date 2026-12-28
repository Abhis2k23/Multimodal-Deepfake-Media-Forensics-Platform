from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from typing import Dict, Any, Optional

from forensics.calibration import calibration_engine
from backend.routes.analyze import fusion_engine

router = APIRouter(
    prefix="/api/v1/calibration", tags=["Empirical ROC Calibration"]
)


class RecalibrationRequest(BaseModel):
    sample_limit: Optional[int] = 50
    target_fpr: Optional[float] = 0.01
    target_fnr: Optional[float] = 0.01


@router.get("/roc")
def get_roc_calibration():
    """
    Retrieve empirical ROC curve data points (FPR, TPR, FNR), AUC score,
    and dynamically derived cutoffs T_low (target FPR <= 1%) and T_high (target FNR <= 1%).
    """
    metrics = calibration_engine.get_metrics()

    # Sync fusion engine with derived thresholds
    fusion_engine.set_thresholds(metrics["t_low"], metrics["t_high"])

    return {
        "status": "SUCCESS",
        "calibration_metrics": metrics,
    }


@router.post("/recalibrate")
def recalibrate_roc(request: RecalibrationRequest):
    """
    Trigger empirical re-calibration on validation dataset split,
    updating ROC cutoffs T_low and T_high dynamically in memory.
    """
    if request.target_fpr is not None:
        calibration_engine.target_fpr = request.target_fpr
    if request.target_fnr is not None:
        calibration_engine.target_fnr = request.target_fnr

    metrics = calibration_engine.calibrate(
        sample_limit=request.sample_limit or 50
    )
    fusion_engine.set_thresholds(metrics["t_low"], metrics["t_high"])

    return {
        "status": "RECALIBRATED",
        "new_thresholds": {
            "t_low": metrics["t_low"],
            "t_high": metrics["t_high"],
        },
        "metrics": metrics,
    }
