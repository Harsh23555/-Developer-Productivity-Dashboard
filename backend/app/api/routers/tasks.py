from typing import Optional, List
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.schemas.task import (
    TaskCreate, TaskUpdate, TaskStatusPatch, TaskAssignPatch,
    TaskResponse, PaginatedTasks
)
from app.schemas.response import APIResponse
from app.services.task_service import TaskService
from app.models.models import User

router = APIRouter(prefix="/api/tasks", tags=["Tasks"])


@router.get("", response_model=APIResponse[PaginatedTasks])
def get_tasks(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    project_id: Optional[int] = None,
    assignee_id: Optional[int] = None,
    status: Optional[str] = None,
    priority: Optional[str] = None,
    is_overdue: Optional[bool] = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user)
):
    items, total = TaskService.get_tasks(
        db, page, limit, search, project_id, assignee_id, status, priority, is_overdue
    )
    total_pages = (total + limit - 1) // limit if total > 0 else 1
    paginated = PaginatedTasks(
        items=items,
        total=total,
        page=page,
        limit=limit,
        total_pages=total_pages
    )
    return APIResponse(success=True, message="Tasks fetched successfully", data=paginated)


@router.get("/overdue", response_model=APIResponse[List[TaskResponse]])
def get_overdue_tasks(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user)
):
    tasks = TaskService.get_overdue_tasks(db)
    return APIResponse(success=True, message="Overdue tasks fetched successfully", data=tasks)


@router.get("/upcoming", response_model=APIResponse[List[TaskResponse]])
def get_upcoming_tasks(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user)
):
    tasks = TaskService.get_upcoming_tasks(db)
    return APIResponse(success=True, message="Upcoming tasks fetched successfully", data=tasks)


@router.get("/{task_id}", response_model=APIResponse[TaskResponse])
def get_task_by_id(
    task_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user)
):
    task = TaskService.get_task_by_id(db, task_id)
    return APIResponse(success=True, message="Task fetched successfully", data=task)


@router.post("", response_model=APIResponse[TaskResponse], status_code=status.HTTP_201_CREATED)
def create_task(
    req: TaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    task = TaskService.create_task(db, req, current_user.id)
    return APIResponse(success=True, message="Task created successfully", data=task)


@router.put("/{task_id}", response_model=APIResponse[TaskResponse])
def update_task(
    task_id: int,
    req: TaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    task = TaskService.update_task(db, task_id, req, current_user.id)
    return APIResponse(success=True, message="Task updated successfully", data=task)


@router.patch("/{task_id}/status", response_model=APIResponse[TaskResponse])
def patch_task_status(
    task_id: int,
    req: TaskStatusPatch,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    task = TaskService.patch_status(db, task_id, req, current_user.id)
    return APIResponse(success=True, message="Task status updated successfully", data=task)


@router.patch("/{task_id}/assign", response_model=APIResponse[TaskResponse])
def patch_task_assign(
    task_id: int,
    req: TaskAssignPatch,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    task = TaskService.patch_assign(db, task_id, req, current_user.id)
    return APIResponse(success=True, message="Task assignment updated successfully", data=task)


@router.delete("/{task_id}", response_model=APIResponse[dict])
def delete_task(
    task_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user)
):
    TaskService.delete_task(db, task_id)
    return APIResponse(success=True, message="Task deleted successfully", data={"id": task_id})
