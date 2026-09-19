from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime, date


class DashboardSummary(BaseModel):
    total_users: int
    active_users: int
    total_projects: int
    active_projects: int
    total_tasks: int
    completed_tasks: int
    pending_tasks: int
    in_progress_tasks: int
    blocked_tasks: int
    overdue_tasks: int
    completion_rate: float
    productivity_score: int


class DailyProductivity(BaseModel):
    date: str
    tasks_created: int
    tasks_completed: int
    completion_rate: float


class ProductivityReport(BaseModel):
    period_start: Optional[str]
    period_end: Optional[str]
    daily: List[DailyProductivity]
    avg_completion_time_hours: Optional[float]
    overdue_tasks: int
    total_created: int
    total_completed: int


class TasksByStatus(BaseModel):
    todo: int
    in_progress: int
    completed: int
    blocked: int


class TasksByPriority(BaseModel):
    high: int
    medium: int
    low: int


class ProjectProgress(BaseModel):
    project_id: int
    project_name: str
    owner: str
    total_tasks: int
    completed_tasks: int
    pending_tasks: int
    in_progress_tasks: int
    overdue_tasks: int
    progress_pct: float
    is_active: bool


class UserProductivity(BaseModel):
    user_id: int
    developer: str
    email: str
    assigned_tasks: int
    completed_tasks: int
    completion_rate: float
    avg_completion_time_hours: Optional[float]
    overdue_tasks: int
    productivity_score: int


class ActivityItem(BaseModel):
    id: int
    activity_type: str
    description: Optional[str]
    user_name: Optional[str]
    project_name: Optional[str]
    task_title: Optional[str]
    created_at: datetime


class PaginatedActivity(BaseModel):
    items: List[ActivityItem]
    total: int
    page: int
    page_size: int


class DeadlineTask(BaseModel):
    task_id: int
    task_title: str
    project_name: str
    developer: Optional[str]
    priority: str
    due_date: datetime
    days_remaining: int
    is_overdue: bool


class UpcomingDeadlines(BaseModel):
    upcoming: List[DeadlineTask]
    overdue: List[DeadlineTask]
