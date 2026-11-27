from fastapi import FastAPI

app = FastAPI(title="IntelliSupport AI API")


@app.get("/api/health")
def health():
    return {"status": "ok"}