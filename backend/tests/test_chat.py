"""Chat endpoint and AI tool loop, with Claude replaced by a fake that plays back scripted replies."""

import anthropic
import pytest

from app.routers import chat as chat_router
from app.services.ai_support import MAX_TOOL_ROUNDS, REFUSAL_TEXT, TICKET_TOOL
from tests.conftest import (
    TICKET_INPUT,
    api_error,
    connection_error,
    stop_reply,
    text_reply,
    tool_block,
    tool_reply,
)


def send(client, message, conversation_id=None):
    return client.post("/api/chat", json={"message": message, "conversation_id": conversation_id})


def last_tool_results(call):
    """The tool_result blocks the backend sent back to Claude in this call."""
    return call["messages"][-1]["content"]


def counts(driver):
    return len(driver.get("/api/tickets").json()), len(driver.get("/api/chat/history").json())


# ---------- normal replies ----------

def test_plain_reply_is_saved_with_the_conversation(driver, claude):
    claude.queue(text_reply("Please send me the order ID."))

    r = send(driver, "My payout is missing")
    assert r.status_code == 200
    body = r.json()
    assert body["assistant_message"]["content"] == "Please send me the order ID."
    assert body["assistant_message"]["ticket"] is None

    history = driver.get(f"/api/chat/history/{body['conversation_id']}").json()
    assert [m["role"] for m in history["messages"]] == ["user", "assistant"]


def test_claude_gets_system_prompt_tool_and_driver_name(driver, claude):
    claude.queue(text_reply("ok"))
    send(driver, "Hello")

    call = claude.calls[0]
    assert "IntelliSupport" in call["system"]
    assert "Ravi Kumar" in call["system"]
    assert call["tools"] == [TICKET_TOOL]
    assert call["messages"] == [{"role": "user", "content": "Hello"}]


def test_earlier_messages_are_sent_as_history(driver, claude):
    claude.queue(text_reply("What is the order ID?"), text_reply("Thanks."))
    cid = send(driver, "Item missing at pickup").json()["conversation_id"]
    send(driver, "Order 4411", cid)

    assert claude.calls[1]["messages"] == [
        {"role": "user", "content": "Item missing at pickup"},
        {"role": "assistant", "content": "What is the order ID?"},
        {"role": "user", "content": "Order 4411"},
    ]


def test_another_drivers_conversation_returns_404_without_calling_claude(make_driver, claude):
    asha, ravi = make_driver("Asha"), make_driver("Ravi")
    claude.queue(text_reply("ok"))
    cid = send(asha, "Hi").json()["conversation_id"]

    assert send(ravi, "Hi", cid).status_code == 404
    assert ravi.get(f"/api/chat/history/{cid}").status_code == 404
    assert len(claude.calls) == 1


def test_chat_needs_sign_in(client, claude):
    assert send(client, "Hi").status_code == 401
    assert claude.calls == []


# ---------- tool loop: raising tickets ----------

def test_tool_call_creates_ticket_linked_to_the_reply(driver, claude):
    claude.queue(
        tool_reply(tool_block(TICKET_INPUT)),
        text_reply("Your ticket is TKT-1001. Support will reply on the My Tickets page."),
    )

    body = send(driver, "Yes, raise it").json()
    assert body["assistant_message"]["ticket"] == {"id": 1, "ticket_code": "TKT-1001", "subject": TICKET_INPUT["subject"]}

    # The ticket code went back to Claude as a successful tool result.
    [result] = last_tool_results(claude.calls[1])
    assert result["type"] == "tool_result"
    assert result["content"] == "Created ticket TKT-1001."
    assert result["is_error"] is False

    [ticket] = driver.get("/api/tickets").json()
    assert ticket["summary"] == TICKET_INPUT["summary"]
    assert ticket["key_details"] == TICKET_INPUT["key_details"]
    assert ticket["events"][0]["message"] == "Ticket raised by the AI assistant from chat"


def test_invalid_tool_input_is_reported_back_to_claude(driver, claude):
    claude.queue(
        tool_reply(tool_block({**TICKET_INPUT, "subject": "Hi"})),  # too short for TicketCreate
        text_reply("Sorry, I couldn't raise the ticket."),
    )

    send(driver, "Raise a ticket")
    [result] = last_tool_results(claude.calls[1])
    assert result["is_error"] is True
    assert "subject" in result["content"]
    assert counts(driver)[0] == 0


def test_open_ticket_of_same_category_in_same_chat_is_not_duplicated(driver, claude):
    claude.queue(
        tool_reply(tool_block(TICKET_INPUT)), text_reply("Ticket TKT-1001 raised."),
        tool_reply(tool_block(TICKET_INPUT)), text_reply("You already have TKT-1001."),
    )
    cid = send(driver, "Yes").json()["conversation_id"]
    second = send(driver, "Raise it again", cid).json()

    [result] = last_tool_results(claude.calls[3])
    assert result["is_error"] is True
    assert "TKT-1001" in result["content"]
    assert second["assistant_message"]["ticket"] is None
    assert counts(driver)[0] == 1


def test_closed_ticket_does_not_block_a_new_one(driver, claude):
    claude.queue(
        tool_reply(tool_block(TICKET_INPUT)), text_reply("TKT-1001 raised."),
        tool_reply(tool_block(TICKET_INPUT)), text_reply("TKT-1002 raised."),
    )
    cid = send(driver, "Yes").json()["conversation_id"]
    driver.patch("/api/tickets/1", json={"status": "closed"})

    second = send(driver, "It happened again, raise a new one", cid).json()
    assert second["assistant_message"]["ticket"]["ticket_code"] == "TKT-1002"


def test_only_one_ticket_per_reply(driver, claude):
    claude.queue(
        tool_reply(tool_block(TICKET_INPUT), tool_block({**TICKET_INPUT, "category": "account"})),
        text_reply("TKT-1001 raised."),
    )
    send(driver, "Yes")

    first, second = last_tool_results(claude.calls[1])
    assert first["is_error"] is False
    assert second["is_error"] is True
    assert counts(driver)[0] == 1


def test_unknown_tool_name_is_rejected(driver, claude):
    claude.queue(tool_reply(tool_block({}, name="delete_account")), text_reply("I can't do that."))
    send(driver, "Delete my account")

    [result] = last_tool_results(claude.calls[1])
    assert result["is_error"] is True
    assert counts(driver)[0] == 0


def test_tool_loop_stops_and_saves_nothing(driver, claude):
    # Claude keeps asking for tools and never gives a final answer.
    claude.queue(*[tool_reply(tool_block(TICKET_INPUT)) for _ in range(MAX_TOOL_ROUNDS)])

    r = send(driver, "Yes")
    assert r.status_code == 502
    assert len(claude.calls) == MAX_TOOL_ROUNDS
    # The ticket flushed in round 1 was rolled back together with the messages.
    assert counts(driver) == (0, 0)


# ---------- stop reasons ----------

def test_refusal_returns_the_safe_fixed_text(driver, claude):
    claude.queue(stop_reply("refusal"))
    r = send(driver, "something harmful")
    assert r.status_code == 200
    assert r.json()["assistant_message"]["content"] == REFUSAL_TEXT


@pytest.mark.parametrize("reply", [stop_reply("max_tokens"), text_reply("   ")], ids=["cut_off", "empty"])
def test_cut_off_or_empty_reply_is_an_error_and_saves_nothing(driver, claude, reply):
    claude.queue(reply)
    r = send(driver, "Hi")
    assert r.status_code == 502
    assert counts(driver) == (0, 0)


# ---------- API errors ----------

@pytest.mark.parametrize(
    "error, expected_status",
    [
        (api_error(anthropic.AuthenticationError, 401), 503),
        (api_error(anthropic.RateLimitError, 429), 429),
        (api_error(anthropic.InternalServerError, 500), 502),
        (connection_error(), 503),
        (TypeError("Could not resolve authentication method"), 503),
    ],
    ids=["bad_key", "rate_limited", "server_error", "no_connection", "no_key"],
)
def test_claude_errors_map_to_friendly_status_codes(driver, claude, error, expected_status):
    claude.queue(error)
    r = send(driver, "Hi")
    assert r.status_code == expected_status
    assert "AI assistant" in r.json()["detail"]
    assert counts(driver) == (0, 0)  # nothing saved, so the driver can just retry


def test_failed_send_can_be_retried(driver, claude):
    claude.queue(api_error(anthropic.RateLimitError, 429), text_reply("Here to help."))
    assert send(driver, "Hi").status_code == 429
    r = send(driver, "Hi")
    assert r.status_code == 200
    assert claude.calls[1]["messages"] == [{"role": "user", "content": "Hi"}]  # no leftovers from the failed try


# ---------- daily limit ----------

def test_daily_limit_blocks_before_calling_claude(driver, claude, monkeypatch):
    monkeypatch.setattr(chat_router, "CHAT_DAILY_LIMIT", 2)
    claude.queue(text_reply("one"), text_reply("two"))

    cid = send(driver, "1").json()["conversation_id"]
    assert send(driver, "2", cid).status_code == 200
    r = send(driver, "3", cid)
    assert r.status_code == 429
    assert "limit of 2" in r.json()["detail"]
    assert len(claude.calls) == 2


def test_daily_limit_is_per_driver(make_driver, claude, monkeypatch):
    monkeypatch.setattr(chat_router, "CHAT_DAILY_LIMIT", 1)
    asha, ravi = make_driver("Asha"), make_driver("Ravi")
    claude.queue(text_reply("a"), text_reply("b"))

    assert send(asha, "Hi").status_code == 200
    assert send(asha, "Again").status_code == 429
    assert send(ravi, "Hi").status_code == 200
