"""Idempotent simulated demo seed script for USTAAD (Phase 0).

All seeded workers, projects, images, and verification events are explicitly
marked `is_demo=True` and labelled as simulated demo fixtures.
"""

import argparse
from datetime import datetime, timedelta, timezone
from html import escape
from pathlib import Path
from typing import Any, Dict, List

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.database import SessionLocal, init_db
from app.models import (
    PortfolioProject,
    ProjectStatus,
    VerificationEvent,
    VerificationEventType,
    Worker,
)

DEMO_FIXTURES: List[Dict[str, Any]] = [
    {
        "public_id": "US-1001",
        "name": "Ramesh Kulkarni",
        "phone": "+919820010001",
        "show_phone_publicly": True,
        "primary_trade": "electrician",
        "skills": ["inverter installation", "mcb panel wiring", "house rewiring"],
        "experience_years": 8,
        "location": "Akurdi",
        "daily_rate_inr": 900,
        "bio": "Residential electrical wiring, MCB distribution boards, and inverter backup setup.",
        "preferred_language": "mr",
        "projects": [
            {
                "public_project_id": "PRJ-1001",
                "title": "Home Inverter & Backup Circuit Installation",
                "trade_tag": "electrician",
                "skills": ["inverter installation", "mcb panel wiring"],
                "description": "Installed 1100VA inverter with dedicated backup circuit and MCB protection for a 2BHK flat.",
                "status": ProjectStatus.CLIENT_CONFIRMED.value,
                "ai_assisted": True,
                "days_ago_submitted": 14,
                "days_ago_confirmed": 13,
                "client_name": "Sunil Deshmukh (Simulated)",
                "image_slug": "ramesh-inverter",
            },
            {
                "public_project_id": "PRJ-1002",
                "title": "8-Way MCB Distribution Board Replacement",
                "trade_tag": "electrician",
                "skills": ["mcb panel wiring", "house rewiring"],
                "description": "Replaced older fuse box with an 8-way MCB and RCCB safety breaker panel.",
                "status": ProjectStatus.CLIENT_CONFIRMED.value,
                "ai_assisted": False,
                "days_ago_submitted": 9,
                "days_ago_confirmed": 8,
                "client_name": "Anita Joshi (Simulated)",
                "image_slug": "ramesh-mcb",
            },
            {
                "public_project_id": "PRJ-1003",
                "title": "Shopfront LED & Earthing Setup",
                "trade_tag": "electrician",
                "skills": ["house rewiring"],
                "description": "Completed concealed conduit wiring and earthing pit connection for a corner medical store.",
                "status": ProjectStatus.SUBMITTED.value,
                "ai_assisted": True,
                "days_ago_submitted": 2,
                "days_ago_confirmed": None,
                "client_name": None,
                "image_slug": "ramesh-shop-wiring",
            },
        ],
    },
    {
        "public_id": "US-1002",
        "name": "Santosh Jadhav",
        "phone": "+919820010002",
        "show_phone_publicly": True,
        "primary_trade": "plumber",
        "skills": ["pipe repair", "bathroom fitting", "tap replacement"],
        "experience_years": 6,
        "location": "Nigdi",
        "daily_rate_inr": 800,
        "bio": "CPVC/UPVC plumbing repairs, concealed bathroom leakage fixes, and sanitaryware fitting.",
        "preferred_language": "mr",
        "projects": [
            {
                "public_project_id": "PRJ-2001",
                "title": "Bathroom Concealed Pipe Leakage Repair",
                "trade_tag": "plumber",
                "skills": ["pipe repair", "bathroom fitting"],
                "description": "Located and replaced a leaking CPVC elbow joint behind shower wall tiles and pressure-tested.",
                "status": ProjectStatus.CLIENT_CONFIRMED.value,
                "ai_assisted": True,
                "days_ago_submitted": 11,
                "days_ago_confirmed": 10,
                "client_name": "Prakash Patil (Simulated)",
                "image_slug": "santosh-pipe-repair",
            },
            {
                "public_project_id": "PRJ-2002",
                "title": "Kitchen Sink Mixer & Drainage Line Fitting",
                "trade_tag": "plumber",
                "skills": ["tap replacement", "pipe repair"],
                "description": "Installed wall-mounted sink mixer, angle valves, and new PVC waste trap.",
                "status": ProjectStatus.CLIENT_CONFIRMED.value,
                "ai_assisted": False,
                "days_ago_submitted": 5,
                "days_ago_confirmed": 4,
                "client_name": "Meera Nair (Simulated)",
                "image_slug": "santosh-sink-mixer",
            },
        ],
    },
    {
        "public_id": "US-1003",
        "name": "Imran Shaikh",
        "phone": "+919820010003",
        "show_phone_publicly": False,
        "primary_trade": "painter",
        "skills": ["interior wall painting", "putty and primer", "waterproof coating"],
        "experience_years": 5,
        "location": "Wakad",
        "daily_rate_inr": None,
        "bio": "Interior emulsion painting, two-coat wall putty, and damp-wall primer work.",
        "preferred_language": "hi",
        "projects": [
            {
                "public_project_id": "PRJ-3001",
                "title": "2BHK Interior Emulsion & Putty Repainting",
                "trade_tag": "painter",
                "skills": ["interior wall painting", "putty and primer"],
                "description": "Wall scraping, two coats of acrylic putty, primer, and matte emulsion across living room and two bedrooms.",
                "status": ProjectStatus.CLIENT_CONFIRMED.value,
                "ai_assisted": True,
                "days_ago_submitted": 16,
                "days_ago_confirmed": 15,
                "client_name": "Rohan Kulkarni (Simulated)",
                "image_slug": "imran-2bhk-paint",
            },
            {
                "public_project_id": "PRJ-3002",
                "title": "Balcony Exterior Waterproof Coating",
                "trade_tag": "painter",
                "skills": ["waterproof coating"],
                "description": "Applied elastomeric waterproof base coat and weather-shield exterior paint on balcony parapet.",
                "status": ProjectStatus.SUBMITTED.value,
                "ai_assisted": False,
                "days_ago_submitted": 3,
                "days_ago_confirmed": None,
                "client_name": None,
                "image_slug": "imran-waterproof",
            },
        ],
    },
    {
        "public_id": "US-1004",
        "name": "Mahesh Pawar",
        "phone": "+919820010004",
        "show_phone_publicly": True,
        "primary_trade": "carpenter",
        "skills": ["modular kitchen repair", "door fitting", "wardrobe carpentry"],
        "experience_years": 9,
        "location": "Ravet",
        "daily_rate_inr": 1100,
        "bio": "Custom wardrobes, door alignment, hinge replacement, and modular kitchen cabinet work.",
        "preferred_language": "mr",
        "projects": [
            {
                "public_project_id": "PRJ-4001",
                "title": "Sliding Wardrobe Track & Laminate Repair",
                "trade_tag": "carpenter",
                "skills": ["wardrobe carpentry"],
                "description": "Replaced heavy-duty sliding channels and re-laminated two 7-foot bedroom wardrobe shutters.",
                "status": ProjectStatus.CLIENT_CONFIRMED.value,
                "ai_assisted": False,
                "days_ago_submitted": 12,
                "days_ago_confirmed": 11,
                "client_name": "Neha Gokhale (Simulated)",
                "image_slug": "mahesh-wardrobe",
            },
            {
                "public_project_id": "PRJ-4002",
                "title": "Main Teak Door Frame & Mortise Lock Fitting",
                "trade_tag": "carpenter",
                "skills": ["door fitting"],
                "description": "Planed swollen wooden door edge, fitted brass hinges, and installed mortise security lock.",
                "status": ProjectStatus.CLIENT_CONFIRMED.value,
                "ai_assisted": True,
                "days_ago_submitted": 6,
                "days_ago_confirmed": 5,
                "client_name": "Vikram Bhosale (Simulated)",
                "image_slug": "mahesh-door-fit",
            },
        ],
    },
    {
        "public_id": "US-1005",
        "name": "Kavita Shinde",
        "phone": "+919820010005",
        "show_phone_publicly": False,
        "primary_trade": "electrician",
        "skills": ["ceiling fan installation", "switchboard repair", "led lighting"],
        "experience_years": None,
        "location": "Akurdi",
        "daily_rate_inr": 850,
        "bio": "Modular switchboard upgrades, ceiling fan mounting, and domestic fault troubleshooting.",
        "preferred_language": "en",
        "projects": [
            {
                "public_project_id": "PRJ-5001",
                "title": "Modular Switchboard & Ceiling Fan Upgrade",
                "trade_tag": "electrician",
                "skills": ["ceiling fan installation", "switchboard repair"],
                "description": "Replaced 3 legacy switchboards with modular plates and balanced 4 BLDC ceiling fans.",
                "status": ProjectStatus.CLIENT_CONFIRMED.value,
                "ai_assisted": True,
                "days_ago_submitted": 7,
                "days_ago_confirmed": 6,
                "client_name": "Deepak More (Simulated)",
                "image_slug": "kavita-switchboard",
            },
        ],
    },
]


def _write_demo_svg(demo_dir: Path, slug: str, title: str, trade: str, worker_name: str) -> str:
    """Create a lightweight local SVG placeholder clearly stamped as a simulated demo image."""
    demo_dir.mkdir(parents=True, exist_ok=True)
    file_path = demo_dir / f"{slug}.svg"
    svg_content = f"""<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
  <rect width="800" height="500" fill="#FAFAF9"/>
  <rect x="24" y="24" width="752" height="452" rx="16" fill="#FFFFFF" stroke="#E7E5E4" stroke-width="2"/>
  <rect x="24" y="24" width="752" height="56" rx="16" fill="#C2410C"/>
  <rect x="24" y="64" width="752" height="16" fill="#C2410C"/>
  <text x="48" y="60" font-family="Arial, sans-serif" font-size="18" font-weight="bold" fill="#FFFFFF">
    SIMULATED DEMO IMAGE — USTAAD PROTOTYPE
  </text>
  <text x="48" y="145" font-family="Arial, sans-serif" font-size="26" font-weight="bold" fill="#1C1917">
    {escape(title)}
  </text>
  <text x="48" y="190" font-family="Arial, sans-serif" font-size="18" fill="#57534E">
    Trade: {escape(trade.title())} | Submitted by: {escape(worker_name)} (Simulated)
  </text>
  <rect x="48" y="230" width="704" height="190" rx="12" fill="#F5F5F4" stroke="#E7E5E4" stroke-width="1"/>
  <text x="400" y="318" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#57534E">
    Placeholder project photo for prototype demonstration
  </text>
  <text x="400" y="348" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#78716C">
    AI-suggested metadata is not proof; client confirmation is project-specific.
  </text>
</svg>
"""
    file_path.write_text(svg_content, encoding="utf-8")
    return f"/uploads/demo/{slug}.svg"


def seed_demo_data(db: Session, reset: bool = False) -> int:
    """Seed simulated demo workers, projects, and verification events idempotently."""
    if reset:
        demo_workers = db.scalars(select(Worker).where(Worker.is_demo.is_(True))).all()
        for worker in demo_workers:
            db.delete(worker)
        db.commit()

    demo_dir = settings.upload_path / "demo"
    now = datetime.now(timezone.utc)
    created_workers = 0

    for fixture in DEMO_FIXTURES:
        existing_worker = db.scalar(
            select(Worker).where(Worker.public_id == fixture["public_id"])
        )
        if existing_worker is not None:
            continue

        worker = Worker(
            public_id=fixture["public_id"],
            name=fixture["name"],
            phone=fixture["phone"],
            show_phone_publicly=fixture["show_phone_publicly"],
            primary_trade=fixture["primary_trade"],
            skills=list(fixture["skills"]),
            experience_years=fixture["experience_years"],
            location=fixture["location"],
            daily_rate_inr=fixture["daily_rate_inr"],
            bio=fixture["bio"],
            preferred_language=fixture["preferred_language"],
            is_demo=True,
        )
        db.add(worker)
        db.flush()

        for proj_data in fixture["projects"]:
            image_url = _write_demo_svg(
                demo_dir=demo_dir,
                slug=proj_data["image_slug"],
                title=proj_data["title"],
                trade=proj_data["trade_tag"],
                worker_name=fixture["name"],
            )
            submitted_at = now - timedelta(days=proj_data["days_ago_submitted"])
            confirmed_at = (
                now - timedelta(days=proj_data["days_ago_confirmed"])
                if proj_data["days_ago_confirmed"] is not None
                else None
            )

            project = PortfolioProject(
                public_project_id=proj_data["public_project_id"],
                worker_id=worker.id,
                title=proj_data["title"],
                trade_tag=proj_data["trade_tag"],
                skills=list(proj_data["skills"]),
                description=proj_data["description"],
                image_paths=[image_url],
                status=proj_data["status"],
                ai_assisted=proj_data["ai_assisted"],
                is_demo=True,
                submitted_at=submitted_at,
                confirmed_at=confirmed_at,
                client_name=proj_data["client_name"],
            )
            db.add(project)
            db.flush()

            if proj_data["status"] == ProjectStatus.CLIENT_CONFIRMED.value:
                event = VerificationEvent(
                    project_id=project.id,
                    event_type=VerificationEventType.CLIENT_CONFIRMED.value,
                    client_name=proj_data["client_name"],
                    created_at=confirmed_at or now,
                    source="simulated_demo_seed",
                )
                db.add(event)

        created_workers += 1

    db.commit()
    return created_workers


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed simulated demo data for USTAAD.")
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Delete existing simulated demo records before seeding.",
    )
    args = parser.parse_args()

    init_db()
    with SessionLocal() as db:
        inserted = seed_demo_data(db, reset=args.reset)
        total_demo = len(
            db.scalars(select(Worker).where(Worker.is_demo.is_(True))).all()
        )
    print(
        f"USTAAD simulated demo seed complete: inserted={inserted}, total_demo_workers={total_demo}"
    )


if __name__ == "__main__":
    main()
