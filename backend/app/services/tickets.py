from ..models import Ticket, TicketEvent
from ..schemas import TicketCreate


def build_ticket(driver_id: int, data: TicketCreate) -> Ticket:
    """Make a new ticket (not saved yet; the caller adds and commits it)."""
    ticket = Ticket(
        driver_id=driver_id,
        subject=data.subject.strip(),
        category=data.category,
        description=data.description.strip(),
        summary=data.summary.strip(),
        key_details=data.key_details,
    )
    ticket.events.append(TicketEvent(event_type="created", message="Ticket raised by the AI assistant from chat"))
    return ticket
