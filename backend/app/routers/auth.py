from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import COOKIE_NAME, COOKIE_SAMESITE, COOKIE_SECURE
from ..database import get_db
from ..deps import get_current_driver
from ..models import Driver
from ..schemas import DriverOut, LoginRequest, LoginResponse, RegisterRequest
from ..security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=DriverOut, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.lower()
    if db.scalar(select(Driver).where(Driver.email == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists.")

    driver = Driver(
        full_name=payload.full_name,
        email=email,
        phone=payload.phone,
        password_hash=hash_password(payload.password),
    )
    db.add(driver)
    db.commit()
    db.refresh(driver)
    return driver


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest, response: Response, db: Session = Depends(get_db)):
    driver = db.scalar(select(Driver).where(Driver.email == payload.email.lower()))
    if driver is None or not verify_password(payload.password, driver.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password.")
    if driver.status == "blocked":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This account is blocked. Contact support.")

    token, expires_in = create_access_token(driver.id, payload.remember_me)
    response.set_cookie(
        COOKIE_NAME,
        token,
        # Remember me: the cookie survives closing the browser for 7 days.
        # Otherwise it's a session cookie (gone when the browser closes); the JWT still expires after 12 h.
        max_age=expires_in if payload.remember_me else None,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite=COOKIE_SAMESITE,
        path="/",
    )
    return LoginResponse(expires_in=expires_in, driver=DriverOut.model_validate(driver))


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response):
    # JavaScript can't delete an httpOnly cookie, so the server has to.
    response.delete_cookie(COOKIE_NAME, path="/", httponly=True, secure=COOKIE_SECURE, samesite=COOKIE_SAMESITE)


@router.get("/me", response_model=DriverOut)
def me(driver: Driver = Depends(get_current_driver)):
    return driver
