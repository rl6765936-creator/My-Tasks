"""עריכה ידנית של מפגשים מלוח השנה: הוספה, הזזה, שינוי משך ומחיקה.

המשתמשת מבצעת את השינוי בעצמה, ולכן הוא נשמר מיד. שבת וחג חסומים.
התנגשות עם שעות קבועות או עם מפגש אחר מוחזרת כאזהרה (warnings) ולא חוסמת.
"""

from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from daypilot.api.deps import AppState, state

router = APIRouter(prefix="/api/sessions")


class SessionIn(BaseModel):
    task_id: int
    start: datetime
    end: datetime


class SessionMove(BaseModel):
    start: datetime
    end: datetime


def _out(row, warnings: list[dict]) -> dict:
    return {"id": row.id, "task_id": row.task_id, "start": row.start.isoformat(), "end": row.end.isoformat(),
            "status": row.status, "locked": row.locked, "warnings": warnings}


@router.post("")
def add_session(data: SessionIn, app: AppState = Depends(state)) -> dict:
    with app.container.unit() as svc:
        row, warnings = svc.schedule.add_manual_session(app.user_id, data.task_id, data.start, data.end)
        return _out(row, warnings)


@router.patch("/{session_id}")
def move_session(session_id: int, data: SessionMove, app: AppState = Depends(state)) -> dict:
    with app.container.unit() as svc:
        row, warnings = svc.schedule.move_manual_session(app.user_id, session_id, data.start, data.end)
        return _out(row, warnings)


@router.delete("/{session_id}")
def delete_session(session_id: int, app: AppState = Depends(state)) -> dict:
    with app.container.unit() as svc:
        svc.schedule.delete_manual_session(app.user_id, session_id)
    return {"ok": True}
