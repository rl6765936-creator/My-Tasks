"""עריכה ידנית בלוח השנה: הוספה, הזזה, שינוי משך ומחיקה של מפגשים."""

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
from tests.fakes import ScriptedModel


def at(days: int, hm: str) -> str:
    return f"{(START_DAY + timedelta(days=days)).isoformat()}T{hm}:00+02:00"


@pytest.fixture
def client(tmp_path, clock):
    container = AppContainer(settings=Settings(_env_file=None, data_dir=tmp_path), clock=clock)
    app = create_app(container, runner_factory=lambda c: AgentRunner(c, llm=ScriptedModel(script=[]), checkpointer=InMemorySaver()))
    return TestClient(app)


@pytest.fixture
def task_id(client):
    return client.post("/api/tasks", json={"title": "מטלה", "task_type": "scheduled", "deadline": at(4, "18:00"),
                                           "estimated_minutes": 240}).json()["id"]


def test_add_move_resize_delete(client, task_id):
    r = client.post("/api/sessions", json={"task_id": task_id, "start": at(1, "10:00"), "end": at(1, "11:00")})
    assert r.status_code == 200, r.text
    s = r.json()
    assert s["locked"] is True and s["warnings"] == []
    assert client.get("/api/tasks").json()[0]["scheduled_minutes"] == 60

    moved = client.patch(f"/api/sessions/{s['id']}", json={"start": at(2, "16:00"), "end": at(2, "18:00")}).json()
    assert moved["start"].startswith((START_DAY + timedelta(days=2)).isoformat())
    assert client.get("/api/tasks").json()[0]["scheduled_minutes"] == 120

    assert client.delete(f"/api/sessions/{s['id']}").json() == {"ok": True}
    assert client.get("/api/tasks").json()[0]["scheduled_minutes"] == 0
    assert client.delete(f"/api/sessions/{s['id']}").status_code == 404


def test_shabbat_is_refused_and_overlaps_warn(client, task_id):
    shabbat = client.post("/api/sessions", json={"task_id": task_id, "start": at(6, "10:00"), "end": at(6, "11:00")})
    assert shabbat.status_code == 400 and shabbat.json()["details"]["reason"] == "rest_time"

    client.post("/api/settings/rules", json={"weekday": 1, "start_time": "09:00", "end_time": "12:00", "kind": "class"})
    first = client.post("/api/sessions", json={"task_id": task_id, "start": at(1, "10:00"), "end": at(1, "11:00")}).json()
    assert [w["kind"] for w in first["warnings"]] == ["fixed_hours"]
    second = client.post("/api/sessions", json={"task_id": task_id, "start": at(1, "13:00"), "end": at(1, "14:00")}).json()
    third = client.patch(f"/api/sessions/{second['id']}", json={"start": at(1, "10:30"), "end": at(1, "11:30")}).json()
    assert {w["kind"] for w in third["warnings"]} == {"fixed_hours", "session"}


def test_invalid_ranges(client, task_id):
    bad = client.post("/api/sessions", json={"task_id": task_id, "start": at(1, "11:00"), "end": at(1, "10:00")})
    assert bad.status_code == 400
    assert client.post("/api/sessions", json={"task_id": 999, "start": at(1, "10:00"), "end": at(1, "11:00")}).status_code == 404
