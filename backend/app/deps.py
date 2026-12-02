from fastapi import Cookie, Depends, HTTPException, status
from sqlalchemy.orm import Session

from .config import COOKIE_NAME
from .database import get_db
from .models import Driver
from .security import decode_access_token


def get_current_driver(
    token: str | None = Cookie(default=None, alias=COOKIE_NAME),
    db: Session = Depends(get_db),
) -> Driver:
    if token is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Please sign in to continue.")

    driver_id = decode_access_token(token)
    driver = db.get(Driver, driver_id) if driver_id else None
    if driver is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Your session has expired. Please sign in again.")
    return driver
