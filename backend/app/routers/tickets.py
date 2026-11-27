from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_driver
from ..models import Driver, Ticket, TicketEvent, utcnow
from ..schemas import TicketCreate, TicketOut, TicketStatusUpdate

router = APIRouter(prefix="/api/tickets", tags=["tickets"])

STATUS_LABELS = {"open": "Open", "in_progress": "In progress", "resolved": "Resolved", "closed": "Closed"}


@router.post("", response_model=TicketOut, status_code=status.HTTP_201_CREATED)
def create_ticket(
    payload: TicketCreate,
    driver: Driver = Depends(get_current_driver),
    db: Session = Depends(get_db),
):
    ticket = Ticket(
        driver_id=driver.id,
        subject=payload.subject.strip(),
        category=payload.category,
        description=payload.description.strip(),
    )
    ticket.events.append(TicketEvent(event_type="created", message="Ticket created by driver"))
    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return ticket


@router.get("", response_model=list[TicketOut])
def list_tickets(driver: Driver = Depends(get_current_driver), db: Session = Depends(get_db)):
    query = (
        select(Ticket)
        .where(Ticket.driver_id == driver.id)
        .order_by(Ticket.created_at.desc())
    )
    return list(db.scalars(query))


@router.get("/{ticket_id}", response_model=TicketOut)
def get_ticket(ticket_id: int, driver: Driver = Depends(get_current_driver), db: Session = Depends(get_db)):
    return get_owned_ticket(db, driver, ticket_id)


@router.patch("/{ticket_id}", response_model=TicketOut)
def update_ticket_status(
    ticket_id: int,
    payload: TicketStatusUpdate,
    driver: Driver = Depends(get_current_driver),
    db: Session = Depends(get_db),
):
    ticket = get_owned_ticket(db, driver, ticket_id)
    if payload.status not in ("open", "closed"):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Drivers can only close or reopen tickets.")
    if ticket.status != payload.status:
        old = ticket.status
        ticket.status = payload.status
        ticket.updated_at = utcnow()
        ticket.events.append(
            TicketEvent(
                event_type="status_changed",
                message=f"Status changed from {STATUS_LABELS[old]} to {STATUS_LABELS[payload.status]}",
            )
        )
        db.commit()
        db.refresh(ticket)
    return ticket


def get_owned_ticket(db: Session, driver: Driver, ticket_id: int) -> Ticket:
    ticket = db.get(Ticket, ticket_id)
    if ticket is None or ticket.driver_id != driver.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ticket not found.")
    return ticket