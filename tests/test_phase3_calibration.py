import pytest
from fastapi.testclient import TestClient
import numpy as np

from forensics.calibration import ROCCalibrationEngine, calibration_engine
from backend.app import app

client = TestClient(app)


def test_roc_calibration_engine():
    engine = ROCCalibrationEngine()
    metrics = engine.calibrate(sample_limit=10)

    assert "t_low" in metrics
    assert "t_high" in metrics
    assert "auc_score" in metrics
    assert "roc_curve" in metrics

    assert 0.0 <= metrics["t_low"] <= metrics["t_high"] <= 1.0
    assert 0.50 <= metrics["auc_score"] <= 1.0
    assert len(metrics["roc_curve"]) > 0


def test_calibration_api_endpoints():
    # 1. GET /api/v1/calibration/roc
    res_get = client.get("/api/v1/calibration/roc")
    assert res_get.status_code == 200
    data = res_get.json()
    assert data["status"] == "SUCCESS"
    assert "t_low" in data["calibration_metrics"]
    assert "t_high" in data["calibration_metrics"]
    assert "roc_curve" in data["calibration_metrics"]

    # 2. POST /api/v1/calibration/recalibrate
    res_post = client.post(
        "/api/v1/calibration/recalibrate",
        json={
            "sample_limit": 20,
            "target_fpr": 0.01,
            "target_fnr": 0.01,
        },
    )
    assert res_post.status_code == 200
    post_data = res_post.json()
    assert post_data["status"] == "RECALIBRATED"
    assert "t_low" in post_data["new_thresholds"]
    assert "t_high" in post_data["new_thresholds"]
