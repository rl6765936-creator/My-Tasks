"""בדיקות לפעולות הידניות על משימות (מסך "המשימות שלי"): יצירה, עריכה, מחיקה, סימון והחזרה."""

from __future__ import annotations

from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from langgraph.checkpoint.memory import InMemorySaver

from daypilot.agent.runner import AgentRunner
from daypilot.api.app import create_app
from daypilot.config import Settings
from daypilot.container import AppContainer
from tests.conftest import START_DAY
from tests.fakes import ScriptedModel, call, say


def deadline(n: int) -> str:
    return f"{(START_DAY + timedelta(days=n)).isoformat()}T18:00:00+02:00"


@pytest.fixture
def container(tmp_path, clock):
    return AppContainer(settings=Settings(_env_file=None, data_dir=tmp_path), clock=clock)


def make_client(container, script=()):
    model = ScriptedModel(script=list(script))
    app = create_app(container, runner_factory=lambda c: AgentRunner(c, llm=model, checkpointer=InMemorySaver()))
    return TestClient(app)


def test_create_with_priority_and_category(container):
    client = make_client(container)
    r = client.post("/api/tasks", json={
        "title": "הגשת פרויקט", "task_type": "scheduled", "deadline": deadline(3), "estimated_minutes": 240,
        "priority": "urgent", "category": "work", "description": "פרק 3",
    })
    assert r.status_code == 200, r.text
    t = r.json()
    assert t["priority"] == "urgent" and t["importance"] == 5
    assert t["category"] == "work" and t["description"] == "פרק 3"
    assert t["scheduled_minutes"] == 0  # נוצרת בלי שיבוץ: השיבוץ עובר דרך העוזר
    listed = client.get("/api/tasks").json()
    assert [x["title"] for x in listed] == ["הגשת פרויקט"]


def test_create_validation(container):
    client = make_client(container)
    assert client.post("/api/tasks", json={"title": "x", "task_type": "scheduled"}).status_code == 422
    assert client.post("/api/tasks", json={"title": "x", "task_type": "open", "category": "nope"}).status_code == 422
    open_task = client.post("/api/tasks", json={"title": "לקנות מחברת", "task_type": "open"}).json()
    assert open_task["priority"] == "normal" and open_task["category"] == "other"


def test_edit_details_and_planning_fields(container):
    client = make_client(container)
    t = client.post("/api/tasks", json={"title": "מטלה", "task_type": "scheduled", "deadline": deadline(5),
                                        "estimated_minutes": 120}).json()
    r = client.patch(f"/api/tasks/{t['id']}", json={"title": "מטלה בסטטיסטיקה", "priority": "low", "category": "studies",
                                                    "deadline": deadline(6), "estimated_minutes": 180})
    assert r.status_code == 200, r.text
    e = r.json()
    assert e["title"] == "מטלה בסטטיסטיקה" and e["priority"] == "low" and e["category"] == "studies"
    assert e["estimated_minutes"] == 180 and e["remaining_minutes"] == 180
    assert client.patch(f"/api/tasks/{t['id']}", json={}).status_code == 400


def test_planning_change_blocked_when_sessions_exist(container):
    client = make_client(container, [
        call("propose_schedule", reason="שיבוץ", task_ids=[1]),
        say("הנה הצעה."),
        say("שובץ."),
    ])
    t = client.post("/api/tasks", json={"title": "מבחן", "task_type": "scheduled", "deadline": deadline(4),
                                        "estimated_minutes": 240}).json()
    thread = client.post("/api/chat/threads").json()["id"]
    turn = client.post(f"/api/chat/threads/{thread}/messages", json={"text": "תשבצי"}).json()
    assert turn["approval"] is not None
    client.post(f"/api/chat/threads/{thread}/decision", json={"action": "approve"})
    assert client.get("/api/tasks").json()[0]["scheduled_minutes"] > 0

    blocked = client.patch(f"/api/tasks/{t['id']}", json={"estimated_minutes": 300})
    assert blocked.status_code == 400 and blocked.json()["details"]["reason"] == "has_planned_sessions"
    # שינוי פרטים שלא נוגעים בלוח עדיין מותר
    assert client.patch(f"/api/tasks/{t['id']}", json={"priority": "important"}).json()["priority"] == "important"


def test_complete_reopen_delete(container):
    client = make_client(container)
    t = client.post("/api/tasks", json={"title": "סידור הבית", "task_type": "open", "category": "home"}).json()
    done = client.post(f"/api/tasks/{t['id']}/complete").json()
    assert done["status"] == "done" and done["completed_at"]
    assert client.get("/api/tasks").json() == []
    assert len(client.get("/api/tasks", params={"include_done": True}).json()) == 1
    assert client.post(f"/api/tasks/{t['id']}/reopen").json()["status"] == "active"
    assert client.delete(f"/api/tasks/{t['id']}").json() == {"ok": True}
    assert client.delete(f"/api/tasks/{t['id']}").status_code == 404
    assert client.get("/api/tasks", params={"include_done": True}).json() == []
