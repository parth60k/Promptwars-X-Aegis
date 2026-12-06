from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db, init_db
from app.models import Worker
from app.routers import discovery, portfolio, public, workers
from app.schemas import HealthResponse


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize database tables and ensure local upload directories exist."""
    settings.upload_path.mkdir(parents=True, exist_ok=True)
    (settings.upload_path / "demo").mkdir(parents=True, exist_ok=True)
    init_db()
    yield


app = FastAPI(
    title="USTAAD API",
    description="Portable worker identity, proof-of-work portfolio, and explainable discovery API.",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)

settings.upload_path.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(settings.upload_path)), name="uploads")


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    """Set nosniff on uploads and strict cache/referrer headers on token-bearing routes."""
    response = await call_next(request)
    path = request.url.path
    if path.startswith("/uploads/"):
        response.headers["X-Content-Type-Options"] = "nosniff"
    if path.startswith("/api/workers/") and path.endswith("/public"):
        response.headers["Cache-Control"] = "no-cache"
    if (
        path.startswith("/api/verify/")
        or path.endswith("/verification-link")
        or (path == "/api/workers" and request.method == "POST")
    ):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        response.headers["Pragma"] = "no-cache"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["X-Robots-Tag"] = "noindex, nofollow"
    return response


def _build_health_payload(db: Session) -> HealthResponse:
    db.execute(text("SELECT 1"))
    seeded_count = db.scalar(
        select(func.count()).select_from(Worker).where(Worker.is_demo.is_(True))
    ) or 0
    return HealthResponse(
        status="healthy",
        service="ustaad-api",
        database="connected",
        seeded_demo_workers=int(seeded_count),
        demo_notice=(
            "Seeded worker profiles and client confirmations are simulated demo data "
            "for prototype evaluation only."
        ),
    )


@app.get("/api/health", response_model=HealthResponse, tags=["health"])
def api_health(db: Session = Depends(get_db)) -> HealthResponse:
    """Primary health check endpoint under /api."""
    return _build_health_payload(db)


@app.get("/health", response_model=HealthResponse, tags=["health"])
def root_health(db: Session = Depends(get_db)) -> HealthResponse:
    """Convenience health alias."""
    return _build_health_payload(db)


app.include_router(public.router, prefix="/api")
app.include_router(workers.router, prefix="/api")
app.include_router(portfolio.router, prefix="/api")
app.include_router(discovery.router, prefix="/api")
