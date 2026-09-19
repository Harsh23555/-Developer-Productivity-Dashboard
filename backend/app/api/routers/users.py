from typing import Optional, List
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.schemas.user import UserCreate, UserUpdate, UserResponse, PaginatedUsers
from app.schemas.project import ProjectResponse
from app.schemas.task import TaskResponse
from app.schemas.response import APIResponse
from app.services.user_service import UserService
from app.models.models import User

router = APIRouter(prefix="/api/users", tags=["Users"])


@router.get("", response_model=APIResponse[PaginatedUsers])
def get_users(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    role: Optional[str] = None,
    is_active: Optional[bool] = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user)
):
    items, total = UserService.get_users(db, page, limit, search, role, is_active)
    total_pages = (total + limit - 1) // limit if total > 0 else 1
    paginated = PaginatedUsers(
        items=items,
        total=total,
        page=page,
        limit=limit,
        total_pages=total_pages
    )
    return APIResponse(success=True, message="Users fetched successfully", data=paginated)


@router.get("/{user_id}", response_model=APIResponse[UserResponse])
def get_user_by_id(
    user_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user)
):
    user = UserService.get_user_by_id(db, user_id)
    return APIResponse(success=True, message="User fetched successfully", data=user)


@router.post("", response_model=APIResponse[UserResponse], status_code=status.HTTP_201_CREATED)
def create_user(
    req: UserCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "manager"))
):
    user = UserService.create_user(db, req)
    return APIResponse(success=True, message="User created successfully", data=user)


@router.put("/{user_id}", response_model=APIResponse[UserResponse])
def update_user(
    user_id: int,
    req: UserUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "manager"))
):
    user = UserService.update_user(db, user_id, req)
    return APIResponse(success=True, message="User updated successfully", data=user)


@router.delete("/{user_id}", response_model=APIResponse[dict])
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin"))
):
    UserService.delete_user(db, user_id)
    return APIResponse(success=True, message="User deleted successfully", data={"id": user_id})


@router.get("/{user_id}/tasks", response_model=APIResponse[List[TaskResponse]])
def get_user_tasks(
    user_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user)
):
    tasks = UserService.get_user_tasks(db, user_id)
    return APIResponse(success=True, message="User tasks fetched successfully", data=tasks)


@router.get("/{user_id}/projects", response_model=APIResponse[List[ProjectResponse]])
def get_user_projects(
    user_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user)
):
    projects = UserService.get_user_projects(db, user_id)
    return APIResponse(success=True, message="User projects fetched successfully", data=projects)
