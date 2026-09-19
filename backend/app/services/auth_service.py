from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from app.models.models import User, UserRole, ActivityLog, ActivityType
from app.schemas.auth import UserRegister, UserLogin
from app.core.security import hash_password, verify_password, create_access_token


class AuthService:
    @staticmethod
    def register(db: Session, req: UserRegister) -> dict:
        existing = db.query(User).filter(User.email == req.email.lower()).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="User with this email already exists",
            )

        hashed = hash_password(req.password)
        user = User(
            name=req.name,
            email=req.email.lower(),
            password_hash=hashed,
            role=req.role or UserRole.DEVELOPER,
            is_active=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

        # Log activity
        log = ActivityLog(
            user_id=user.id,
            activity_type=ActivityType.user_created,
            description=f"User '{user.name}' registered with role {user.role}",
        )
        db.add(log)
        db.commit()

        token = create_access_token({"sub": str(user.id), "email": user.email, "role": str(user.role)})
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": {
                "id": user.id,
                "name": user.name,
                "email": user.email,
                "role": user.role,
                "is_active": user.is_active,
            },
        }

    @staticmethod
    def login(db: Session, req: UserLogin) -> dict:
        user = db.query(User).filter(User.email == req.email.lower()).first()
        if not user or not user.password_hash:
            # Fallback check or invalid credentials
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
            )

        if not verify_password(req.password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
            )

        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is inactive",
            )

        token = create_access_token({"sub": str(user.id), "email": user.email, "role": str(user.role)})
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": {
                "id": user.id,
                "name": user.name,
                "email": user.email,
                "role": user.role,
                "is_active": user.is_active,
            },
        }
