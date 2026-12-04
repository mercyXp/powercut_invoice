from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.services.sync_service import sync_worker

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.ENABLE_BACKGROUND_WORKER:
        await sync_worker.start()
    try:
        yield
    finally:
        await sync_worker.stop()


app = FastAPI(
    title="PowerCut Invoice API",
    version="1.0.0",
    description=(
        "Digital invoicing and business continuity platform prototype for Zambia. "
        "Includes simulated USSD, SMS, and ZRA synchronisation layers."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix=settings.API_V1_PREFIX)


@app.get("/health", tags=["Health"])
def health_check() -> dict:
    return {"status": "ok", "service": "PowerCut Invoice API"}
