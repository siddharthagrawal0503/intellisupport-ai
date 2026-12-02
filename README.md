# IntelliSupport AI

An AI-powered support portal for delivery drivers. Drivers sign in, see their account dashboard, chat with an AI support assistant powered by Claude, which raises support tickets for them, and track those tickets.

![AI support chat: the assistant collects the details, asks before raising a ticket, then links the ticket it created](docs/screenshots/chat.png)

## Screenshots

| Dashboard | Ticket with AI summary |
|---|---|
| ![Dashboard with stats, quick support actions, recent tickets and activity](docs/screenshots/dashboard.png) | ![Ticket drawer with the AI summary, key details as chips, description and history](docs/screenshots/ticket-drawer.png) |

| Dark mode | Phone (dark) | Sign in |
|---|---|---|
| ![Dashboard in dark mode](docs/screenshots/dashboard-dark.png) | ![Chat on a phone in dark mode](docs/screenshots/chat-mobile-dark.png) | ![Sign-in page](docs/screenshots/login.png) |

## Features

- **Authentication**: registration and login with validation, an httpOnly session cookie, "remember me", protected routes
- **Dashboard**: ticket and conversation stats, quick support actions, recent tickets, account info and an activity timeline (delivery and earnings figures are clearly labelled demo data)
- **AI Support chat**: Intercom-style chat backed by the Claude API, with conversation history, typing indicator, suggested questions, timestamps and retry on failure
- **Support tickets**: raised by the AI assistant from chat (after the driver confirms), shown as a card in the chat; each ticket has an AI summary and key details (amount, date, order ID) so drivers see what it is about at a glance, plus an overview line ("You have 3 tickets: 1 open · 2 closed"); filter by status, view details and a full status history, close and reopen
- **Driver profile**: driver ID, contact details, account status and registration date
- **Responsive**: works on desktop, tablet and phone (collapsible sidebar on mobile)
- **Light and dark mode**: toggle in the top bar; follows the device setting until the driver picks one, and remembers the choice

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI["React SPA<br/>pages → services → one Axios client"]
    end

    subgraph Backend["FastAPI backend"]
        R["Routers<br/>auth · chat · tickets · drivers"]
        AI["AI support service<br/>system prompt · tool loop · error mapping"]
        TB["Ticket builder<br/>validates tool input"]
        DB[("SQLite<br/>SQLAlchemy 2")]
    end

    Claude["Claude API<br/>(Anthropic SDK)"]

    UI -- "JSON over /api<br/>httpOnly session cookie" --> R
    R --> AI
    AI -- "messages + create_support_ticket tool" --> Claude
    Claude -- "reply or tool_use" --> AI
    AI -- "tool call" --> TB
    TB --> DB
    R --> DB
```

**One chat message, step by step**

1. The driver sends a message. `POST /api/chat` loads up to 40 earlier messages of that conversation.
2. The AI service sends them to Claude with the system prompt and the `create_support_ticket` tool.
3. If Claude replies with text, that is the answer. If it calls the tool, the backend validates the input with Pydantic, creates the ticket (flushed, not yet committed), returns the ticket code to Claude as the tool result, and Claude writes the final reply.
4. The driver's message, the reply and the ticket are committed **together**. If anything fails, nothing is saved and the driver can simply retry.

## AI design decisions

- **The AI acts through one narrow, strict tool.** `create_support_ticket` uses Claude's strict tool mode, so the input always matches the JSON schema (category enum, subject, description, summary, key details). The backend still validates it again with Pydantic before writing anything: the model is never trusted blindly.
- **Human in the loop before acting.** The system prompt makes the assistant collect the key details, summarise the issue and ask *"Shall I raise a ticket for this?"*. It only calls the tool after the driver says yes.
- **Guard rails in code, not only in the prompt.** The tool loop stops after 3 rounds, only one ticket can be raised per reply, and an open ticket of the same category in the same chat is not duplicated.
- **Atomic writes.** The ticket is saved in the same database commit as the chat messages and is linked to the assistant message that raised it, so a failed reply never leaves a stray ticket and the chat can show a ticket card.
- **Every stop reason is handled.** `refusal` returns a safe fixed reply, `max_tokens` (a cut-off answer) is treated as an error instead of being shown half-finished, and an empty reply is rejected.
- **Friendly, honest errors.** Anthropic SDK errors map to clear HTTP codes and messages: 503 for a missing or invalid API key, 429 when busy, 502 for upstream errors. The UI shows the message and a retry button.
- **Grounded, scoped behaviour.** The assistant may not invent payouts, order details or policies (it has no access to them), stays on driver issues, sends customer-style complaints to the customer app, puts safety first, warns drivers who paste an OTP or bank number, and replies in the driver's language (English, Hindi or Hinglish).
- **Written for a phone on the road.** Replies are under 60 words, at most 3 numbered steps and one question.
- **Cost-aware.** It uses a small, fast model (Claude Haiku, set in `.env`) with low effort. The ticket's AI summary and key details come back in the same tool call, so they cost no extra API request.
- **Structured output for batch jobs.** `backend/scripts/backfill_ticket_summaries.py` fills summaries for older tickets using `messages.parse` with a Pydantic model, has a `--dry-run` flag and is safe to re-run.
- **No fake AI in the frontend.** Every assistant message comes from the API; nothing is simulated.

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
│   │   ├── deps.py            Current-driver dependency (reads the session cookie)
│   │   ├── routers/           auth, tickets, chat, drivers (dashboard)
│   │   └── services/          Claude support assistant, ticket builder
│   ├── scripts/               One-off jobs (backfill AI summaries for old tickets)
│   ├── requirements.txt
│   └── .env.example
├── docs/screenshots/          Images used in this README
└── frontend/
    └── src/
        ├── components/        Reusable UI (layout, chat, tickets, badges, cards)
        ├── pages/             Login, Register, Dashboard, Chat, Tickets, Profile
        ├── context/           Auth state
        ├── hooks/             useAuth, useTheme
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
Interactive API docs: http://127.0.0.1:8000/docs (sign in with `/api/auth/login` there and the cookie is used for the other endpoints)

### 2. Frontend
In a second terminal:
```powershell
cd frontend
npm install
npm run dev
```
Open http://localhost:5173, create an account and sign in. The Vite dev server forwards `/api` requests to the backend.

## API endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Create a driver account |
| POST | `/api/auth/login` | Sign in; sets the httpOnly session cookie |
| POST | `/api/auth/logout` | Clear the session cookie |
| GET | `/api/auth/me` | Current driver |
| GET | `/api/drivers/me/dashboard` | Dashboard stats, recent tickets and activity |
| POST | `/api/chat` | Send a message to the AI assistant |
| GET | `/api/chat/history` | List conversations |
| GET | `/api/chat/history/{id}` | Messages in a conversation |
| GET | `/api/tickets` | List the driver's tickets |
| GET | `/api/tickets/{id}` | Ticket details and history |
| PATCH | `/api/tickets/{id}` | Close or reopen a ticket |

All endpoints except register, login and logout need the session cookie that login sets.

## Design decisions

- **Session in an httpOnly cookie.** The JWT is never in the response body or in browser storage, so JavaScript (including an injected script from an XSS bug) can't read it. The cookie is `SameSite=Lax`, so other sites can't make the browser send it with a POST (CSRF), and `Secure` is switched on in production with `COOKIE_SECURE=true`. Without "remember me" it is a session cookie that disappears when the browser closes; with it, it lasts 7 days. Logout is a server endpoint, because JavaScript can't delete an httpOnly cookie. In development, Vite proxies `/api`, so the frontend and API share one origin and the cookie is first-party.
- **Passwords** are hashed with PBKDF2-SHA256 and a random salt; they are never stored or returned.
- **Login errors** are the same for an unknown email and a wrong password, so accounts can't be discovered.
- **Drivers only see their own data**: every ticket and conversation query is scoped to the signed-in driver, and other drivers' records return 404.
- **Timestamps** are stored in UTC and shown in IST in the browser.
- **One Axios client** sends the cookie and turns every error (401, 404, 422, 500, network) into a friendly message; an expired session logs the driver out automatically.
- **Theming**: every color is a CSS variable in `index.css`, with a second set under `:root[data-theme="dark"]`. Switching theme only changes the `data-theme` attribute on `<html>`, and a small script in `index.html` applies the saved theme before the page paints, so there is no white flash.

## Possible next steps

- AI evals: a fixed set of conversations (customer complaint, ticket without consent, prompt injection, Hindi, shared OTP) scored automatically
- Automated tests (pytest, Vitest) and CI with GitHub Actions
- Deployment with a live demo account
- Read-only tools for the assistant (payout status, recent deliveries) and a help-article search so it can answer, not only raise tickets
- Streaming AI replies
- Admin panel for support staff to move tickets to "In progress" and "Resolved", with AI-drafted replies
- Real delivery and earnings data in place of the demo metrics
