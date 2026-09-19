from typing import Optional, List, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import or_
from fastapi import HTTPException, status
from app.models.models import User, Project, Task
from app.schemas.user import UserCreate, UserUpdate
from app.core.security import hash_password


class UserService:
    @staticmethod
    def get_users(
        db: Session,
        page: int = 1,
        limit: int = 20,
        search: Optional[str] = None,
        role: Optional[str] = None,
        is_active: Optional[bool] = None,
    ) -> Tuple[List[User], int]:
        query = db.query(User)
        if search:
            query = query.filter(
                or_(
                    User.name.ilike(f"%{search}%"),
                    User.email.ilike(f"%{search}%"),
                )
            )
        if role:
            query = query.filter(User.role == role)
        if is_active is not None:
            query = query.filter(User.is_active == is_active)

        total = query.count()
        offset = (page - 1) * limit
        items = query.order_by(User.id.asc()).offset(offset).limit(limit).all()
        return items, total

    @staticmethod
    def get_user_by_id(db: Session, user_id: int) -> User:
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"User with ID {user_id} not found",
            )
        return user

    @staticmethod
    def create_user(db: Session, req: UserCreate) -> User:
        existing = db.query(User).filter(User.email == req.email.lower()).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="User with this email already exists",
            )

        pwd_hash = hash_password(req.password) if req.password else None
        user = User(
            name=req.name,
            email=req.email.lower(),
            password_hash=pwd_hash,
            role=req.role,
            is_active=req.is_active,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        return user

    @staticmethod
    def update_user(db: Session, user_id: int, req: UserUpdate) -> User:
        user = UserService.get_user_by_id(db, user_id)
        if req.name is not None:
            user.name = req.name
        if req.email is not None:
            user.email = req.email.lower()
        if req.role is not None:
            user.role = req.role
        if req.is_active is not None:
            user.is_active = req.is_active
        if req.password:
            user.password_hash = hash_password(req.password)

        db.commit()
        db.refresh(user)
        return user

    @staticmethod
    def delete_user(db: Session, user_id: int) -> None:
        user = UserService.get_user_by_id(db, user_id)
        db.delete(user)
        db.commit()

    @staticmethod
    def get_user_tasks(db: Session, user_id: int) -> List[Task]:
        UserService.get_user_by_id(db, user_id)
        return db.query(Task).filter(Task.assignee_id == user_id).all()

    @staticmethod
    def get_user_projects(db: Session, user_id: int) -> List[Project]:
        UserService.get_user_by_id(db, user_id)
        return db.query(Project).filter(Project.owner_id == user_id).all()
