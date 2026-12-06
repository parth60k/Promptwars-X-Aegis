from pathlib import Path
from typing import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect, select
from sqlalchemy.orm import Session, sessionmaker

from app.database import Base, get_db, init_db
from app.main import app
from app.models import PortfolioProject, ProjectStatus, Worker
from app.schemas import WorkerPublicResponse
from seed import seed_demo_data


@pytest.fixture()
def isolated_db(tmp_path: Path) -> Generator[Session, None, None]:
    db_file = tmp_path / "test_ustaad.db"
    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
        future=True,
    )
    TestingSessionLocal = sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=engine,
        class_=Session,
    )
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        engine.dispose()


def test_init_db_creates_expected_tables(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    db_file = tmp_path / "init_check.db"
    test_engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
        future=True,
    )
    monkeypatch.setattr("app.database.engine", test_engine)
    init_db()
    table_names = set(inspect(test_engine).get_table_names())
    test_engine.dispose()

    assert {
        "workers",
        "portfolio_projects",
        "verification_requests",
        "verification_events",
    }.issubset(table_names)


def test_health_endpoint_returns_healthy(isolated_db: Session) -> None:
    def override_get_db() -> Generator[Session, None, None]:
        yield isolated_db

    app.dependency_overrides[get_db] = override_get_db
    try:
        client = TestClient(app)
        resp = client.get("/api/health")
    finally:
        app.dependency_overrides.clear()

    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "healthy"
    assert data["database"] == "connected"
    assert data["seeded_demo_workers"] == 0
    assert "simulated demo data" in data["demo_notice"].lower()


def test_seed_demo_data_is_idempotent_and_preserves_missing_fields(isolated_db: Session) -> None:
    first_inserted = seed_demo_data(isolated_db)
    second_inserted = seed_demo_data(isolated_db)

    assert first_inserted == 5
    assert second_inserted == 0

    workers = isolated_db.scalars(select(Worker).order_by(Worker.public_id)).all()
    assert len(workers) == 5
    assert all(w.is_demo is True for w in workers)

    imran = next(w for w in workers if w.public_id == "US-1003")
    assert imran.daily_rate_inr is None

    kavita = next(w for w in workers if w.public_id == "US-1005")
    assert kavita.experience_years is None

    projects = isolated_db.scalars(select(PortfolioProject)).all()
    assert len(projects) == 10
    assert all(p.is_demo is True for p in projects)


def test_public_worker_response_allowlist_and_privacy(isolated_db: Session) -> None:
    seed_demo_data(isolated_db)

    ramesh = isolated_db.scalar(select(Worker).where(Worker.public_id == "US-1001"))
    imran = isolated_db.scalar(select(Worker).where(Worker.public_id == "US-1003"))
    assert ramesh is not None
    assert imran is not None

    ramesh_public = WorkerPublicResponse.from_worker(ramesh)
    imran_public = WorkerPublicResponse.from_worker(imran)

    # Ramesh opted into showing phone publicly
    assert ramesh_public.phone == "+919820010001"
    # Ramesh has 2 CLIENT_CONFIRMED and 1 SUBMITTED project
    assert ramesh_public.confirmed_project_count == 2
    assert len(ramesh_public.projects) == 3

    # Imran opted out of showing phone publicly
    assert imran_public.phone is None
    assert imran_public.show_phone_publicly is False
    assert imran_public.confirmed_project_count == 1
    assert any(p.status == ProjectStatus.SUBMITTED.value for p in imran_public.projects)

    # Ensure private fields (internal id, client_name) are never serialized publicly
    dumped = ramesh_public.model_dump()
    assert "id" not in dumped
    for proj in dumped["projects"]:
        assert "client_name" not in proj
        assert "id" not in proj
