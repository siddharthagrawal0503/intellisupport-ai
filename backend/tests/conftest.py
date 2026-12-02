"""Shared test setup: a fresh in-memory database per test and a fake Claude client.

No test here calls the real Claude API or touches backend/intellisupport.db.
"""

import importlib
import itertools
import os
from types import SimpleNamespace

os.environ["DATABASE_URL"] = "sqlite://"  # must be set before the app is imported

import anthropic  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app import security  # noqa: E402
from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.services import ai_support  # noqa: E402

# The Anthropic SDK ships its own HTTP library (httpx2 in new versions, httpx in older ones).
try:
    httpx = importlib.import_module("httpx2")
except ImportError:
    httpx = importlib.import_module("httpx")

PASSWORD = "Testpass123"

TICKET_INPUT = {
    "category": "payment",
    "subject": "Payout for 20 Nov not received",
    "description": "Payout of ₹1,200 for 20 Nov has not reached my bank account.",
    "summary": "Your payout of ₹1,200 for 20 Nov has not reached your bank.",
    "key_details": ["Amount: ₹1,200", "Date: 20 Nov"],
}


# ---------- fake Claude ----------

_ids = itertools.count(1)


def text_reply(text):
    return SimpleNamespace(stop_reason="end_turn", content=[SimpleNamespace(type="text", text=text)])


def tool_block(tool_input, name="create_support_ticket"):
    return SimpleNamespace(type="tool_use", id=f"toolu_{next(_ids)}", name=name, input=tool_input)


def tool_reply(*blocks):
    return SimpleNamespace(stop_reason="tool_use", content=list(blocks))


def stop_reply(stop_reason):
    return SimpleNamespace(stop_reason=stop_reason, content=[])


def api_error(cls, status_code):
    request = httpx.Request("POST", "https://api.anthropic.com/v1/messages")
    return cls("fake error", response=httpx.Response(status_code, request=request), body=None)


def connection_error():
    return anthropic.APIConnectionError(request=httpx.Request("POST", "https://api.anthropic.com/v1/messages"))


class FakeMessages:
    """Plays back queued responses (or raises queued exceptions) and records every call."""

    def __init__(self):
        self.queue = []
        self.calls = []

    def create(self, **kwargs):
        # Copy the list: generate_reply keeps appending to it after the call.
        self.calls.append({**kwargs, "messages": list(kwargs["messages"])})
        if not self.queue:
            raise AssertionError("Claude was called more times than the test expected")
        item = self.queue.pop(0)
        if isinstance(item, BaseException):
            raise item
        return item


class FakeClaude:
    def __init__(self):
        self.messages = FakeMessages()

    def queue(self, *items):
        self.messages.queue.extend(items)

    @property
    def calls(self):
        return self.messages.calls


@pytest.fixture
def claude(monkeypatch):
    fake = FakeClaude()
    monkeypatch.setattr(ai_support, "_client", fake)
    return fake


@pytest.fixture(autouse=True)
def fast_password_hashing(monkeypatch):
    # 390,000 PBKDF2 rounds are right for real passwords but make every test login slow.
    monkeypatch.setattr(security, "ITERATIONS", 1_000)


# ---------- database and HTTP clients ----------

@pytest.fixture
def Session():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    def override_get_db():
        db = factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    yield factory
    app.dependency_overrides.clear()
    engine.dispose()


@pytest.fixture
def client(Session):
    """A client with no one signed in."""
    return TestClient(app)


@pytest.fixture
def make_driver(Session):
    """Register a driver and return a client that is signed in as them (its own cookie jar)."""
    counter = itertools.count(1)

    def _make(name="Ravi Kumar"):
        c = TestClient(app)
        email = f"driver{next(counter)}@example.com"
        r = c.post("/api/auth/register", json={"full_name": name, "email": email, "phone": "+91 98765 43210", "password": PASSWORD})
        assert r.status_code == 201, r.text
        r = c.post("/api/auth/login", json={"email": email, "password": PASSWORD})
        assert r.status_code == 200, r.text
        c.driver = r.json()["driver"]
        return c

    return _make


@pytest.fixture
def driver(make_driver):
    return make_driver()
