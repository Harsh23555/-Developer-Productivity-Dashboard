from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, ConfigDict
from app.models.models import ProjectStatus
from app.schemas.user import UserResponse


class ProjectBase(BaseModel):
    name: str
    description: Optional[str] = None
    status: ProjectStatus = ProjectStatus.ACTIVE
    start_date: Optional[datetime] = None
    deadline: Optional[datetime] = None


class ProjectCreate(ProjectBase):
    owner_id: Optional[int] = None


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    status: Optional[ProjectStatus] = None
    is_active: Optional[bool] = None
    owner_id: Optional[int] = None
    start_date: Optional[datetime] = None
    deadline: Optional[datetime] = None


class ProjectStatusPatch(BaseModel):
    status: ProjectStatus


class ProjectResponse(ProjectBase):
    id: int
    owner_id: int
    is_active: bool
    created_at: datetime
    completed_at: Optional[datetime] = None
    owner: Optional[UserResponse] = None
    task_count: Optional[int] = 0
    completed_task_count: Optional[int] = 0
    progress_percentage: Optional[float] = 0.0

    model_config = ConfigDict(from_attributes=True)


class PaginatedProjects(BaseModel):
    items: List[ProjectResponse]
    total: int
    page: int
    limit: int
    total_pages: int
