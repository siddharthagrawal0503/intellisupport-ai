from contextlib import asynccontextmanager
from .routers import auth,tickets,chat,drivers
from fastapi import FastAPI

from . import models  # noqa: F401  - makes sure the tables are registered
from .database import Base, engine


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)  # creates any tables that don't exist yet
    yield


app = FastAPI(title="IntelliSupport AI API", lifespan=lifespan)
app.include_router(auth.router)
app.include_router(tickets.router)
app.include_router(chat.router)
app.include_router(drivers.router)
@app.get("/api/health")
def health():
    return {"status": "ok"}