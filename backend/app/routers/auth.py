from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_driver
from ..models import Driver
from ..schemas import DriverOut, LoginRequest, RegisterRequest, TokenResponse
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


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    driver = db.scalar(select(Driver).where(Driver.email == payload.email.lower()))
    if driver is None or not verify_password(payload.password, driver.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password.")
    if driver.status == "blocked":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This account is blocked. Contact support.")

    token, expires_in = create_access_token(driver.id, payload.remember_me)
    return TokenResponse(access_token=token, expires_in=expires_in, driver=DriverOut.model_validate(driver))


@router.get("/me", response_model=DriverOut)
def me(driver: Driver = Depends(get_current_driver)):
    return driver