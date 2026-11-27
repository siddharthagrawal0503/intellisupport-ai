from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_driver
from ..models import ChatMessage, Conversation, Driver, utcnow
from ..schemas import ChatMessageOut, ChatRequest, ChatResponse, ConversationDetail, ConversationSummary
from ..services.ai_support import AIServiceError, generate_reply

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


@router.post("", response_model=ChatResponse)
def send_message(
    payload: ChatRequest,
    driver: Driver = Depends(get_current_driver),
    db: Session = Depends(get_db),
):
    conversation = None
    history = []
    if payload.conversation_id is not None:
        conversation = get_owned_conversation(db, driver, payload.conversation_id)
        history = [{"role": m.role, "content": m.content} for m in conversation.messages[-MAX_HISTORY:]]
        while history and history[0]["role"] != "user":  # Claude needs the first message to be from the user
            history.pop(0)

    history.append({"role": "user", "content": payload.message})

    try:
        reply = generate_reply(driver.full_name, history)
    except AIServiceError as exc:
        raise HTTPException(exc.status_code, exc.message)

    # Only save once Claude has answered, so a failed attempt can simply be retried.
    if conversation is None:
        conversation = Conversation(driver_id=driver.id, title=make_title(payload.message))
        db.add(conversation)
    user_msg = ChatMessage(role="user", content=payload.message)
    assistant_msg = ChatMessage(role="assistant", content=reply)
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