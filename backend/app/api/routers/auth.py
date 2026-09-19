from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.schemas.auth import UserRegister, UserLogin, TokenResponse
from app.schemas.response import APIResponse
from app.schemas.user import UserResponse
from app.services.auth_service import AuthService
from app.models.models import User

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=APIResponse[dict], status_code=status.HTTP_201_CREATED)
def register(req: UserRegister, db: Session = Depends(get_db)):
    result = AuthService.register(db, req)
    return APIResponse(
        success=True,
        message="User registered successfully",
        data=result
    )


@router.post("/login", response_model=APIResponse[dict])
def login(req: UserLogin, db: Session = Depends(get_db)):
    result = AuthService.login(db, req)
    return APIResponse(
        success=True,
        message="Login successful",
        data=result
    )


@router.get("/me", response_model=APIResponse[UserResponse])
def get_me(current_user: User = Depends(get_current_user)):
    return APIResponse(
        success=True,
        message="Current user fetched successfully",
        data=current_user
    )
