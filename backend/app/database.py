from pathlib import Path
from typing import Generator

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings


def _ensure_sqlite_parent_dir(database_url: str) -> None:
    """Create parent directory for file-backed SQLite URLs (e.g. Render mounted disks)."""
    if not database_url.startswith("sqlite:///"):
        return
    raw_path = database_url[len("sqlite:///"):]
    if not raw_path or raw_path == ":memory:":
        return
    db_path = Path(raw_path)
    if db_path.parent and str(db_path.parent) not in ("", "."):
        db_path.parent.mkdir(parents=True, exist_ok=True)


_ensure_sqlite_parent_dir(settings.DATABASE_URL)

connect_args = (
    {"check_same_thread": False, "timeout": 30}
    if settings.DATABASE_URL.startswith("sqlite")
    else {}
)

engine = create_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    future=True,
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
    class_=Session,
)


class Base(DeclarativeBase):
    """SQLAlchemy declarative base for USTAAD models."""


def get_db() -> Generator[Session, None, None]:
    """Yield a database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Create all database tables if they do not exist and apply safe column migrations."""
    import app.models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    inspector = inspect(engine)
    table_names = set(inspector.get_table_names())
    if "workers" in table_names:
        worker_cols = {col["name"] for col in inspector.get_columns("workers")}
        if "owner_token_hash" not in worker_cols:
            with engine.begin() as conn:
                conn.execute(
                    text("ALTER TABLE workers ADD COLUMN owner_token_hash VARCHAR(128)")
                )
    if "portfolio_projects" in table_names:
        columns = {col["name"] for col in inspector.get_columns("portfolio_projects")}
        if "worker_context" not in columns:
            with engine.begin() as conn:
                conn.execute(
                    text("ALTER TABLE portfolio_projects ADD COLUMN worker_context TEXT")
                )
