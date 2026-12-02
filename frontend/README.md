# IntelliSupport AI – frontend

React single-page app for the IntelliSupport AI driver portal. See the [main README](../README.md) for the full project, screenshots and the backend.

## Run it

The backend must be running on `http://127.0.0.1:8000` first.

```powershell
npm install
npm run dev
```

Open http://localhost:5173.

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload. `/api` requests are proxied to the backend (see `vite.config.js`). |
| `npm run lint` | ESLint (must be clean) |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | empty (same origin) | Set it only when the API is served from another origin. Not needed on Vercel, where `vercel.json` proxies `/api`. |
| `VITE_DEMO_EMAIL`, `VITE_DEMO_PASSWORD` | unset | Public demo account. When both are set, the login page shows a "Fill in the demo account" button. |

Deployment (Vercel, free Hobby plan) is described in [docs/DEPLOY.md](../docs/DEPLOY.md).

## How it is organised

```
src/
├── main.jsx          BrowserRouter → AuthProvider → App
├── App.jsx           Routes (public: login, register; protected: dashboard, chat, tickets, profile)
├── services/         api.js (the one Axios client) and one *Service.js per backend area
├── context/          AuthProvider: who is signed in, login, register, logout
├── hooks/            useAuth, useTheme (light/dark)
├── components/       Layout (sidebar, top bar), chat, tickets drawer, shared UI
├── pages/            One component (and usually one .css file) per page
└── utils/format.js   Dates in IST, rupee formatting, labels
```

## Conventions

- **Pages never call Axios directly.** They call a service function, which maps camelCase to the API's snake_case.
- **Auth uses an httpOnly cookie** set by the backend. The frontend never sees or stores the token; on load it calls `/api/auth/me` to find out who is signed in. Any 401 fires an `auth:logout` event and the app returns to the login page.
- **Every data page has loading, error (with Try again) and empty states.**
- **No simulated AI.** Every assistant message comes from `POST /api/chat`.
- **Styling is plain CSS with design tokens** (CSS variables in `index.css`). Dark mode redefines the tokens under `:root[data-theme="dark"]`, so pages never hard-code light colors.
