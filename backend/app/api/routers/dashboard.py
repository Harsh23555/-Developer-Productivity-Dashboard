from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import Optional

from app.core.database import get_db
from app.services import dashboard_service
from app.schemas.dashboard import (
    DashboardSummary, ProductivityReport, TasksByStatus,
    TasksByPriority, PaginatedActivity, UpcomingDeadlines,
)

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=DashboardSummary)
def summary(db: Session = Depends(get_db)):
    """Overall dashboard KPIs from Neon PostgreSQL."""
    return dashboard_service.get_summary(db)


@router.get("/productivity", response_model=ProductivityReport)
def productivity(
    start_date: Optional[str] = Query(None, description="YYYY-MM-DD"),
    end_date:   Optional[str] = Query(None, description="YYYY-MM-DD"),
    user_id:    Optional[int] = Query(None),
    project_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
):
    """Daily productivity trend with optional filters."""
    return dashboard_service.get_productivity(db, start_date, end_date, user_id, project_id)


@router.get("/tasks-by-status", response_model=TasksByStatus)
def tasks_by_status(db: Session = Depends(get_db)):
    return dashboard_service.get_tasks_by_status(db)


@router.get("/tasks-by-priority", response_model=TasksByPriority)
def tasks_by_priority(db: Session = Depends(get_db)):
    return dashboard_service.get_tasks_by_priority(db)


@router.get("/project-progress")
def project_progress(db: Session = Depends(get_db)):
    return dashboard_service.get_project_progress(db)


@router.get("/user-productivity")
def user_productivity(db: Session = Depends(get_db)):
    return dashboard_service.get_user_productivity(db)


@router.get("/recent-activity", response_model=PaginatedActivity)
def recent_activity(
    page:      int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    return dashboard_service.get_recent_activity(db, page, page_size)


@router.get("/upcoming-deadlines", response_model=UpcomingDeadlines)
def upcoming_deadlines(
    days_ahead: int = Query(14, ge=1, le=90),
    db: Session = Depends(get_db),
):
    return dashboard_service.get_upcoming_deadlines(db, days_ahead)
