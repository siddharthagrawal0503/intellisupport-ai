import pytest

from app.models import Ticket, TicketEvent


@pytest.fixture
def ticket_of(Session):
    """Create a ticket for a driver straight in the database and return its id."""

    def _create(driver_client, status="open"):
        with Session() as db:
            t = Ticket(
                driver_id=driver_client.driver["id"],
                subject="Payout missing",
                category="payment",
                description="Payout for 20 Nov did not arrive.",
                status=status,
            )
            t.events.append(TicketEvent(event_type="created", message="Ticket raised by the AI assistant from chat"))
            db.add(t)
            db.commit()
            return t.id

    return _create


def test_driver_sees_only_their_own_tickets(make_driver, ticket_of):
    asha, ravi = make_driver("Asha"), make_driver("Ravi")
    ticket_id = ticket_of(asha)

    assert [t["id"] for t in asha.get("/api/tickets").json()] == [ticket_id]
    assert ravi.get("/api/tickets").json() == []


@pytest.mark.parametrize("method", ["get", "patch"])
def test_another_drivers_ticket_returns_404(make_driver, ticket_of, method):
    asha, ravi = make_driver("Asha"), make_driver("Ravi")
    ticket_id = ticket_of(asha)

    if method == "get":
        r = ravi.get(f"/api/tickets/{ticket_id}")
    else:
        r = ravi.patch(f"/api/tickets/{ticket_id}", json={"status": "closed"})
    assert r.status_code == 404
    # 404, not 403: a driver can't even learn that the ticket exists.
    assert asha.get(f"/api/tickets/{ticket_id}").json()["status"] == "open"


def test_close_and_reopen_add_history_events(driver, ticket_of):
    ticket_id = ticket_of(driver)

    closed = driver.patch(f"/api/tickets/{ticket_id}", json={"status": "closed"}).json()
    assert closed["status"] == "closed"
    assert closed["events"][-1]["message"] == "Status changed from Open to Closed"

    reopened = driver.patch(f"/api/tickets/{ticket_id}", json={"status": "open"}).json()
    assert reopened["status"] == "open"
    assert len(reopened["events"]) == 3


def test_setting_the_same_status_adds_no_event(driver, ticket_of):
    ticket_id = ticket_of(driver)
    r = driver.patch(f"/api/tickets/{ticket_id}", json={"status": "open"})
    assert len(r.json()["events"]) == 1


@pytest.mark.parametrize("status", ["in_progress", "resolved"])
def test_drivers_cannot_set_support_only_statuses(driver, ticket_of, status):
    ticket_id = ticket_of(driver)
    r = driver.patch(f"/api/tickets/{ticket_id}", json={"status": status})
    assert r.status_code == 403


def test_tickets_need_sign_in(client):
    assert client.get("/api/tickets").status_code == 401
