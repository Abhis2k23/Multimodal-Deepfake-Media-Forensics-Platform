import sqlite3
import json
import uuid
import datetime
from contextlib import contextmanager
from typing import List, Dict, Any, Optional
import os


def _sanitize_for_json(obj: Any) -> Any:
    if hasattr(obj, "tolist"):
        return obj.tolist()
    elif isinstance(obj, (datetime.date, datetime.datetime)):
        return obj.isoformat()
    elif isinstance(obj, dict):
        return {str(k): _sanitize_for_json(v) for k, v in obj.items()}
    elif isinstance(obj, (list, tuple)):
        return [_sanitize_for_json(i) for i in obj]
    elif hasattr(obj, "item") and callable(getattr(obj, "item")):
        return obj.item()
    return obj


class TriageDatabase:
    """
    SQLite Database Manager for Human-in-the-Loop Triage Queue & Analyst Audit Logs.
    """

    def __init__(self, db_path: str = "forensics_triage.db"):
        self.db_path = db_path
        self._init_db()

    @contextmanager
    def _get_connection(self):
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        try:
            yield conn
        finally:
            conn.close()

    def _init_db(self):
        with self._get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS triage_queue (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    item_id TEXT UNIQUE NOT NULL,
                    file_name TEXT NOT NULL,
                    media_type TEXT NOT NULL,
                    risk_score REAL NOT NULL,
                    triage_decision TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'PENDING',
                    breakdown_json TEXT NOT NULL,
                    analyst_notes TEXT DEFAULT '',
                    created_at TEXT NOT NULL,
                    reviewed_at TEXT DEFAULT ''
                )
            """
            )
            conn.commit()

    def add_to_queue(
        self,
        file_name: str,
        media_type: str,
        risk_score: float,
        triage_decision: str,
        modality_breakdown: Dict[str, Any],
        status: str = "PENDING",
    ) -> str:
        item_id = f"TRG-{uuid.uuid4().hex[:8].upper()}"
        created_at = datetime.datetime.now().isoformat()
        sanitized_breakdown = _sanitize_for_json(modality_breakdown)
        breakdown_json = json.dumps(sanitized_breakdown)

        with self._get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                """
                INSERT INTO triage_queue (
                    item_id, file_name, media_type, risk_score,
                    triage_decision, status, breakdown_json, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
                (
                    item_id,
                    file_name,
                    media_type,
                    risk_score,
                    triage_decision,
                    status,
                    breakdown_json,
                    created_at,
                ),
            )
            conn.commit()

        return item_id

    def get_pending_queue(self) -> List[Dict[str, Any]]:
        with self._get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "SELECT * FROM triage_queue WHERE status = 'PENDING' ORDER BY id DESC"
            )
            rows = cursor.fetchall()

        items = []
        for row in rows:
            d = dict(row)
            d["modality_breakdown"] = json.loads(d["breakdown_json"])
            items.append(d)
        return items

    def get_all_items(self) -> List[Dict[str, Any]]:
        with self._get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM triage_queue ORDER BY id DESC")
            rows = cursor.fetchall()

        items = []
        for row in rows:
            d = dict(row)
            d["modality_breakdown"] = json.loads(d["breakdown_json"])
            items.append(d)
        return items

    def update_verdict(
        self, item_id: str, action: str, analyst_notes: str = ""
    ) -> bool:
        """
        Action: 'APPROVE' (Analyst verified as Authentic) or 'REJECT' (Analyst verified as Deepfake)
        """
        status = "APPROVED" if action.upper() == "APPROVE" else "REJECTED"
        reviewed_at = datetime.datetime.now().isoformat()

        with self._get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                """
                UPDATE triage_queue
                SET status = ?, analyst_notes = ?, reviewed_at = ?
                WHERE item_id = ?
            """,
                (status, analyst_notes, reviewed_at, item_id),
            )
            conn.commit()
            return cursor.rowcount > 0

    def get_queue_statistics(self) -> Dict[str, Any]:
        with self._get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT COUNT(*) as total FROM triage_queue")
            total = cursor.fetchone()["total"]

            cursor.execute(
                "SELECT COUNT(*) as pending FROM triage_queue WHERE status = 'PENDING'"
            )
            pending = cursor.fetchone()["pending"]

            cursor.execute(
                "SELECT COUNT(*) as approved FROM triage_queue WHERE status = 'APPROVED'"
            )
            approved = cursor.fetchone()["approved"]

            cursor.execute(
                "SELECT COUNT(*) as rejected FROM triage_queue WHERE status = 'REJECTED'"
            )
            rejected = cursor.fetchone()["rejected"]

            cursor.execute(
                "SELECT AVG(risk_score) as avg_risk FROM triage_queue"
            )
            avg_risk = cursor.fetchone()["avg_risk"]

            cursor.execute(
                "SELECT COUNT(*) as high_risk FROM triage_queue WHERE status = 'PENDING' AND risk_score >= 0.5"
            )
            high_risk_pending = cursor.fetchone()["high_risk"]

            cursor.execute(
                "SELECT media_type, COUNT(*) as cnt FROM triage_queue GROUP BY media_type"
            )
            media_rows = cursor.fetchall()

        media_breakdown = {"image": 0, "video": 0, "audio": 0}
        for row in media_rows:
            mt = str(row["media_type"]).lower()
            media_breakdown[mt] = row["cnt"]

        resolved = approved + rejected
        resolution_rate = round((resolved / total) * 100.0, 1) if total > 0 else 100.0

        return {
            "total_triage_requests": total,
            "pending_review": pending,
            "approved_authentic": approved,
            "rejected_deepfake": rejected,
            "avg_risk_score": round(float(avg_risk), 4) if avg_risk is not None else 0.0,
            "high_risk_pending": high_risk_pending,
            "resolution_rate": resolution_rate,
            "media_type_breakdown": media_breakdown,
        }
