import pytest
from fastapi.testclient import TestClient
import tempfile
import os

from backend.app import app
from backend.triage_db import TriageDatabase

client = TestClient(app)


def test_health_check_endpoint():
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "HEALTHY"
    assert "active_modules" in data


def test_triage_database_ops(tmp_path):
    db_file = os.path.join(tmp_path, "test_triage.db")
    db = TriageDatabase(db_path=db_file)

    # 1. Add item to queue
    item_id = db.add_to_queue(
        file_name="suspicious_clip.mp4",
        media_type="video",
        risk_score=0.52,
        triage_decision="HUMAN_TRIAGE",
        modality_breakdown={"video": 0.55, "audio": 0.49},
    )
    assert item_id.startswith("TRG-")

    # 2. Query pending queue
    pending = db.get_pending_queue()
    assert len(pending) == 1
    assert pending[0]["item_id"] == item_id

    # 3. Update verdict (Approve as authentic)
    success = db.update_verdict(
        item_id, action="APPROVE", analyst_notes="Verified real speaker"
    )
    assert success == True

    # 4. Check statistics
    stats = db.get_queue_statistics()
    assert stats["pending_review"] == 0
    assert stats["approved_authentic"] == 1


def test_triage_api_routes():
    res_queue = client.get("/api/v1/triage/queue")
    assert res_queue.status_code == 200
    assert "pending_count" in res_queue.json()

    res_stats = client.get("/api/v1/triage/stats")
    assert res_stats.status_code == 200
    assert "total_triage_requests" in res_stats.json()
