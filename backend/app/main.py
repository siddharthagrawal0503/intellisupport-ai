from contextlib import asynccontextmanager
from .routers import auth,tickets,chat,drivers
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from . import models  # noqa: F401  - makes sure the tables are registered
from .config import FRONTEND_ORIGINS
from .database import Base, engine

import logging

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)  # creates any tables that don't exist yet
    yield


app = FastAPI(title="IntelliSupport AI API", lifespan=lifespan)
app.include_router(auth.router)
app.include_router(tickets.router)
app.include_router(chat.router)
app.include_router(drivers.router)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", *FRONTEND_ORIGINS],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
logger = logging.getLogger("intellisupport")


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    errors = []
    for err in exc.errors():
        field = ".".join(str(p) for p in err["loc"] if p not in ("body", "query", "path"))
        errors.append({"field": field or None, "message": err["msg"].removeprefix("Value error, ")})
    return JSONResponse(status_code=422, content={"detail": errors[0]["message"], "errors": errors})


@app.exception_handler(Exception)
async def unhandled_error_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error", exc_info=exc)
    return JSONResponse(status_code=500, content={"detail": "Something went wrong on our side."})
@app.get("/api/health")
def health():
    return {"status": "ok"}