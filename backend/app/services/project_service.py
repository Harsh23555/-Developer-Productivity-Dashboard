from typing import Optional, List, Tuple
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from fastapi import HTTPException, status
from app.models.models import Project, Task, TaskStatus, ActivityLog, ActivityType
from app.schemas.project import ProjectCreate, ProjectUpdate, ProjectStatusPatch


class ProjectService:
    @staticmethod
    def get_projects(
        db: Session,
        page: int = 1,
        limit: int = 20,
        search: Optional[str] = None,
        status: Optional[str] = None,
        owner_id: Optional[int] = None,
        is_active: Optional[bool] = None,
    ) -> Tuple[List[dict], int]:
        query = db.query(Project)
        if search:
            query = query.filter(
                or_(
                    Project.name.ilike(f"%{search}%"),
                    Project.description.ilike(f"%{search}%"),
                )
            )
        if status:
            query = query.filter(Project.status == status)
        if owner_id:
            query = query.filter(Project.owner_id == owner_id)
        if is_active is not None:
            query = query.filter(Project.is_active == is_active)

        total = query.count()
        offset = (page - 1) * limit
        projects = query.order_by(Project.id.desc()).offset(offset).limit(limit).all()

        results = []
        for p in projects:
            tasks = db.query(Task).filter(Task.project_id == p.id).all()
            total_tasks = len(tasks)
            completed_tasks = len([t for t in tasks if t.status == TaskStatus.completed])
            progress = round((completed_tasks / total_tasks * 100), 1) if total_tasks > 0 else 0.0

            results.append({
                "id": p.id,
                "name": p.name,
                "description": p.description,
                "owner_id": p.owner_id,
                "status": p.status,
                "is_active": p.is_active,
                "start_date": p.start_date,
                "deadline": p.deadline,
                "created_at": p.created_at,
                "completed_at": p.completed_at,
                "owner": p.owner,
                "task_count": total_tasks,
                "completed_task_count": completed_tasks,
                "progress_percentage": progress,
            })

        return results, total

    @staticmethod
    def get_project_by_id(db: Session, project_id: int) -> dict:
        p = db.query(Project).filter(Project.id == project_id).first()
        if not p:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Project with ID {project_id} not found",
            )
        tasks = db.query(Task).filter(Task.project_id == p.id).all()
        total_tasks = len(tasks)
        completed_tasks = len([t for t in tasks if t.status == TaskStatus.completed])
        progress = round((completed_tasks / total_tasks * 100), 1) if total_tasks > 0 else 0.0

        return {
            "id": p.id,
            "name": p.name,
            "description": p.description,
            "owner_id": p.owner_id,
            "status": p.status,
            "is_active": p.is_active,
            "start_date": p.start_date,
            "deadline": p.deadline,
            "created_at": p.created_at,
            "completed_at": p.completed_at,
            "owner": p.owner,
            "task_count": total_tasks,
            "completed_task_count": completed_tasks,
            "progress_percentage": progress,
        }

    @staticmethod
    def create_project(db: Session, req: ProjectCreate, current_user_id: int) -> Project:
        owner_id = req.owner_id or current_user_id
        p = Project(
            name=req.name,
            description=req.description,
            owner_id=owner_id,
            status=req.status,
            start_date=req.start_date,
            deadline=req.deadline,
            is_active=True,
        )
        db.add(p)
        db.commit()
        db.refresh(p)

        log = ActivityLog(
            user_id=owner_id,
            project_id=p.id,
            activity_type=ActivityType.project_created,
            description=f"Created project '{p.name}'",
        )
        db.add(log)
        db.commit()

        return p

    @staticmethod
    def update_project(db: Session, project_id: int, req: ProjectUpdate, current_user_id: int) -> Project:
        p = db.query(Project).filter(Project.id == project_id).first()
        if not p:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Project with ID {project_id} not found",
            )
        if req.name is not None:
            p.name = req.name
        if req.description is not None:
            p.description = req.description
        if req.status is not None:
            p.status = req.status
            if req.status == "completed" and not p.completed_at:
                p.completed_at = datetime.now(timezone.utc)
        if req.is_active is not None:
            p.is_active = req.is_active
        if req.owner_id is not None:
            p.owner_id = req.owner_id
        if req.start_date is not None:
            p.start_date = req.start_date
        if req.deadline is not None:
            p.deadline = req.deadline

        db.commit()
        db.refresh(p)

        log = ActivityLog(
            user_id=current_user_id,
            project_id=p.id,
            activity_type=ActivityType.project_updated,
            description=f"Updated project '{p.name}'",
        )
        db.add(log)
        db.commit()

        return p

    @staticmethod
    def patch_status(db: Session, project_id: int, req: ProjectStatusPatch, current_user_id: int) -> Project:
        p = db.query(Project).filter(Project.id == project_id).first()
        if not p:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Project with ID {project_id} not found",
            )
        p.status = req.status
        if req.status == "completed" and not p.completed_at:
            p.completed_at = datetime.now(timezone.utc)
            log_type = ActivityType.project_completed
        else:
            log_type = ActivityType.project_updated

        db.commit()
        db.refresh(p)

        log = ActivityLog(
            user_id=current_user_id,
            project_id=p.id,
            activity_type=log_type,
            description=f"Changed status of project '{p.name}' to {req.status}",
        )
        db.add(log)
        db.commit()

        return p

    @staticmethod
    def delete_project(db: Session, project_id: int) -> None:
        p = db.query(Project).filter(Project.id == project_id).first()
        if not p:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Project with ID {project_id} not found",
            )
        db.delete(p)
        db.commit()

    @staticmethod
    def get_project_tasks(db: Session, project_id: int) -> List[Task]:
        ProjectService.get_project_by_id(db, project_id)
        return db.query(Task).filter(Task.project_id == project_id).all()
