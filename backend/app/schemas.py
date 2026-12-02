import re
from typing import Literal
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field(min_length=7, max_length=32)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("full_name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        value = " ".join(value.split())  # removes extra spaces
        if len(value) < 2:
            raise ValueError("Full name must be at least 2 characters")
        return value

    @field_validator("phone")
    @classmethod
    def check_phone(cls, value: str) -> str:
        digits = re.sub(r"\D", "", value)  # keep only the digits
        if not 7 <= len(digits) <= 15:
            raise ValueError("Enter a valid mobile number")
        return value.strip()

    @field_validator("password")
    @classmethod
    def check_password(cls, value: str) -> str:
        if not re.search(r"[A-Za-z]", value) or not re.search(r"\d", value):
            raise ValueError("Password must contain at least one letter and one number")
        return value


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)
    remember_me: bool = False


class DriverOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    driver_code: str
    full_name: str
    email: str
    phone: str
    status: str
    created_at: datetime


class LoginResponse(BaseModel):
    # The token itself is only sent as an httpOnly cookie, never in the body.
    expires_in: int
    driver: DriverOut

TicketCategory = Literal["payment", "delivery", "account", "technical", "other"]
TicketStatus = Literal["open", "in_progress", "resolved", "closed"]


class TicketCreate(BaseModel):
    subject: str = Field(min_length=4, max_length=160)
    category: TicketCategory
    description: str = Field(min_length=10, max_length=4000)
    summary: str = Field(min_length=5, max_length=200)
    key_details: list[str] = Field(default_factory=list, max_length=6)

    @field_validator("key_details")
    @classmethod
    def clean_details(cls, value: list[str]) -> list[str]:
        # Drop blanks and keep each fact short enough for a chip.
        return [item.strip()[:80] for item in value if item.strip()]


class TicketStatusUpdate(BaseModel):
    status: TicketStatus


class TicketEventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_type: str
    message: str
    created_at: datetime


class TicketOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    ticket_code: str
    subject: str
    category: str
    description: str
    summary: str | None = None
    key_details: list[str] | None = None
    status: str
    created_at: datetime
    updated_at: datetime
    events: list[TicketEventOut]

class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    conversation_id: int | None = None

    @field_validator("message")
    @classmethod
    def not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Message cannot be empty")
        return value


class ChatTicketOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    ticket_code: str
    subject: str


class ChatMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    role: str
    content: str
    created_at: datetime
    ticket: ChatTicketOut | None = None


class ChatResponse(BaseModel):
    conversation_id: int
    title: str
    user_message: ChatMessageOut
    assistant_message: ChatMessageOut


class ConversationSummary(BaseModel):
    id: int
    title: str
    updated_at: datetime
    last_message: str | None


class ConversationDetail(BaseModel):
    id: int
    title: str
    messages: list[ChatMessageOut]

class DemoMetrics(BaseModel):
    is_demo: bool = True
    deliveries_completed: int
    total_earnings: float
    currency: str = "INR"
    note: str


class ActivityItem(BaseModel):
    type: Literal["ticket_created", "ticket_updated", "conversation", "account"]
    title: str
    description: str
    created_at: datetime


class DashboardResponse(BaseModel):
    driver: DriverOut
    open_tickets: int
    total_tickets: int
    total_conversations: int
    demo_metrics: DemoMetrics
    recent_tickets: list[TicketOut]
    recent_activity: list[ActivityItem]