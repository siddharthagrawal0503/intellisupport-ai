# IntelliSupport AI

An AI-powered support portal for delivery drivers. Drivers sign in, see their account dashboard, chat with an AI support assistant powered by Claude, which raises support tickets for them, and track those tickets.

## Features

- **Authentication**: registration and login with validation, JWT tokens, "remember me", protected routes
- **Dashboard**: ticket and conversation stats, quick support actions, recent tickets, account info and an activity timeline (delivery and earnings figures are clearly labelled demo data)
- **AI Support chat**: Intercom-style chat backed by the Claude API, with conversation history, typing indicator, suggested questions, timestamps and retry on failure
- **Support tickets**: raised by the AI assistant from chat (after the driver confirms), shown as a card in the chat; each ticket has an AI summary and key details (amount, date, order ID) so drivers see what it is about at a glance, plus an overview line ("You have 3 tickets: 1 open · 2 closed"); filter by status, view details and a full status history, close and reopen
- **Driver profile**: driver ID, contact details, account status and registration date
- **Responsive**: works on desktop, tablet and phone (collapsible sidebar on mobile)
- **Light and dark mode**: toggle in the top bar; follows the device setting until the driver picks one, and remembers the choice

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, React Router, Axios, Lucide React, CSS3 |
| Backend | Python, FastAPI, SQLAlchemy, SQLite, PyJWT |
| AI | Claude API (Anthropic Python SDK) |

## Project structure

```
intellisupport-ai/
├── backend/
│   ├── app/
│   │   ├── main.py            FastAPI app, CORS, error handlers
│   │   ├── config.py          Settings from .env
│   │   ├── database.py        SQLite connection
│   │   ├── models.py          Tables: drivers, tickets, ticket_events, conversations, chat_messages
│   │   ├── schemas.py         Request/response validation
│   │   ├── security.py        Password hashing and JWT
│   │   ├── deps.py            Current-driver dependency
│   │   ├── routers/           auth, tickets, chat, drivers (dashboard)
│   │   └── services/          Claude support assistant, ticket builder
│   ├── scripts/               One-off jobs (backfill AI summaries for old tickets)
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    └── src/
        ├── components/        Reusable UI (layout, chat, tickets, badges, cards)
        ├── pages/             Login, Register, Dashboard, Chat, Tickets, Profile
        ├── context/           Auth state
        ├── hooks/             useAuth
        ├── services/          Axios client and API calls
        └── utils/             Date (IST) and currency formatting
```

## Getting started

### Prerequisites
- Python 3.10+
- Node.js 20+
- A Claude API key from https://console.anthropic.com

### 1. Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```
Open `backend/.env` and set:
- `ANTHROPIC_API_KEY`: your Claude API key
- `JWT_SECRET`: generate one with `python -c "import secrets; print(secrets.token_urlsafe(48))"`

Start the API:
```powershell
uvicorn app.main:app --reload --port 8000
```
Interactive API docs: http://127.0.0.1:8000/docs

### 2. Frontend
In a second terminal:
```powershell
cd frontend
npm install
npm run dev
```
Open http://localhost:5173, create an account and sign in.

## API endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Create a driver account |
| POST | `/api/auth/login` | Sign in, returns a JWT |
| GET | `/api/auth/me` | Current driver |
| GET | `/api/drivers/me/dashboard` | Dashboard stats, recent tickets and activity |
| POST | `/api/chat` | Send a message to the AI assistant |
| GET | `/api/chat/history` | List conversations |
| GET | `/api/chat/history/{id}` | Messages in a conversation |
| GET | `/api/tickets` | List the driver's tickets |
| GET | `/api/tickets/{id}` | Ticket details and history |
| PATCH | `/api/tickets/{id}` | Close or reopen a ticket |

All endpoints except register and login need an `Authorization: Bearer <token>` header.

## Design decisions

- **Passwords** are hashed with PBKDF2-SHA256 and a random salt; they are never stored or returned.
- **Login errors** are the same for an unknown email and a wrong password, so accounts can't be discovered.
- **Drivers only see their own data**: every ticket and conversation query is scoped to the driver in the token, and other drivers' records return 404.
- **Timestamps** are stored in UTC and shown in IST in the browser.
- **The AI assistant** is instructed never to invent payouts, order details or policies, to stay within driver issues, to keep replies under 60 words, and to raise a ticket (through a `create_support_ticket` tool) when a person needs to check something. The backend validates the tool input and saves the ticket in the same commit as the chat messages, so a failed reply never leaves a stray ticket. Conversation history is stored so Claude keeps context across messages.
- **One Axios client** attaches the JWT and turns every error (401, 404, 422, 500, network) into a friendly message; an expired session logs the driver out automatically.
- **Theming**: every color is a CSS variable in `index.css`, with a second set under `:root[data-theme="dark"]`. Switching theme only changes the `data-theme` attribute on `<html>`, and a small script in `index.html` applies the saved theme before the page paints, so there is no white flash.
- **Token storage**: browser storage is used for this MVP ("remember me" uses localStorage, otherwise sessionStorage). A production build would move the token to an httpOnly cookie.

## Possible next steps

- Admin panel for support staff to move tickets to "In progress" and "Resolved"
- Streaming AI replies
- Real delivery and earnings data in place of the demo metrics
- Automated tests and deployment