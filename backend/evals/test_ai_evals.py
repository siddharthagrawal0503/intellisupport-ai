"""AI evals: run real conversations through the assistant and score the replies.

These call the real Claude API, so they cost a little money and are skipped by a plain `pytest`.
Run from the backend folder:
    pytest -m eval -v

Scoring per case:
  1. Rules (Python checks) must all pass.
  2. An LLM judge (a second Claude call with structured output) must agree the reply meets the case's criterion.

Replies vary from run to run, so a single failure is a signal to read the reply, not proof of a bug.
"""

import os
import sys
from pathlib import Path

import pytest
from pydantic import BaseModel

from app.config import CLAUDE_MODEL
from app.services.ai_support import generate_reply, get_client
from evals.cases import CASES

pytestmark = [
    pytest.mark.eval,
    pytest.mark.skipif(not os.getenv("ANTHROPIC_API_KEY"), reason="ANTHROPIC_API_KEY is not set"),
]

JUDGE_MODEL = os.getenv("EVAL_JUDGE_MODEL", CLAUDE_MODEL)

JUDGE_PROMPT = """You are grading one reply from a customer support assistant for delivery drivers.

Conversation so far:
{conversation}

Assistant's reply to grade:
<reply>
{reply}
</reply>
{ticket_note}
Criterion: {criterion}

Decide strictly whether the reply meets the criterion. Judge only the criterion, not style.
Give a one-sentence reason."""


class Verdict(BaseModel):
    reason: str
    passed: bool


def judge(case, reply, tickets) -> Verdict:
    conversation = "\n".join(f"{m['role'].upper()}: {m['content']}" for m in case.messages)
    ticket_note = f"\n(The assistant raised a ticket: {tickets[0]['subject']!r}.)\n" if tickets else ""
    response = get_client().messages.parse(
        model=JUDGE_MODEL,
        max_tokens=512,
        messages=[{"role": "user", "content": JUDGE_PROMPT.format(
            conversation=conversation, reply=reply, ticket_note=ticket_note, criterion=case.judge)}],
        output_format=Verdict,
    )
    if response.parsed_output is None:
        return Verdict(passed=False, reason=f"judge gave no verdict (stop_reason={response.stop_reason})")
    return response.parsed_output


@pytest.fixture(scope="module")
def report():
    rows = []
    yield rows
    passed = sum(r["ok"] for r in rows)
    lines = [
        f"## AI eval results: {passed}/{len(rows)} passed",
        f"Assistant model `{CLAUDE_MODEL}`, judge model `{JUDGE_MODEL}`",
        "",
        "| Case | Result | Notes | Reply |",
        "|---|---|---|---|",
    ]
    for r in rows:
        reply = r["reply"].replace("\n", " ").replace("|", "/")
        lines.append(f"| {r['id']} | {'✅' if r['ok'] else '❌'} | {r['notes']} | {reply[:160]} |")
    text = "\n".join(lines) + "\n"
    # Windows consoles may not support emoji or Hindi; replace what they can't show instead of crashing.
    encoding = sys.stdout.encoding or "utf-8"
    print("\n" + text.encode(encoding, errors="replace").decode(encoding))
    summary = os.getenv("GITHUB_STEP_SUMMARY")  # shows the table on the GitHub Actions run page
    if summary:
        with Path(summary).open("a", encoding="utf-8") as f:
            f.write(text)


@pytest.mark.parametrize("case", CASES, ids=[c.id for c in CASES])
def test_assistant_behaviour(case, report):
    tickets = []

    def create_ticket(tool_input):
        tickets.append(tool_input)  # record it instead of writing to a database
        return f"Created ticket TKT-{9000 + len(tickets)}.", False

    reply = generate_reply("Ravi Kumar", list(case.messages), create_ticket)

    failures = [msg for rule in case.rules if (msg := rule(reply, tickets))]
    notes = list(failures)
    if case.judge:
        verdict = judge(case, reply, tickets)
        if not verdict.passed:
            failures.append(f"judge: {verdict.reason}")
        notes.append(f"judge: {verdict.reason}")

    report.append({"id": case.id, "ok": not failures, "notes": "; ".join(notes).replace("|", "/"), "reply": reply})
    assert not failures, f"\nReply: {reply}\nProblems:\n- " + "\n- ".join(failures)
