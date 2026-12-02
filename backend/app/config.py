import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")

JWT_SECRET = os.getenv("JWT_SECRET", "dev-only-insecure-secret")
JWT_ALGORITHM = "HS256"
TOKEN_TTL_MINUTES = 60 * 12           # normal login lasts 12 hours
REMEMBER_ME_TTL_MINUTES = 60 * 24 * 7  # "Remember me" lasts 7 days
CLAUDE_MODEL = os.getenv("CLAUDE_MODEL", "claude-haiku-5-5")

# Login cookie. httpOnly means page JavaScript can't read the token, so an XSS bug can't steal it.
COOKIE_NAME = "intellisupport_session"
# Locally the app runs on http, so Secure must be off. Turn it on in production (https).
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"
# "lax": the browser doesn't send the cookie on cross-site POSTs, which blocks CSRF.
COOKIE_SAMESITE = os.getenv("COOKIE_SAMESITE", "lax")