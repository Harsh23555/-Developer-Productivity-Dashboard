from typing import Dict, Any, List, Optional
from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models.models import Task, TaskStatus, Project, User, ActivityLog
from app.services.dashboard_service import _productivity_score, _avg_completion_hours


class AnalyticsService:
    @staticmethod
    def get_analytics_overview(db: Session, days: int = 30) -> Dict[str, Any]:
        now = datetime.now(timezone.utc)
        start_date = now - timedelta(days=days)

        total_users = db.query(User).filter(User.is_active == True).count()
        total_projects = db.query(Project).filter(Project.is_active == True).count()
        total_tasks = db.query(Task).count()

        completed_tasks = db.query(Task).filter(Task.status == TaskStatus.completed).count()
        in_progress_tasks = db.query(Task).filter(Task.status == TaskStatus.in_progress).count()
        blocked_tasks = db.query(Task).filter(Task.status == TaskStatus.blocked).count()
        todo_tasks = db.query(Task).filter(Task.status == TaskStatus.todo).count()

        overdue_tasks = db.query(Task).filter(Task.status != TaskStatus.completed, Task.due_date < now).count()

        completion_rate = round((completed_tasks / total_tasks * 100), 1) if total_tasks > 0 else 0.0

        tasks_with_due = db.query(func.count(Task.id)).filter(Task.due_date.isnot(None)).scalar() or 0
        completed_on_time = db.query(func.count(Task.id)).filter(
            Task.status == TaskStatus.completed,
            Task.due_date.isnot(None),
            Task.completed_at <= Task.due_date,
        ).scalar() or 0

        avg_hours = _avg_completion_hours(db)
        overall_score = _productivity_score(
            total_tasks, completed_tasks, tasks_with_due,
            completed_on_time, avg_hours, overdue_tasks
        )

        # Workload distribution per user
        users = db.query(User).all()
        workload = []
        for u in users:
            assigned = db.query(Task).filter(Task.assignee_id == u.id).count()
            u_completed = db.query(Task).filter(Task.assignee_id == u.id, Task.status == TaskStatus.completed).count()
            u_due = db.query(func.count(Task.id)).filter(Task.assignee_id == u.id, Task.due_date.isnot(None)).scalar() or 0
            u_ontime = db.query(func.count(Task.id)).filter(
                Task.assignee_id == u.id,
                Task.status == TaskStatus.completed,
                Task.due_date.isnot(None),
                Task.completed_at <= Task.due_date,
            ).scalar() or 0
            u_overdue = db.query(func.count(Task.id)).filter(
                Task.assignee_id == u.id,
                Task.due_date < now,
                Task.status != TaskStatus.completed,
            ).scalar() or 0

            u_score = _productivity_score(assigned, u_completed, u_due, u_ontime, avg_hours, u_overdue)
            workload.append({
                "user_id": u.id,
                "user_name": u.name,
                "role": str(u.role),
                "assigned_tasks": assigned,
                "completed_tasks": u_completed,
                "score": u_score,
            })

        return {
            "summary": {
                "total_users": total_users,
                "total_projects": total_projects,
                "total_tasks": total_tasks,
                "completed_tasks": completed_tasks,
                "in_progress_tasks": in_progress_tasks,
                "blocked_tasks": blocked_tasks,
                "todo_tasks": todo_tasks,
                "overdue_tasks": overdue_tasks,
                "completion_rate": completion_rate,
                "average_productivity_score": overall_score,
            },
            "workload_distribution": workload,
        }

