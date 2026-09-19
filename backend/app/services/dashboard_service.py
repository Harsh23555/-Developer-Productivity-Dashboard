"""
Dashboard service — all aggregations use SQLAlchemy ORM where possible
so unit tests work with SQLite. PostgreSQL-only raw SQL is kept ONLY for
the generate_series daily trend (which gracefully falls back to []).

Productivity Score formula (0–100):
  Task Completion        40% — completed / assigned tasks
  Deadline Performance  25% — tasks completed on or before due_date / tasks with due_date
  Completion Speed       20% — inverse of avg completion time vs 24h baseline
  Overdue Penalty        15% — penalty proportional to overdue ratio

score = (completion * 0.40 + deadline_perf * 0.25 + speed * 0.20 + (1 - overdue_ratio) * 0.15) * 100
"""

from sqlalchemy import text, func, case, and_, or_
from sqlalchemy.orm import Session
from typing import Optional
from datetime import datetime, timezone, timedelta

from app.models.models import Task, TaskStatus, TaskPriority, User, Project, ActivityLog, ActivityType
from app.schemas.dashboard import (
    DashboardSummary, ProductivityReport, DailyProductivity,
    TasksByStatus, TasksByPriority, ProjectProgress, UserProductivity,
    PaginatedActivity, ActivityItem, UpcomingDeadlines, DeadlineTask,
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _now() -> datetime:
    return datetime.now(tz=timezone.utc)


def _dt_aware(dt: datetime) -> datetime:
    """Return a timezone-aware datetime. Treats naive datetimes as UTC."""
    if dt is None:
        return dt
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _is_overdue(due_date: datetime, now: datetime) -> bool:
    """Safe overdue check that handles tz-naive datetimes from SQLite."""
    if due_date is None:
        return False
    return _dt_aware(due_date) < _dt_aware(now)


def _avg_completion_hours(db: Session, base_q=None) -> Optional[float]:
    """
    Compute average hours between started_at and completed_at for completed tasks.
    Uses Python-side calculation so it works with both SQLite and PostgreSQL.
    """
    q = db.query(Task.started_at, Task.completed_at).filter(
        Task.status == TaskStatus.completed,
        Task.started_at.isnot(None),
        Task.completed_at.isnot(None),
    )
    rows = q.all()
    if not rows:
        return None
    deltas = []
    for started, completed in rows:
        if started and completed:
            # Handle both tz-aware and tz-naive datetimes
            if hasattr(started, 'tzinfo') and started.tzinfo and hasattr(completed, 'tzinfo') and completed.tzinfo:
                delta = completed - started
            else:
                delta = completed - started
            deltas.append(delta.total_seconds() / 3600.0)
    return round(sum(deltas) / len(deltas), 2) if deltas else None


def _productivity_score(
    assigned: int,
    completed: int,
    tasks_with_due: int,
    completed_on_time: int,
    avg_completion_hours: Optional[float],
    overdue: int,
) -> int:
    """
    Compute a 0–100 productivity score.
    Returns 0 if no data.
    """
    if assigned == 0:
        return 0

    completion_ratio = completed / assigned

    deadline_perf = (completed_on_time / tasks_with_due) if tasks_with_due > 0 else 1.0

    # Speed score: baseline = 24h. Faster → higher. Capped at 1.
    BASELINE_HOURS = 24.0
    if avg_completion_hours and avg_completion_hours > 0:
        speed = min(1.0, BASELINE_HOURS / avg_completion_hours)
    else:
        speed = 0.5  # neutral when no data

    overdue_ratio = overdue / assigned

    raw = (
        completion_ratio * 0.40
        + deadline_perf  * 0.25
        + speed          * 0.20
        + (1 - overdue_ratio) * 0.15
    )
    return max(0, min(100, round(raw * 100)))


def calculate_user_productivity(db: Session, user_id: int) -> float:
    tasks = db.query(Task).filter(Task.assignee_id == user_id).all()
    assigned = len(tasks)
    if assigned == 0:
        return 75.0  # Default starter score for new students
    completed = len([t for t in tasks if t.status == TaskStatus.completed])
    now = _now()
    overdue = len([t for t in tasks if t.due_date and _dt_aware(t.due_date) < now and t.status != TaskStatus.completed])
    tasks_with_due = len([t for t in tasks if t.due_date])
    completed_on_time = len([t for t in tasks if t.due_date and t.status == TaskStatus.completed and t.completed_at and _dt_aware(t.completed_at) <= _dt_aware(t.due_date)])
    
    return float(_productivity_score(assigned, completed, tasks_with_due, completed_on_time, 12.0, overdue))


# ---------------------------------------------------------------------------
# Summary

# ---------------------------------------------------------------------------

def get_summary(db: Session) -> DashboardSummary:
    now = _now()

    total_users     = db.query(func.count(User.id)).scalar() or 0
    active_users    = db.query(func.count(User.id)).filter(User.is_active == True).scalar() or 0
    total_projects  = db.query(func.count(Project.id)).scalar() or 0
    active_projects = db.query(func.count(Project.id)).filter(Project.is_active == True).scalar() or 0

    total_tasks      = db.query(func.count(Task.id)).scalar() or 0
    completed_tasks  = db.query(func.count(Task.id)).filter(Task.status == TaskStatus.completed).scalar() or 0
    pending_tasks    = db.query(func.count(Task.id)).filter(Task.status == TaskStatus.todo).scalar() or 0
    in_progress_tasks = db.query(func.count(Task.id)).filter(Task.status == TaskStatus.in_progress).scalar() or 0
    blocked_tasks    = db.query(func.count(Task.id)).filter(Task.status == TaskStatus.blocked).scalar() or 0

    overdue_tasks = db.query(func.count(Task.id)).filter(
        Task.due_date < now,
        Task.status != TaskStatus.completed,
    ).scalar() or 0

    completion_rate = round((completed_tasks / total_tasks * 100) if total_tasks else 0.0, 2)

    tasks_with_due = db.query(func.count(Task.id)).filter(Task.due_date.isnot(None)).scalar() or 0
    completed_on_time = db.query(func.count(Task.id)).filter(
        Task.status == TaskStatus.completed,
        Task.due_date.isnot(None),
        Task.completed_at <= Task.due_date,
    ).scalar() or 0

    avg_hours = _avg_completion_hours(db)

    score = _productivity_score(
        total_tasks, completed_tasks, tasks_with_due,
        completed_on_time, avg_hours, overdue_tasks,
    )

    return DashboardSummary(
        total_users=total_users,
        active_users=active_users,
        total_projects=total_projects,
        active_projects=active_projects,
        total_tasks=total_tasks,
        completed_tasks=completed_tasks,
        pending_tasks=pending_tasks,
        in_progress_tasks=in_progress_tasks,
        blocked_tasks=blocked_tasks,
        overdue_tasks=overdue_tasks,
        completion_rate=completion_rate,
        productivity_score=score,
    )


# ---------------------------------------------------------------------------
# Productivity trend
# ---------------------------------------------------------------------------

def get_productivity(
    db: Session,
    start_date: Optional[str] = None,
    end_date:   Optional[str] = None,
    user_id:    Optional[int] = None,
    project_id: Optional[int] = None,
) -> ProductivityReport:
    now = _now()

    def _apply_filters(q):
        if start_date:
            q = q.filter(Task.created_at >= start_date)
        if end_date:
            q = q.filter(Task.created_at <= end_date)
        if user_id:
            q = q.filter(Task.assignee_id == user_id)
        if project_id:
            q = q.filter(Task.project_id == project_id)
        return q

    total_created   = _apply_filters(db.query(func.count(Task.id))).scalar() or 0
    total_completed = _apply_filters(
        db.query(func.count(Task.id)).filter(Task.status == TaskStatus.completed)
    ).scalar() or 0

    # Daily breakdown — try PostgreSQL generate_series, fall back to empty list for SQLite
    daily: list[DailyProductivity] = []
    try:
        params: dict = {
            "start_dt": start_date,
            "end_dt": end_date,
        }
        user_clause = " AND c.assignee_id = :user_id" if user_id else ""
        proj_clause = " AND c.project_id = :project_id" if project_id else ""
        if user_id:
            params["user_id"] = user_id
        if project_id:
            params["project_id"] = project_id

        daily_sql = text(f"""
            SELECT
                d::date AS day,
                COUNT(DISTINCT c.id) AS created,
                COUNT(DISTINCT comp.id) AS completed_count
            FROM generate_series(
                COALESCE(:start_dt::date, NOW() - INTERVAL '30 days'),
                COALESCE(:end_dt::date, NOW()::date),
                '1 day'::interval
            ) AS d
            LEFT JOIN tasks c ON c.created_at::date = d::date {user_clause} {proj_clause}
            LEFT JOIN tasks comp ON comp.completed_at::date = d::date
                AND comp.status = 'completed' {user_clause.replace('c.', 'comp.')} {proj_clause.replace('c.', 'comp.')}
            GROUP BY d
            ORDER BY d
        """)
        rows = db.execute(daily_sql, params).fetchall()
        daily = [
            DailyProductivity(
                date=str(r[0]),
                tasks_created=r[1] or 0,
                tasks_completed=r[2] or 0,
                completion_rate=round((r[2] / r[1] * 100) if r[1] else 0.0, 2),
            )
            for r in rows
        ]
    except Exception:
        # SQLite or unsupported — skip daily breakdown
        daily = []

    avg_hours = _avg_completion_hours(db)

    overdue = db.query(func.count(Task.id)).filter(
        Task.due_date < now,
        Task.status != TaskStatus.completed,
    ).scalar() or 0

    return ProductivityReport(
        period_start=start_date,
        period_end=end_date,
        daily=daily,
        avg_completion_time_hours=avg_hours,
        overdue_tasks=overdue,
        total_created=total_created,
        total_completed=total_completed,
    )


# ---------------------------------------------------------------------------
# Status / Priority breakdowns
# ---------------------------------------------------------------------------

def get_tasks_by_status(db: Session) -> TasksByStatus:
    rows = db.query(Task.status, func.count(Task.id)).group_by(Task.status).all()
    counts = {str(r[0]): r[1] for r in rows}
    return TasksByStatus(
        todo=counts.get("todo", counts.get("TaskStatus.todo", 0)),
        in_progress=counts.get("in_progress", counts.get("TaskStatus.in_progress", 0)),
        completed=counts.get("completed", counts.get("TaskStatus.completed", 0)),
        blocked=counts.get("blocked", counts.get("TaskStatus.blocked", 0)),
    )


def get_tasks_by_priority(db: Session) -> TasksByPriority:
    rows = db.query(Task.priority, func.count(Task.id)).group_by(Task.priority).all()
    counts = {str(r[0]): r[1] for r in rows}
    return TasksByPriority(
        high=counts.get("high", counts.get("TaskPriority.high", 0)),
        medium=counts.get("medium", counts.get("TaskPriority.medium", 0)),
        low=counts.get("low", counts.get("TaskPriority.low", 0)),
    )


# ---------------------------------------------------------------------------
# Project progress
# ---------------------------------------------------------------------------

def get_project_progress(db: Session) -> list[ProjectProgress]:
    now = _now()
    projects = db.query(Project).all()
    result = []

    for p in projects:
        tasks = db.query(Task).filter(Task.project_id == p.id).all()
        owner = db.query(User).filter(User.id == p.owner_id).first()

        total = len(tasks)
        completed = sum(1 for t in tasks if t.status == TaskStatus.completed)
        pending = sum(1 for t in tasks if t.status == TaskStatus.todo)
        in_progress = sum(1 for t in tasks if t.status == TaskStatus.in_progress)
        overdue = sum(
            1 for t in tasks
            if t.due_date and _is_overdue(t.due_date, now) and t.status != TaskStatus.completed
        )
        progress = round(completed / total * 100, 2) if total > 0 else 0.0

        result.append(ProjectProgress(
            project_id=p.id,
            project_name=p.name,
            owner=owner.name if owner else "Unknown",
            total_tasks=total,
            completed_tasks=completed,
            pending_tasks=pending,
            in_progress_tasks=in_progress,
            overdue_tasks=overdue,
            progress_pct=progress,
            is_active=p.is_active,
        ))

    return sorted(result, key=lambda r: r.project_name)


# ---------------------------------------------------------------------------
# Developer productivity
# ---------------------------------------------------------------------------

def get_user_productivity(db: Session) -> list[UserProductivity]:
    now = _now()
    users = db.query(User).all()
    result = []

    for u in users:
        tasks = db.query(Task).filter(Task.assignee_id == u.id).all()

        assigned = len(tasks)
        done = sum(1 for t in tasks if t.status == TaskStatus.completed)
        with_due = sum(1 for t in tasks if t.due_date is not None)
        on_time = sum(
            1 for t in tasks
            if t.status == TaskStatus.completed
            and t.due_date is not None
            and t.completed_at is not None
            and t.completed_at <= t.due_date
        )
        overdue = sum(
            1 for t in tasks
            if t.due_date and _is_overdue(t.due_date, now) and t.status != TaskStatus.completed
        )

        # avg completion time in hours
        deltas = []
        for t in tasks:
            if t.status == TaskStatus.completed and t.started_at and t.completed_at:
                delta = t.completed_at - t.started_at
                deltas.append(delta.total_seconds() / 3600.0)
        avg_hours = round(sum(deltas) / len(deltas), 2) if deltas else None

        rate = round(done / assigned * 100, 2) if assigned > 0 else 0.0
        score = _productivity_score(assigned, done, with_due, on_time, avg_hours, overdue)

        result.append(UserProductivity(
            user_id=u.id,
            developer=u.name,
            email=u.email,
            assigned_tasks=assigned,
            completed_tasks=done,
            completion_rate=rate,
            avg_completion_time_hours=avg_hours,
            overdue_tasks=overdue,
            productivity_score=score,
        ))

    return sorted(result, key=lambda r: r.developer)


# ---------------------------------------------------------------------------
# Recent activity
# ---------------------------------------------------------------------------

def get_recent_activity(db: Session, page: int = 1, page_size: int = 20) -> PaginatedActivity:
    offset = (page - 1) * page_size
    total = db.query(func.count(ActivityLog.id)).scalar() or 0

    logs = (
        db.query(ActivityLog)
        .order_by(ActivityLog.created_at.desc())
        .offset(offset)
        .limit(page_size)
        .all()
    )

    items = []
    for log in logs:
        user = db.query(User).filter(User.id == log.user_id).first() if log.user_id else None
        project = db.query(Project).filter(Project.id == log.project_id).first() if log.project_id else None
        task = db.query(Task).filter(Task.id == log.task_id).first() if log.task_id else None

        items.append(ActivityItem(
            id=log.id,
            activity_type=str(log.activity_type),
            description=log.description,
            user_name=user.name if user else None,
            project_name=project.name if project else None,
            task_title=task.title if task else None,
            created_at=log.created_at,
        ))

    return PaginatedActivity(items=items, total=total, page=page, page_size=page_size)


# ---------------------------------------------------------------------------
# Upcoming deadlines
# ---------------------------------------------------------------------------

def get_upcoming_deadlines(db: Session, days_ahead: int = 14) -> UpcomingDeadlines:
    now = _now()

    tasks = (
        db.query(Task)
        .filter(
            Task.status != TaskStatus.completed,
            Task.due_date.isnot(None),
        )
        .order_by(Task.due_date.asc())
        .all()
    )

    upcoming = []
    overdue = []

    for t in tasks:
        due = t.due_date
        # Normalise to comparable datetime
        if due and due.tzinfo is None:
            due_aware = due.replace(tzinfo=timezone.utc)
        else:
            due_aware = due

        delta = due_aware - now
        days = delta.days
        is_overdue = days < 0

        project = db.query(Project).filter(Project.id == t.project_id).first()
        assignee = db.query(User).filter(User.id == t.assignee_id).first() if t.assignee_id else None

        item = DeadlineTask(
            task_id=t.id,
            task_title=t.title,
            project_name=project.name if project else "Unknown",
            developer=assignee.name if assignee else None,
            priority=str(t.priority),
            due_date=due,
            days_remaining=days,
            is_overdue=is_overdue,
        )
        if is_overdue:
            overdue.append(item)
        else:
            upcoming.append(item)

    return UpcomingDeadlines(upcoming=upcoming, overdue=overdue)
