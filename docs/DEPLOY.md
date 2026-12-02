# Deploying the live demo (free tier)

| Part | Host | Plan | Cost |
|---|---|---|---|
| Backend (FastAPI) | [Render](https://render.com) | Free web service | ₹0 |
| Frontend (React) | [Vercel](https://vercel.com) | Hobby | ₹0 |
| CI | GitHub Actions | Free for public repos | ₹0 |
| AI replies | Anthropic API | Pay per use | A few paise per message on Haiku |

The only thing that costs money is the Claude API. To keep it small:
- `CHAT_DAILY_LIMIT=20` caps each driver at 20 AI messages a day (set in `render.yaml`).
- Set a monthly **spend limit** in the Anthropic Console (Settings → Limits), e.g. $5.
- The AI evals workflow only runs when you start it by hand.

## How it fits together

```
Browser ──► your-app.vercel.app ──► static React files
                 │
                 └── /api/* (Vercel rewrite, see frontend/vercel.json)
                        ──► intellisupport-api.onrender.com (FastAPI + SQLite)
```

Vercel forwards `/api` to Render, so the browser only ever talks to one site. That keeps the
httpOnly login cookie first-party (`SameSite=Lax` works and no CORS setup is needed).

## 1. Backend on Render

1. Sign in to Render with GitHub.
2. **New → Blueprint**, pick the `intellisupport-ai` repository. Render reads `render.yaml`.
3. Fill in the two secret values it asks for:
   - `ANTHROPIC_API_KEY`: your Claude API key
   - `DEMO_PASSWORD`: a password for the public demo account (letters and numbers, 8+ characters).
     It will be visible to anyone using the demo, so don't reuse a real password.
4. Deploy. When it is live, open `https://<service>.onrender.com/api/health`; it should return `{"status":"ok"}`.
5. If Render gave the service a different URL than `intellisupport-api.onrender.com`,
   change the `destination` in `frontend/vercel.json` to match and push.

Free-plan behaviour to know about:
- The service **sleeps after 15 minutes** without traffic. The first request after that takes about a minute.
- There is **no persistent disk**: the SQLite database is wiped on every restart or deploy.
  The start command runs `python -m scripts.seed_demo`, which re-creates the demo account and two sample tickets.
  New registrations and chats disappear on the next restart, which is fine for a demo.

## 2. Frontend on Vercel

1. Sign in to Vercel with GitHub, **Add New → Project**, import the repository.
2. Set **Root Directory** to `frontend`. Vercel detects Vite (build `npm run build`, output `dist`).
3. Add environment variables (they are baked into the build):
   - `VITE_DEMO_EMAIL` = `demo@intellisupport.app` (same as `DEMO_EMAIL` on Render)
   - `VITE_DEMO_PASSWORD` = the same value as `DEMO_PASSWORD` on Render
   - Leave `VITE_API_BASE_URL` unset: the app calls `/api` on its own origin.
4. Deploy. The login page now shows **Fill in the demo account**.

## 3. Wake the backend before an interview

Open `https://<service>.onrender.com/api/health` a minute before you share the link, so the reviewer
doesn't wait for a cold start.

## 4. Add the links to the README

Put the Vercel URL and the demo account at the top of `README.md` under **Live demo**.
