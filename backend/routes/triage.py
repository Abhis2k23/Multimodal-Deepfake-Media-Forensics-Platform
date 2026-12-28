from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from backend.triage_db import TriageDatabase

router = APIRouter(
    prefix="/api/v1/triage", tags=["Human-in-the-Loop Triage Queue"]
)
db_manager = TriageDatabase()


class ReviewSubmission(BaseModel):
    item_id: str
    action: str  # 'APPROVE' (Authentic) or 'REJECT' (Deepfake)
    notes: Optional[str] = ""


@router.get("/queue")
def get_pending_queue():
    """Retrieve pending borderline cases awaiting human analyst review."""
    items = db_manager.get_pending_queue()
    return {
        "pending_count": len(items),
        "items": items,
    }


@router.get("/all")
def get_all_triage_items():
    """Retrieve complete audit history of triage queue."""
    return {"items": db_manager.get_all_items()}


@router.post("/review")
def submit_analyst_review(submission: ReviewSubmission):
    """Submit analyst verdict (APPROVE authentic or REJECT deepfake) for a pending triage case."""
    if submission.action.upper() not in ["APPROVE", "REJECT"]:
        raise HTTPException(
            status_code=400, detail="Action must be 'APPROVE' or 'REJECT'."
        )

    success = db_manager.update_verdict(
        item_id=submission.item_id,
        action=submission.action,
        analyst_notes=submission.notes or "",
    )

    if not success:
        raise HTTPException(status_code=404, detail="Item ID not found.")

    return {
        "status": "SUCCESS",
        "item_id": submission.item_id,
        "new_status": (
            "APPROVED" if submission.action.upper() == "APPROVE" else "REJECTED"
        ),
        "notes": submission.notes,
    }


@router.get("/stats")
def get_triage_stats():
    """Get platform operational triage statistics."""
    return db_manager.get_queue_statistics()
