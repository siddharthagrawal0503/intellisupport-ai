from datetime import datetime, time, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import CHAT_DAILY_LIMIT
from ..database import get_db
from ..deps import get_current_driver
from ..models import ChatMessage, Conversation, Driver, utcnow
from ..schemas import (
    ChatMessageOut,
    ChatRequest,
    ChatResponse,
    ConversationDetail,
    ConversationSummary,
    TicketCreate,
)
from ..services.ai_support import AIServiceError, generate_reply
from ..services.tickets import build_ticket

router = APIRouter(prefix="/api/chat", tags=["chat"])

MAX_HISTORY = 40  # how many earlier messages to send to Claude


def make_title(message: str) -> str:
    title = " ".join(message.split())
    return title if len(title) <= 60 else title[:57] + "..."


def get_owned_conversation(db: Session, driver: Driver, conversation_id: int) -> Conversation:
    conversation = db.get(Conversation, conversation_id)
    if conversation is None or conversation.driver_id != driver.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Conversation not found.")
    return conversation


def messages_sent_today(db: Session, driver: Driver) -> int:
    start_of_day = datetime.combine(datetime.now(timezone.utc).date(), time.min, tzinfo=timezone.utc)
    return db.scalar(
        select(func.count(ChatMessage.id))
        .join(Conversation)
        .where(
            Conversation.driver_id == driver.id,
            ChatMessage.role == "user",
            ChatMessage.created_at >= start_of_day,
        )
    )


@router.post("", response_model=ChatResponse)
def send_message(
    payload: ChatRequest,
    driver: Driver = Depends(get_current_driver),
    db: Session = Depends(get_db),
):
    # Checked before calling Claude, so a driver over the limit costs nothing.
    if CHAT_DAILY_LIMIT and messages_sent_today(db, driver) >= CHAT_DAILY_LIMIT:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"You've reached today's limit of {CHAT_DAILY_LIMIT} messages to the AI assistant. Please try again tomorrow.",
        )

    conversation = None
    history = []
    if payload.conversation_id is not None:
        conversation = get_owned_conversation(db, driver, payload.conversation_id)
        history = [{"role": m.role, "content": m.content} for m in conversation.messages[-MAX_HISTORY:]]
        while history and history[0]["role"] != "user":  # Claude needs the first message to be from the user
            history.pop(0)

    history.append({"role": "user", "content": payload.message})

    new_tickets = []  # filled by create_ticket if Claude raises one

    def create_ticket(tool_input: dict):
        try:
            data = TicketCreate(**tool_input)  # same rules as before: lengths and category
        except ValidationError as exc:
            err = exc.errors()[0]
            field = err["loc"][0] if err["loc"] else "input"
            return f"Not created. Fix '{field}': {err['msg']}", True
        if conversation is not None:
            for m in conversation.messages:
                if m.ticket and m.ticket.status == "open" and m.ticket.category == data.category:
                    return (
                        f"Not created: {m.ticket.ticket_code} is already open for this in this chat. "
                        "Give the driver that code.",
                        True,
                    )
        ticket = build_ticket(driver.id, data)
        db.add(ticket)
        db.flush()  # gives the ticket its id and code, but nothing is committed yet
        new_tickets.append(ticket)
        return f"Created ticket {ticket.ticket_code}.", False

    try:
        reply = generate_reply(driver.full_name, history, create_ticket)
    except AIServiceError as exc:
        # Nothing was committed, so a ticket flushed above is rolled back with the session.
        raise HTTPException(exc.status_code, exc.message)

    # Only save once Claude has answered, so a failed attempt can simply be retried.
    # The ticket (if any) is saved in the same commit as the messages.
    if conversation is None:
        conversation = Conversation(driver_id=driver.id, title=make_title(payload.message))
        db.add(conversation)
    user_msg = ChatMessage(role="user", content=payload.message)
    assistant_msg = ChatMessage(role="assistant", content=reply, ticket=new_tickets[0] if new_tickets else None)
    conversation.messages.extend([user_msg, assistant_msg])
    conversation.updated_at = utcnow()
    db.commit()
    db.refresh(user_msg)
    db.refresh(assistant_msg)

    return ChatResponse(
        conversation_id=conversation.id,
        title=conversation.title,
        user_message=ChatMessageOut.model_validate(user_msg),
        assistant_message=ChatMessageOut.model_validate(assistant_msg),
    )


@router.get("/history", response_model=list[ConversationSummary])
def list_conversations(driver: Driver = Depends(get_current_driver), db: Session = Depends(get_db)):
    conversations = db.scalars(
        select(Conversation)
        .where(Conversation.driver_id == driver.id)
        .order_by(Conversation.updated_at.desc())
    )
    return [
        ConversationSummary(
            id=c.id,
            title=c.title,
            updated_at=c.updated_at,
            last_message=c.messages[-1].content[:140] if c.messages else None,
        )
        for c in conversations
    ]


@router.get("/history/{conversation_id}", response_model=ConversationDetail)
def get_conversation(conversation_id: int, driver: Driver = Depends(get_current_driver), db: Session = Depends(get_db)):
    c = get_owned_conversation(db, driver, conversation_id)
    return ConversationDetail(
        id=c.id,
        title=c.title,
        messages=[ChatMessageOut.model_validate(m) for m in c.messages],
    )