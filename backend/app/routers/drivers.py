import random

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_driver
from ..models import Conversation, Driver, Ticket, TicketEvent
from ..schemas import ActivityItem, DashboardResponse, DemoMetrics, DriverOut, TicketOut

router = APIRouter(prefix="/api/drivers", tags=["drivers"])


def demo_metrics(driver: Driver) -> DemoMetrics:
    rng = random.Random(driver.id)  # same driver -> same numbers every time
    deliveries = rng.randint(180, 1400)
    return DemoMetrics(
        deliveries_completed=deliveries,
        total_earnings=round(deliveries * rng.uniform(35, 55), 2),  # rupees per delivery
        note="Sample data. Deliveries and earnings are not connected to a delivery system yet.",
    )


@router.get("/me/dashboard", response_model=DashboardResponse)
def dashboard(driver: Driver = Depends(get_current_driver), db: Session = Depends(get_db)):
    def count(query):
        return db.scalar(query) or 0

    open_tickets = count(
        select(func.count(Ticket.id)).where(Ticket.driver_id == driver.id, Ticket.status.in_(["open", "in_progress"]))
    )
    total_tickets = count(select(func.count(Ticket.id)).where(Ticket.driver_id == driver.id))
    total_conversations = count(select(func.count(Conversation.id)).where(Conversation.driver_id == driver.id))

    recent_tickets = list(
        db.scalars(select(Ticket).where(Ticket.driver_id == driver.id).order_by(Ticket.created_at.desc()).limit(5))
    )

    activity = [ActivityItem(type="account", title="Account created", description="Welcome to IntelliSupport AI.", created_at=driver.created_at)]

    events = db.execute(
        select(TicketEvent, Ticket).join(Ticket).where(Ticket.driver_id == driver.id)
        .order_by(TicketEvent.created_at.desc()).limit(10)
    ).all()
    for event, ticket in events:
        activity.append(ActivityItem(
            type="ticket_created" if event.event_type == "created" else "ticket_updated",
            title=f"{ticket.ticket_code} · {ticket.subject}",
            description=event.message,
            created_at=event.created_at,
        ))

    conversations = db.scalars(
        select(Conversation).where(Conversation.driver_id == driver.id).order_by(Conversation.updated_at.desc()).limit(10)
    )
    for conv in conversations:
        activity.append(ActivityItem(type="conversation", title=conv.title, description="Conversation with the AI assistant", created_at=conv.updated_at))

    activity.sort(key=lambda item: item.created_at, reverse=True)

    return DashboardResponse(
        driver=DriverOut.model_validate(driver),
        open_tickets=open_tickets,
        total_tickets=total_tickets,
        total_conversations=total_conversations,
        demo_metrics=demo_metrics(driver),
        recent_tickets=[TicketOut.model_validate(t) for t in recent_tickets],
        recent_activity=activity[:8],
    )