from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import authenticate_user, create_access_token
from app.services.student_service import StudentService
from app.schemas.student import StudentRegisterRequest, StudentLoginRequest
from app.schemas.response import APIResponse

router = APIRouter(prefix="/api/student/auth", tags=["Student Auth"])


@router.post("/register")
def register_student(req: StudentRegisterRequest, db: Session = Depends(get_db)):
    try:
        user, profile = StudentService.register_student(db, req)
        token = create_access_token({"sub": str(user.id), "email": user.email, "role": user.role})
        return APIResponse(
            success=True,
            data={
                "access_token": token,
                "token_type": "bearer",
                "user": {
                    "id": user.id,
                    "name": user.name,
                    "email": user.email,
                    "role": user.role,
                    "completion_percentage": profile.completion_percentage
                }
            },
            message="Student registered successfully"
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.post("/login")
def login_student(req: StudentLoginRequest, db: Session = Depends(get_db)):
    user = authenticate_user(db, req.email, req.password)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    
    token = create_access_token({"sub": str(user.id), "email": user.email, "role": user.role})
    profile = StudentService.get_student_profile(db, user.id)
    
    return APIResponse(
        success=True,
        data={
            "access_token": token,
            "token_type": "bearer",
            "user": {
                "id": user.id,
                "name": user.name,
                "email": user.email,
                "role": user.role,
                "completion_percentage": profile.completion_percentage
            }
        },
        message="Login successful"
    )
