"""One-time job: write an AI summary and key details for tickets that don't have them.

New tickets get these from the create_support_ticket tool. Tickets raised before
that feature have summary = NULL, so this script fills them in.

Run from the backend folder (venv active):
    python -m scripts.backfill_ticket_summaries --dry-run   # show, don't save
    python -m scripts.backfill_ticket_summaries             # save

Safe to run again: it only touches tickets that still have no summary.
"""

import argparse

import anthropic
from pydantic import BaseModel, ValidationError
from sqlalchemy import select

from app.config import CLAUDE_MODEL
from app.database import SessionLocal
from app.models import Ticket
from app.schemas import TicketCreate
from app.services.ai_support import get_client

PROMPT = """You summarise support tickets for delivery drivers on a last-mile delivery platform.

Ticket category: {category}
Subject: {subject}
Description:
{description}

Write:
- summary: one plain sentence of at most 20 words, speaking to the driver ("Your payout of ₹1,200 \
for 20 Nov has not reached your bank."). Never write "The driver" or "A driver" and never use their name.
- key_details: up to 5 short concrete facts as "Label: value", e.g. "Amount: ₹1,200", "Date: 20 Nov", \
"Order ID: 88231", "Screen: Mark as delivered". Do not repeat the category, the subject or the driver's \
name, and do not list facts that are missing. If the ticket has no concrete facts, return an empty list.

Use only facts written in the ticket; never guess. Write amounts in Indian rupees (₹)."""


class TicketSummary(BaseModel):
    summary: str
    key_details: list[str]


def summarise(ticket: Ticket) -> TicketSummary:
    response = get_client().messages.parse(
        model=CLAUDE_MODEL,
        max_tokens=1024,
        messages=[{
            "role": "user",
            "content": PROMPT.format(category=ticket.category, subject=ticket.subject, description=ticket.description),
        }],
        output_format=TicketSummary,  # structured output: the reply always matches this model
        output_config={"effort": "low"},
    )
    if response.stop_reason != "end_turn" or response.parsed_output is None:
        raise RuntimeError(f"no usable summary (stop_reason={response.stop_reason})")
    return response.parsed_output


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--dry-run", action="store_true", help="print the summaries without saving them")
    args = parser.parse_args()

    db = SessionLocal()
    try:
        tickets = list(db.scalars(select(Ticket).where(Ticket.summary.is_(None)).order_by(Ticket.id)))
        print(f"{len(tickets)} ticket(s) without a summary")
        done = failed = 0

        for ticket in tickets:
            try:
                result = summarise(ticket)
                # Same length and count rules as tickets raised from chat.
                checked = TicketCreate(
                    subject=ticket.subject,
                    category=ticket.category,
                    description=ticket.description,
                    summary=result.summary,
                    key_details=result.key_details[:5],
                )
            except (anthropic.APIError, RuntimeError, ValidationError) as exc:
                failed += 1
                print(f"  {ticket.ticket_code}: skipped ({exc})")
                continue

            print(f"  {ticket.ticket_code}: {checked.summary}")
            print(f"      {' | '.join(checked.key_details)}")
            if not args.dry_run:
                ticket.summary = checked.summary
                ticket.key_details = checked.key_details
                db.commit()  # save each one, so a later failure keeps earlier work
            done += 1

        action = "previewed" if args.dry_run else "saved"
        print(f"Done: {done} {action}, {failed} skipped")
    finally:
        db.close()


if __name__ == "__main__":
    main()
