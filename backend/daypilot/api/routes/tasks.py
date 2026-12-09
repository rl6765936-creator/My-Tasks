"""פעולות ידניות על משימות מהממשק: יצירה, עריכה, מחיקה, סימון כבוצעה והחזרה לפעילות.

המשתמשת מבצעת אותן בעצמה, ולכן אין צורך באישור נוסף. שיבוץ זמן בלוח לא קורה כאן:
הוא עובר דרך העוזר, שמציע לוח ומחכה לאישור.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends

from daypilot.api.deps import AppState, state
from daypilot.domain.enums import PRIORITY_TO_IMPORTANCE, Priority
from daypilot.domain.schemas import TaskCreate, TaskManualUpdate

router = APIRouter(prefix="/api/tasks")


class TaskCreateIn(TaskCreate):
    priority: Priority | None = None  # אם נשלח, גובר על importance


class TaskUpdateIn(TaskManualUpdate):
    priority: Priority | None = None


def _with_priority(data: TaskUpdateIn) -> dict:
    fields = data.model_dump(exclude_unset=True)
    priority = fields.pop("priority", None)
    if priority is not None:
        fields["importance"] = PRIORITY_TO_IMPORTANCE[Priority(priority)]
    return fields


@router.post("")
def create_task(data: TaskCreateIn, app: AppState = Depends(state)) -> dict:
    fields = data.model_dump(exclude={"priority"})
    if data.priority is not None:
        fields["importance"] = PRIORITY_TO_IMPORTANCE[data.priority]
    with app.container.unit() as svc:
        task = svc.tasks.create(app.user_id, TaskCreate.model_validate(fields))
        return svc.tasks.view(task).model_dump(mode="json")


@router.patch("/{task_id}")
def update_task(task_id: int, data: TaskUpdateIn, app: AppState = Depends(state)) -> dict:
    fields = _with_priority(data)
    with app.container.unit() as svc:
        task = svc.tasks.update_manual(app.user_id, task_id, TaskManualUpdate.model_validate(fields))
        return svc.tasks.view(task).model_dump(mode="json")


@router.post("/{task_id}/complete")
def complete_task(task_id: int, app: AppState = Depends(state)) -> dict:
    with app.container.unit() as svc:
        task = svc.tasks.mark_done(app.user_id, task_id)
        return svc.tasks.view(task).model_dump(mode="json")


@router.post("/{task_id}/reopen")
def reopen_task(task_id: int, app: AppState = Depends(state)) -> dict:
    with app.container.unit() as svc:
        task = svc.tasks.reopen(app.user_id, task_id)
        return svc.tasks.view(task).model_dump(mode="json")


@router.delete("/{task_id}")
def delete_task(task_id: int, app: AppState = Depends(state)) -> dict:
    with app.container.unit() as svc:
        svc.tasks.delete(app.user_id, task_id)
    return {"ok": True}
