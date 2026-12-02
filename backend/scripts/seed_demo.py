"""Create the public demo account (and two sample tickets) if it doesn't exist yet.

Render's free plan has no persistent disk, so the SQLite file is wiped on every restart.
The start command runs this first, so the demo account is always there.

Reads DEMO_EMAIL and DEMO_PASSWORD from the environment; does nothing if either is missing.
Run from the backend folder:
    python -m scripts.seed_demo
"""

import os

from sqlalchemy import select

from app import models  # noqa: F401  - registers the tables
from app.database import Base, SessionLocal, engine
from app.models import Driver, Ticket, TicketEvent
from app.schemas import RegisterRequest
from app.security import hash_password

SAMPLE_TICKETS = [
    {
        "subject": "Payout for 28 Nov not received",
        "category": "payment",
        "description": "Payout of ₹1,450 for 34 deliveries on 28 Nov has not reached the bank account. "
                       "Payout ID PAY-88213. Bank details unchanged since last week.",
        "summary": "Your payout of ₹1,450 for 28 Nov has not reached your bank account.",
        "key_details": ["Payout ID: PAY-88213", "Amount: ₹1,450", "Date: 28 Nov", "Deliveries: 34"],
        "status": "open",
    },
    {
        "subject": "App crashes on the orders screen",
        "category": "technical",
        "description": "The driver app crashes when opening the orders screen after the latest update. "
                       "Android, app version 4.12. Restarting the phone did not help.",
        "summary": "The app crashes when you open the orders screen on version 4.12.",
        "key_details": ["App version: 4.12", "Device: Android", "Screen: Orders"],
        "status": "closed",
    },
]


def main() -> None:
    email, password = os.getenv("DEMO_EMAIL"), os.getenv("DEMO_PASSWORD")
    if not email or not password:
        print("seed_demo: DEMO_EMAIL or DEMO_PASSWORD not set, skipping")
        return

    # Same rules as the register form, so a weak demo password fails loudly here.
    details = RegisterRequest(full_name="Ravi Kumar", email=email, phone="+91 98765 43210", password=password)

    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        if db.scalar(select(Driver).where(Driver.email == details.email.lower())):
            print("seed_demo: demo account already exists")
            return

        driver = Driver(
            full_name=details.full_name,
            email=details.email.lower(),
            phone=details.phone,
            password_hash=hash_password(details.password),
        )
        db.add(driver)
        db.flush()

        for data in SAMPLE_TICKETS:
            ticket = Ticket(driver_id=driver.id, **data)
            ticket.events.append(TicketEvent(event_type="created", message="Ticket raised by the AI assistant from chat"))
            if data["status"] == "closed":
                ticket.events.append(TicketEvent(event_type="status_changed", message="Status changed from Open to Closed"))
            db.add(ticket)

        db.commit()
        print(f"seed_demo: created demo account {driver.driver_code} with {len(SAMPLE_TICKETS)} tickets")


if __name__ == "__main__":
    main()
