from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .database import get_db
from .models import Driver
from .security import decode_access_token

bearer = HTTPBearer(auto_error=False)


def get_current_driver(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> Driver:
    if credentials is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Please sign in to continue.")

    driver_id = decode_access_token(credentials.credentials)
    driver = db.get(Driver, driver_id) if driver_id else None
    if driver is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Your session has expired. Please sign in again.")
    return driver