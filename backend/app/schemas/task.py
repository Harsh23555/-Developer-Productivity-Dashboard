from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, ConfigDict
from app.models.models import TaskStatus, TaskPriority
from app.schemas.user import UserResponse


class TaskBase(BaseModel):
    title: str
    description: Optional[str] = None
    priority: TaskPriority = TaskPriority.medium
    status: TaskStatus = TaskStatus.todo
    due_date: Optional[datetime] = None


class TaskCreate(TaskBase):
    project_id: int
    assignee_id: Optional[int] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[TaskStatus] = None
    priority: Optional[TaskPriority] = None
    assignee_id: Optional[int] = None
    project_id: Optional[int] = None
    due_date: Optional[datetime] = None


class TaskStatusPatch(BaseModel):
    status: TaskStatus


class TaskAssignPatch(BaseModel):
    assignee_id: Optional[int] = None


class TaskResponse(TaskBase):
    id: int
    project_id: int
    assignee_id: Optional[int] = None
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: datetime
    assignee: Optional[UserResponse] = None
    is_overdue: Optional[bool] = False

    model_config = ConfigDict(from_attributes=True)


class PaginatedTasks(BaseModel):
    items: List[TaskResponse]
    total: int
    page: int
    limit: int
    total_pages: int
