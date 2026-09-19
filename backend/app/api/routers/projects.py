from typing import Optional, List
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.schemas.project import ProjectCreate, ProjectUpdate, ProjectStatusPatch, ProjectResponse, PaginatedProjects
from app.schemas.task import TaskResponse
from app.schemas.response import APIResponse
from app.services.project_service import ProjectService
from app.models.models import User

router = APIRouter(prefix="/api/projects", tags=["Projects"])


@router.get("", response_model=APIResponse[PaginatedProjects])
def get_projects(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    status: Optional[str] = None,
    owner_id: Optional[int] = None,
    is_active: Optional[bool] = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user)
):
    items, total = ProjectService.get_projects(db, page, limit, search, status, owner_id, is_active)
    total_pages = (total + limit - 1) // limit if total > 0 else 1
    paginated = PaginatedProjects(
        items=items,
        total=total,
        page=page,
        limit=limit,
        total_pages=total_pages
    )
    return APIResponse(success=True, message="Projects fetched successfully", data=paginated)


@router.get("/{project_id}", response_model=APIResponse[ProjectResponse])
def get_project_by_id(
    project_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user)
):
    project = ProjectService.get_project_by_id(db, project_id)
    return APIResponse(success=True, message="Project fetched successfully", data=project)


@router.post("", response_model=APIResponse[ProjectResponse], status_code=status.HTTP_201_CREATED)
def create_project(
    req: ProjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = ProjectService.create_project(db, req, current_user.id)
    full_project = ProjectService.get_project_by_id(db, project.id)
    return APIResponse(success=True, message="Project created successfully", data=full_project)


@router.put("/{project_id}", response_model=APIResponse[ProjectResponse])
def update_project(
    project_id: int,
    req: ProjectUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = ProjectService.update_project(db, project_id, req, current_user.id)
    full_project = ProjectService.get_project_by_id(db, project.id)
    return APIResponse(success=True, message="Project updated successfully", data=full_project)


@router.patch("/{project_id}/status", response_model=APIResponse[ProjectResponse])
def patch_project_status(
    project_id: int,
    req: ProjectStatusPatch,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = ProjectService.patch_status(db, project_id, req, current_user.id)
    full_project = ProjectService.get_project_by_id(db, project.id)
    return APIResponse(success=True, message="Project status updated successfully", data=full_project)


@router.delete("/{project_id}", response_model=APIResponse[dict])
def delete_project(
    project_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "manager"))
):
    ProjectService.delete_project(db, project_id)
    return APIResponse(success=True, message="Project deleted successfully", data={"id": project_id})


@router.get("/{project_id}/tasks", response_model=APIResponse[List[TaskResponse]])
def get_project_tasks(
    project_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user)
):
    tasks = ProjectService.get_project_tasks(db, project_id)
    return APIResponse(success=True, message="Project tasks fetched successfully", data=tasks)
