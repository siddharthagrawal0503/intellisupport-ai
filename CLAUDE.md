# IntelliSupport AI – project context

AI-powered support portal for delivery drivers. Drivers register and log in, see a dashboard, chat with an AI support assistant (Claude) that raises support tickets for them, track those tickets, and view their profile. Built as a portfolio / interview project that may grow into a startup product.

## How to work with the owner

- The owner is learning and **writes the code themselves**. Default to guiding: one small step at a time, with the code to paste, what it does, how to test it and the commit command. Verify when they say "check" (read files, git log/status, call the API, test in the browser).
- Only edit files when the owner explicitly asks you to. **Never run git add, commit, merge or push for them** unless they explicitly say so.
- Keep explanations short and include the "why" (useful for interviews).
- Before running commands, check the terminal is in this repo. An older, unrelated project with its own git repo exists at `Desktop\frontend`. Don't confuse the two.

## Git workflow

- One branch per piece of work: `feature/...`, `fix/...`, `chore/...`, `docs/...`. Branch from `main`, merge back into `main`, push, delete the branch.
- Conventional commits: `feat(scope): ...`, `fix(scope): ...`, `chore: ...`, `docs: ...`, present tense ("add", not "added").
- Never commit `.env`, `*.db`, `.venv/`, `node_modules/`, `dist/` (all in `.gitignore`). Check `git status` before every commit.

## Stack

| Layer | Tech |
|---|---|
| Frontend | React 19, Vite 8, JavaScript (no TypeScript), React Router 7, Axios, Lucide React, plain CSS with custom properties |
| Backend | Python 3.14, FastAPI, SQLAlchemy 2 (SQLite), Pydantic 2, PyJWT, python-dotenv |
| AI | Anthropic Python SDK. Model comes from `CLAUDE_MODEL` in `backend/.env` (currently `claude-haiku-5-5` to keep costs low). |

Platform: Windows, PowerShell, VS Code.

## Running locally

Backend (terminal 1):
```powershell
cd backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --port 8000
```
API docs: http://127.0.0.1:8000/docs

Frontend (terminal 2):
```powershell
cd frontend
npm run dev
```
App: http://localhost:5173

Checks (from `frontend`): `npm run lint` (must be clean) and `npm run build`.

Tests (from `backend`, venv active, once `pip install -r requirements-dev.txt`): `pytest` runs the 41 backend tests with a fake Claude client (free, ~6 s). `pytest -m eval -v` runs the AI evals against the real API (costs a little; skipped by plain `pytest`).

First-time setup is in `README.md` (venv, `pip install -r requirements.txt`, copy `.env.example` to `.env`, `npm install`).

## Backend layout (`backend/app/`)

- `main.py`: app, lifespan `create_all`, CORS for `localhost:5173` and `127.0.0.1:5173`, a 422 handler returning `{"detail": str, "errors": [{"field", "message"}]}`, and a 500 handler returning `{"detail": "Something went wrong on our side."}`
- `config.py`: loads `backend/.env` (`JWT_SECRET`, `ANTHROPIC_API_KEY`, `CLAUDE_MODEL`, `COOKIE_SECURE`, `COOKIE_SAMESITE`, `DATABASE_URL`, `CHAT_DAILY_LIMIT` (0 = no limit), `FRONTEND_ORIGINS` (extra CORS origins)). Token lasts 12 h, or 7 days with remember me. Cookie name `intellisupport_session`.
- `database.py`: engine (from `DATABASE_URL`), `SessionLocal`, `Base`, `get_db`
- `models.py`: `Driver`, `Ticket`, `TicketEvent`, `Conversation`, `ChatMessage`. `UTCDateTime` TypeDecorator stores UTC and returns tz-aware datetimes, so JSON ends in `Z`. Computed codes: `driver_code` = `DRV-000001`, `ticket_code` = `TKT-1001`. `Ticket.summary` (one line) and `Ticket.key_details` (JSON list of "Label: value" strings) are written by the AI when it raises the ticket; tickets created before this have them as null.
- `schemas.py`: Pydantic request/response models (`RegisterRequest` validates name, phone and password strength; `TicketCategory` and `TicketStatus` are Literals)
- `security.py`: PBKDF2-SHA256 password hashing, JWT create and decode
- `deps.py`: `get_current_driver` (reads the `intellisupport_session` cookie → driver, else 401). Bearer headers are not accepted.
- `routers/auth.py`: register (409 on duplicate email), login (same 401 for wrong email or password; 403 if blocked; sets the JWT as an httpOnly, SameSite=Lax cookie, a session cookie unless remember me, then Max-Age 7 days; the body is `{expires_in, driver}` with no token), logout (deletes the cookie, 204), me
- `routers/tickets.py`: list, get, PATCH status (no create: tickets are only raised by the AI in chat) (drivers may only set `open` or `closed`, otherwise 403). Every status change adds a `TicketEvent`. Another driver's ticket returns 404.
- `routers/chat.py`: `POST /api/chat` first checks `CHAT_DAILY_LIMIT` (user messages since midnight UTC; 429 before Claude is called), then sends up to 40 earlier messages plus the new one to Claude. Messages are only saved after Claude replies, so a failed send can be retried. If Claude calls the `create_support_ticket` tool, the ticket is validated with `TicketCreate`, flushed (not committed) and linked to the assistant message (`ChatMessage.ticket_id`), so it is saved in the same commit as the messages. An open ticket of the same category in the same chat is not duplicated. History list and detail endpoints; messages include `ticket` ({id, ticket_code, subject}) when one was raised.
- `routers/drivers.py`: `/api/drivers/me/dashboard` with real counts, recent tickets, a merged activity feed, and `demo_metrics` (deliveries and earnings seeded from the driver id, ₹35-55 per delivery, `currency: "INR"`, flagged `is_demo: true`)
- `services/ai_support.py`: system prompt (replies under 60 words, drivers only and a fixed reply for customer-style complaints, never invent payouts/orders/policies, ask before raising a ticket, safety first, reply in the driver's language, amounts written in ₹), the `create_support_ticket` tool (strict schema; also returns `summary` and 1-5 `key_details`, so the AI summary costs no extra API call) with a tool loop of up to 3 rounds and one ticket per reply, error mapping (503 not configured or bad key, 429 busy, 502 upstream error or cut-off reply), and handling for the `refusal` and `max_tokens` stop reasons
- `services/tickets.py`: `build_ticket` (used by the chat router)
- `backend/scripts/backfill_ticket_summaries.py`: one-off job that asks Claude (structured output via `messages.parse`) for a summary and key details for tickets where `summary` is null. Run from `backend`: `python -m scripts.backfill_ticket_summaries --dry-run`, then without the flag to save. Only touches tickets without a summary, so it is safe to re-run.
- `backend/scripts/seed_demo.py`: creates the demo driver (from `DEMO_EMAIL` / `DEMO_PASSWORD`) and two sample tickets if missing. Runs before uvicorn on Render, whose free plan wipes SQLite on restart.

## Tests, evals, CI and deployment

- `backend/tests/`: pytest. `conftest.py` gives each test an in-memory SQLite (`get_db` override), a `claude` fixture (`FakeClaude`: queue `text_reply`, `tool_reply(tool_block(...))`, `stop_reply`, or exceptions from `api_error` / `connection_error`; inspect `claude.calls`), `make_driver` (signed-in TestClient per driver) and fast password hashing. Add a test whenever behaviour changes.
- `backend/evals/`: `cases.py` (conversations, rules, judge criterion) and `test_ai_evals.py` (runs `generate_reply` with a recording `create_ticket`, then rules plus an LLM judge via `messages.parse`; `EVAL_JUDGE_MODEL` overrides the judge). Marked `eval`; `pytest.ini` deselects it by default. First GitHub run: 10/10. Locally the payout-date case went over the word limit twice (81 and 91 words), so that case is the flaky one; re-run the evals after any prompt change.
- `.github/workflows/ci.yml`: frontend lint + build and backend pytest on push/PR (no API calls). `evals.yml`: manual only (`workflow_dispatch`, Actions → AI evals → Run workflow), uses the `ANTHROPIC_API_KEY` repo secret (already added), writes a results table to the run summary.
- Deployment config (all free tier, see `docs/DEPLOY.md`): `render.yaml` (backend, Render free web service, `autoDeployTrigger: checksPass`) and `frontend/vercel.json` (Vercel Hobby; rewrites `/api/*` to the Render URL so the cookie stays first-party, plus SPA fallback). `VITE_DEMO_EMAIL` / `VITE_DEMO_PASSWORD` show a "Fill in the demo account" button on the login page. The owner wants everything on free tiers: never pick a paid plan or start a trial.

## Live deployment

| What | Where |
|---|---|
| Live site | https://intellisupport-ai.vercel.app (Vercel project `intellisupport-ai`, Hobby, root directory `frontend`, preset Vite) |
| Backend | https://intellisupport-api.onrender.com (Render web service `intellisupport-api`, Free, managed by the Blueprint `intellisupport-ai`) |
| CI and evals | GitHub Actions on `siddharthagrawal0503/intellisupport-ai` (the repo is private) |

- **Pipeline:** a push to `main` runs CI. Render deploys only after the CI checks pass. Vercel deploys production on every push to `main`, and a preview for each pull request. Render syncs the Blueprint from `render.yaml` on push.
- **Secrets live only in the dashboards:**
  - Render: `ANTHROPIC_API_KEY`, `DEMO_PASSWORD`, and `JWT_SECRET` (generated by Render)
  - Vercel: `VITE_DEMO_EMAIL`, `VITE_DEMO_PASSWORD`
  - GitHub repo secret: `ANTHROPIC_API_KEY`
- **Demo password rules:** `DEMO_PASSWORD` must pass `RegisterRequest` (8+ characters, a letter and a number). Otherwise `seed_demo` raises, the start command (`seed_demo && uvicorn`) stops, and the whole deploy fails; this happened once with a 4-character password. `VITE_DEMO_PASSWORD` on Vercel must be the same value. `VITE_*` values are baked in at build time, so changing them needs a Vercel redeploy.
- **Free-plan behaviour:** Render sleeps after 15 minutes idle (the first request takes about a minute; open `/api/health` before sharing the link). It has no persistent disk, so SQLite resets on every restart and only the seeded demo account and its 2 tickets come back. `CHAT_DAILY_LIMIT=20` on Render caps Claude spend per driver.
- The Render and Vercel GitHub apps are installed for this repository only.

### API

| Method | Endpoint | Auth |
|---|---|---|
| POST | `/api/auth/register` | no |
| POST | `/api/auth/login` | no |
| POST | `/api/auth/logout` | no |
| GET | `/api/auth/me` | yes |
| GET | `/api/drivers/me/dashboard` | yes |
| POST | `/api/chat` (`{message, conversation_id?}`) | yes |
| GET | `/api/chat/history` | yes |
| GET | `/api/chat/history/{id}` | yes |
| GET | `/api/tickets` | yes |
| GET | `/api/tickets/{id}` | yes |
| PATCH | `/api/tickets/{id}` (`{status}`) | yes |
| GET | `/api/health` | no |

## Frontend layout (`frontend/src/`)

- `main.jsx`: `BrowserRouter` → `AuthProvider` → `App`
- `App.jsx`: routes only. `/login` and `/register` are public. `ProtectedRoute` → `AppLayout` → `/dashboard`, `/chat`, `/tickets`, `/profile`. Anything else redirects to `/dashboard`.
- `services/api.js`: the single Axios instance (base URL from `VITE_API_BASE_URL`, default empty = same origin, because `vite.config.js` proxies `/api` to `127.0.0.1:8000` so the cookie is first-party; `withCredentials: true`; 60 s timeout). The frontend never sees the token. The response interceptor turns errors into `Error` objects with a friendly `.message`, plus `.status` and `.fieldErrors`. On a 401 (except login) it fires `window` event `auth:logout`.
- `services/*Service.js`: one function per endpoint. The service layer maps camelCase to snake_case. Pages never call Axios directly.
- `context/auth-context.js` holds the context object. `context/AuthContext.jsx` holds `AuthProvider` (`driver`, `status` "checking"/"ready", `login`, `register`, `logout`). On load it always calls `/api/auth/me` (it can't see the httpOnly cookie); `logout` clears the driver at once and calls `POST /api/auth/logout`. `hooks/useAuth.js` reads it.
- `hooks/useTheme.js`: light/dark theme (`theme`, `toggleTheme`). Sets `data-theme` on `<html>`, saves the choice in localStorage (`intellisupport_theme`), and follows the system setting until the driver picks one. The toggle is in `Topbar`. An inline script in `index.html` applies the theme before React loads (no flash).
- `components/`: `AuthLayout`, `Logo`, `PasswordInput`, `ProtectedRoute`, `StatCard`, `StatusBadge`, `layout/` (AppLayout, Sidebar, Topbar), `chat/` (ConversationList, MessageBubble, TypingIndicator, ChatInput), `tickets/` (TicketDrawer)
- `pages/`: Login, Register, Dashboard, Chat, Tickets, Profile (most have their own `.css`)
- `utils/format.js`: date helpers that always display in IST (`Asia/Kolkata`), currency formatting in Indian rupees (`INR`, `en-IN` grouping, e.g. ₹1,23,456), number formatting, `CATEGORY_LABELS`, `STATUS_LABELS`

### Frontend conventions

- Design tokens are CSS variables in `index.css`: navy `#102044`, blue `#2563EB`, background `#F6F8FC`, Inter font, radius 8/12/14 px. Dark values live in `:root[data-theme="dark"]`. Never hard-code a light color in a page: use a token (`--surface`, `--surface-muted`, `--surface-subtle`, `--row-hover`, `--blue-100`, `--border-hover`, ...). Use `--blue` for fills with white text and `--link` / `--link-strong` for blue text, so text stays readable in dark mode. Hard-coded light colors are only fine on the navy sidebar and auth panel, which stay dark in both themes. Shared classes live there too (`.input`, `.btn`, `.btn-primary`, `.alert-error`, `.field-error`, `.spinner`, ...). Note: `.card`, `.state-card` and `.skeleton` are still defined in `DashboardPage.css` but used app-wide; they could move to `index.css`.
- Every data page handles loading (skeleton), error (message plus Try again) and empty states.
- Loading data on mount: do the fetch inside `useEffect` and only call setState in `.then/.catch/.finally`, with an `ignore` flag for cleanup. Retry bumps a `reloadKey` state. This keeps the `react-hooks/set-state-in-effect` lint rule happy.
- Never simulate AI replies in the frontend. All AI text comes from `POST /api/chat`.
- No placeholder buttons: every control must do something real. Breakpoints: 900 px (sidebar becomes a ☰ drawer) and 520–640 px (phones).
- Dashboard quick actions navigate to `/chat` with `state.question`. ChatPage sends it once (guarded by a ref) and clears the state.
- ChatPage keeps a `viewRef` counter that goes up whenever the driver switches chat, so a slow reply or history load from an older view is dropped instead of landing in the wrong chat.
- A ticket card under an AI reply links to `/tickets` with `state.openTicketId`, and TicketsPage opens that ticket's drawer.
- TicketsPage shows each ticket's AI summary under its subject and an overview line built from the statuses (no AI call). TicketDrawer shows an "AI summary" box with `key_details` as chips. Both are hidden when a ticket has no summary.

## Known gaps / ideas for next steps

- **No migrations.** `create_all` only creates missing tables; it never adds columns to an existing table. After adding a column to a model, an existing dev `intellisupport.db` needs `ALTER TABLE ... ADD COLUMN ...` (back the file up first), or delete it to start fresh. This was done by hand for `chat_messages.ticket_id`, `tickets.summary` and `tickets.key_details`. Alembic would fix this properly.
- There's no admin side yet, so tickets never reach `in_progress` or `resolved`.
- `seed_demo.py` crashes the whole deploy on an invalid demo password; it could log a warning and skip instead.
- The repo is private, so reviewers can't see the code or the CI badge until it is made public.
- Possible features: streaming AI replies, real delivery and earnings data, frontend tests (Vitest), read-only AI tools, help-article search. If the frontend and API ever run on different sites without the Vercel rewrite, use `COOKIE_SAMESITE=none` plus a CSRF token.
