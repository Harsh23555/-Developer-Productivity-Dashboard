from typing import Optional, List, Tuple
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from fastapi import HTTPException, status
from app.models.models import Task, Project, User, TaskStatus, TaskPriority, ActivityLog, ActivityType
from app.schemas.task import TaskCreate, TaskUpdate, TaskStatusPatch, TaskAssignPatch


class TaskService:
    @staticmethod
    def get_tasks(
        db: Session,
        page: int = 1,
        limit: int = 20,
        search: Optional[str] = None,
        project_id: Optional[int] = None,
        assignee_id: Optional[int] = None,
        status_filter: Optional[str] = None,
        priority_filter: Optional[str] = None,
        is_overdue: Optional[bool] = None,
    ) -> Tuple[List[Task], int]:
        query = db.query(Task)
        if search:
            query = query.filter(
                or_(
                    Task.title.ilike(f"%{search}%"),
                    Task.description.ilike(f"%{search}%"),
                )
            )
        if project_id:
            query = query.filter(Task.project_id == project_id)
        if assignee_id:
            query = query.filter(Task.assignee_id == assignee_id)
        if status_filter:
            query = query.filter(Task.status == status_filter)
        if priority_filter:
            query = query.filter(Task.priority == priority_filter)
        if is_overdue is True:
            now = datetime.now(timezone.utc)
            query = query.filter(Task.status != TaskStatus.completed, Task.due_date < now)
        elif is_overdue is False:
            now = datetime.now(timezone.utc)
            query = query.filter(or_(Task.status == TaskStatus.completed, Task.due_date >= now, Task.due_date == None))

        total = query.count()
        offset = (page - 1) * limit
        items = query.order_by(Task.id.desc()).offset(offset).limit(limit).all()

        now = datetime.now(timezone.utc)
        for t in items:
            t.is_overdue = bool(t.due_date and t.due_date < now and t.status != TaskStatus.completed)

        return items, total

    @staticmethod
    def get_task_by_id(db: Session, task_id: int) -> Task:
        t = db.query(Task).filter(Task.id == task_id).first()
        if not t:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Task with ID {task_id} not found",
            )
        now = datetime.now(timezone.utc)
        t.is_overdue = bool(t.due_date and t.due_date < now and t.status != TaskStatus.completed)
        return t

    @staticmethod
    def create_task(db: Session, req: TaskCreate, current_user_id: int) -> Task:
        project = db.query(Project).filter(Project.id == req.project_id).first()
        if not project:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Project with ID {req.project_id} not found",
            )

        if req.assignee_id:
            assignee = db.query(User).filter(User.id == req.assignee_id).first()
            if not assignee:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Assignee user with ID {req.assignee_id} not found",
                )

        started = datetime.now(timezone.utc) if req.status == TaskStatus.in_progress else None
        completed = datetime.now(timezone.utc) if req.status == TaskStatus.completed else None

        task = Task(
            title=req.title,
            description=req.description,
            project_id=req.project_id,
            assignee_id=req.assignee_id,
            priority=req.priority,
            status=req.status,
            due_date=req.due_date,
            started_at=started,
            completed_at=completed,
        )
        db.add(task)
        db.commit()
        db.refresh(task)

        log = ActivityLog(
            user_id=current_user_id,
            project_id=task.project_id,
            task_id=task.id,
            activity_type=ActivityType.task_created,
            description=f"Created task '{task.title}'",
        )
        db.add(log)
        db.commit()

        return task

    @staticmethod
    def update_task(db: Session, task_id: int, req: TaskUpdate, current_user_id: int) -> Task:
        task = TaskService.get_task_by_id(db, task_id)

        old_status = task.status
        old_assignee = task.assignee_id

        if req.title is not None:
            task.title = req.title
        if req.description is not None:
            task.description = req.description
        if req.priority is not None:
            task.priority = req.priority
        if req.project_id is not None:
            task.project_id = req.project_id
        if req.due_date is not None:
            task.due_date = req.due_date

        if req.assignee_id is not None:
            task.assignee_id = req.assignee_id

        if req.status is not None and req.status != old_status:
            task.status = req.status
            now = datetime.now(timezone.utc)
            if req.status == TaskStatus.in_progress and not task.started_at:
                task.started_at = now
            elif req.status == TaskStatus.completed and not task.completed_at:
                task.completed_at = now

        db.commit()
        db.refresh(task)

        # Log appropriate activities
        if req.status is not None and req.status != old_status:
            activity_map = {
                TaskStatus.in_progress: ActivityType.task_started,
                TaskStatus.completed: ActivityType.task_completed,
                TaskStatus.blocked: ActivityType.task_blocked,
            }
            log_type = activity_map.get(req.status, ActivityType.task_updated)
            log = ActivityLog(
                user_id=current_user_id,
                project_id=task.project_id,
                task_id=task.id,
                activity_type=log_type,
                description=f"Updated status of task '{task.title}' to {req.status}",
            )
            db.add(log)
            db.commit()

        if req.assignee_id is not None and req.assignee_id != old_assignee:
            log = ActivityLog(
                user_id=current_user_id,
                project_id=task.project_id,
                task_id=task.id,
                activity_type=ActivityType.task_assigned,
                description=f"Assigned task '{task.title}' to user {req.assignee_id}",
            )
            db.add(log)
            db.commit()

        return task

    @staticmethod
    def patch_status(db: Session, task_id: int, req: TaskStatusPatch, current_user_id: int) -> Task:
        task = TaskService.get_task_by_id(db, task_id)
        task.status = req.status
        now = datetime.now(timezone.utc)

        if req.status == TaskStatus.in_progress and not task.started_at:
            task.started_at = now
        elif req.status == TaskStatus.completed and not task.completed_at:
            task.completed_at = now

        db.commit()
        db.refresh(task)

        activity_map = {
            TaskStatus.in_progress: ActivityType.task_started,
            TaskStatus.completed: ActivityType.task_completed,
            TaskStatus.blocked: ActivityType.task_blocked,
        }
        log_type = activity_map.get(req.status, ActivityType.task_updated)
        log = ActivityLog(
            user_id=current_user_id,
            project_id=task.project_id,
            task_id=task.id,
            activity_type=log_type,
            description=f"Task '{task.title}' status changed to {req.status}",
        )
        db.add(log)
        db.commit()

        return task

    @staticmethod
    def patch_assign(db: Session, task_id: int, req: TaskAssignPatch, current_user_id: int) -> Task:
        task = TaskService.get_task_by_id(db, task_id)
        task.assignee_id = req.assignee_id
        db.commit()
        db.refresh(task)

        log = ActivityLog(
            user_id=current_user_id,
            project_id=task.project_id,
            task_id=task.id,
            activity_type=ActivityType.task_assigned,
            description=f"Task '{task.title}' assigned to user {req.assignee_id}",
        )
        db.add(log)
        db.commit()

        return task

    @staticmethod
    def delete_task(db: Session, task_id: int) -> None:
        t = TaskService.get_task_by_id(db, task_id)
        db.delete(t)
        db.commit()

    @staticmethod
    def get_overdue_tasks(db: Session) -> List[Task]:
        now = datetime.now(timezone.utc)
        return db.query(Task).filter(Task.status != TaskStatus.completed, Task.due_date < now).all()

    @staticmethod
    def get_upcoming_tasks(db: Session) -> List[Task]:
        now = datetime.now(timezone.utc)
        return db.query(Task).filter(Task.status != TaskStatus.completed, Task.due_date >= now).all()
