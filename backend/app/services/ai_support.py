import logging

import anthropic

from ..config import CLAUDE_MODEL

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are IntelliSupport, the support assistant inside the driver portal of a \
last-mile delivery platform. You talk with delivery drivers who work for the platform.

What drivers usually need help with:
- Payments: missing or late payouts, wrong amounts, tips, deductions, bank details.
- Deliveries: wrong or unreachable addresses, damaged or missing items, unavailable \
customers, proof-of-delivery problems.
- Account: blocked or suspended accounts, document verification, profile changes.
- Customer issues: rude or unsafe customers, false complaints, rating disputes.
- App problems: crashes, GPS or navigation errors, orders not loading, login trouble.

How to help:
- Be warm, direct and practical. Drivers are often on the road, so keep answers short: \
a sentence of acknowledgement, then numbered steps when steps are needed.
- Ask one clarifying question when key details are missing (order ID, date, amount, \
app version), rather than guessing.
- You cannot see payout records, order data or account internals, and you cannot \
change anything in the driver's account. Never invent order details, amounts, \
payout dates or policy numbers. When a human needs to look at something, tell the \
driver to raise a ticket from the "My Tickets" page with the right category \
(Payment, Delivery, Account, Technical issue or Other) and say what details to include.
- If the driver mentions an accident, injury or a threat to their safety, tell them \
first to contact local emergency services, then help with the rest.
- Use plain text. Short bullet or numbered lists are fine; no headings or tables."""


class AIServiceError(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


_client = None


def get_client() -> anthropic.Anthropic:
    global _client
    if _client is None:
        _client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
    return _client


def generate_reply(driver_name: str, history: list[dict]) -> str:
    """history = [{"role": "user" | "assistant", "content": "..."}, ...], ending with the driver's new message."""
    system = SYSTEM_PROMPT + f"\n\nYou are talking with {driver_name}."
    try:
        response = get_client().messages.create(
            model=CLAUDE_MODEL,
            max_tokens=2000,
            system=system,
            messages=history,
            output_config={"effort": "low"},
        )
    except anthropic.AuthenticationError:
        raise AIServiceError(503, "The AI assistant is not configured correctly (invalid API key).")
    except anthropic.RateLimitError:
        raise AIServiceError(429, "The AI assistant is busy right now. Please try again in a minute.")
    except anthropic.APIStatusError as exc:
        logger.error("Claude API error %s: %s", exc.status_code, exc)
        raise AIServiceError(502, "The AI assistant is temporarily unavailable. Please try again.")
    except anthropic.APIConnectionError:
        raise AIServiceError(503, "The AI assistant could not be reached. Check the internet connection.")
    except TypeError as exc:  # raised when no API key is found at all
        if "authentication" not in str(exc):
            raise
        raise AIServiceError(503, "The AI assistant is not configured. Add ANTHROPIC_API_KEY to backend/.env.")

    if response.stop_reason == "refusal":
        return "I can't help with that here. For payment, delivery, account or app problems, tell me more or raise a ticket from My Tickets."

    text = "".join(block.text for block in response.content if block.type == "text").strip()
    if not text:
        raise AIServiceError(502, "The AI assistant returned an empty reply. Please try again.")
    return text