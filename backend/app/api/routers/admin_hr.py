from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.core.database import get_db
from app.core.security import get_current_user, require_roles, hash_password, create_access_token
from app.models.models import User, UserRole, Opportunity, Application, Internship, ActivityLog
from app.schemas.response import APIResponse


router = APIRouter(prefix="/api/admin/hr", tags=["Admin HR Management"])


class HRCreateRequest(BaseModel):
    name: str
    email: EmailStr
    password: str
    organization: Optional[str] = "DevPulse Tech"


class HRUpdateRequest(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    organization: Optional[str] = None
    is_active: Optional[bool] = None
    new_password: Optional[str] = None


@router.get("", response_model=APIResponse[dict])
def list_hr_accounts(
    current_user: User = Depends(require_roles([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """List all HR / Recruiter accounts with full recruitment metrics."""
    hr_users = db.query(User).filter(User.role == UserRole.HR).all()

    hr_list = []
    for hr in hr_users:
        # Calculate recruitment metrics
        opp_count = db.query(func.count(Opportunity.id)).filter(Opportunity.created_by == hr.id).scalar() or 0
        
        # Get opp ids created by this HR
        opp_ids = [o.id for o in db.query(Opportunity.id).filter(Opportunity.created_by == hr.id).all()]
        
        apps_count = 0
        shortlisted_count = 0
        interviews_count = 0
        hired_count = 0
        
        if opp_ids:
            apps_count = db.query(func.count(Application.id)).filter(Application.opportunity_id.in_(opp_ids)).scalar() or 0
            shortlisted_count = db.query(func.count(Application.id)).filter(
                Application.opportunity_id.in_(opp_ids),
                func.cast(Application.status, func.text()).ilike("%shortlisted%")
            ).scalar() or 0
            interviews_count = db.query(func.count(Application.id)).filter(
                Application.opportunity_id.in_(opp_ids),
                func.cast(Application.status, func.text()).ilike("%interview%")
            ).scalar() or 0
            hired_count = db.query(func.count(Application.id)).filter(
                Application.opportunity_id.in_(opp_ids),
                func.cast(Application.status, func.text()).ilike("%hired%")
            ).scalar() or 0

        # Total internships
        internships_count = db.query(func.count(Internship.id)).scalar() or 0

        # Recent activity
        last_log = db.query(ActivityLog).filter(ActivityLog.user_id == hr.id).order_by(ActivityLog.created_at.desc()).first()
        recent_act = last_log.action if last_log else "Account active"

        hr_list.append({
            "id": hr.id,
            "name": hr.name,
            "email": hr.email,
            "role": hr.role.value if hasattr(hr.role, "value") else str(hr.role),
            "is_active": hr.is_active,
            "created_at": hr.created_at.isoformat() if hr.created_at else None,
            "organization": getattr(hr, "organization", "DevPulse Tech") or "DevPulse Tech",
            "metrics": {
                "opportunities_created": opp_count,
                "applications_received": apps_count,
                "candidates_shortlisted": shortlisted_count,
                "interviews_scheduled": interviews_count,
                "students_hired": hired_count,
                "active_internships": internships_count,
                "recent_activity": recent_act
            }
        })

    return APIResponse(
        success=True,
        message=f"Fetched {len(hr_list)} HR accounts",
        data={"items": hr_list, "total": len(hr_list)}
    )


@router.post("", response_model=APIResponse[dict], status_code=status.HTTP_201_CREATED)
def create_hr_account(
    req: HRCreateRequest,
    current_user: User = Depends(require_roles([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """Admin creates a new HR / Recruiter user account."""
    existing = db.query(User).filter(User.email == req.email.lower()).first()
    if existing:
        raise HTTPException(status_code=400, detail="User with this email already exists")

    hr_user = User(
        name=req.name,
        email=req.email.lower(),
        password_hash=hash_password(req.password),
        role=UserRole.HR,
        organization=req.organization or "DevPulse Tech",
        is_active=True
    )
    db.add(hr_user)
    db.commit()
    db.refresh(hr_user)

    # Audit log
    audit = ActivityLog(
        user_id=current_user.id,
        action=f"Created HR account for {hr_user.email} ({hr_user.name})"
    )
    db.add(audit)
    db.commit()

    return APIResponse(
        success=True,
        message=f"HR account for {hr_user.name} created successfully",
        data={
            "id": hr_user.id,
            "name": hr_user.name,
            "email": hr_user.email,
            "role": hr_user.role.value if hasattr(hr_user.role, 'value') else str(hr_user.role),
            "is_active": hr_user.is_active
        }
    )


@router.patch("/{hr_id}", response_model=APIResponse[dict])
def update_hr_account(
    hr_id: int,
    req: HRUpdateRequest,
    current_user: User = Depends(require_roles([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """Admin updates HR account details, toggle status, or reset password."""
    hr_user = db.query(User).filter(User.id == hr_id, User.role == UserRole.HR).first()
    if not hr_user:
        raise HTTPException(status_code=404, detail="HR account not found")

    if req.name is not None:
        hr_user.name = req.name
    if req.email is not None:
        hr_user.email = req.email.lower()
    if req.organization is not None:
        hr_user.organization = req.organization
    if req.is_active is not None:
        hr_user.is_active = req.is_active
    if req.new_password:
        hr_user.password_hash = hash_password(req.new_password)

    db.commit()
    db.refresh(hr_user)

    # Audit log
    audit = ActivityLog(
        user_id=current_user.id,
        action=f"Updated HR account #{hr_user.id} ({hr_user.email})"
    )
    db.add(audit)
    db.commit()

    return APIResponse(
        success=True,
        message=f"HR account #{hr_id} updated successfully",
        data={
            "id": hr_user.id,
            "name": hr_user.name,
            "email": hr_user.email,
            "is_active": hr_user.is_active
        }
    )


@router.post("/{hr_id}/impersonate", response_model=APIResponse[dict])
def impersonate_hr_account(
    hr_id: int,
    current_user: User = Depends(require_roles([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """Admin securely generates an impersonation access token to open & view HR Portal as HR."""
    hr_user = db.query(User).filter(User.id == hr_id, User.role == UserRole.HR).first()
    if not hr_user:
        raise HTTPException(status_code=404, detail="HR account not found")

    if not hr_user.is_active:
        raise HTTPException(status_code=400, detail="Cannot impersonate an inactive HR account")

    hr_role_str = hr_user.role.value if hasattr(hr_user.role, 'value') else str(hr_user.role)
    # Generate token with impersonation metadata
    token = create_access_token({
        "sub": str(hr_user.id),
        "email": hr_user.email,
        "role": hr_role_str,
        "is_impersonated": True,
        "impersonated_by_id": current_user.id,
        "impersonated_by_email": current_user.email,
        "impersonated_by_name": current_user.name
    })

    # Log impersonation action
    audit = ActivityLog(
        user_id=current_user.id,
        action=f"Admin ({current_user.email}) entered HR Portal as HR #{hr_user.id} ({hr_user.email})"
    )
    db.add(audit)
    db.commit()

    return APIResponse(
        success=True,
        message=f"Impersonation token generated for HR {hr_user.name}",
        data={
            "access_token": token,
            "token_type": "bearer",
            "user": {
                "id": hr_user.id,
                "name": hr_user.name,
                "email": hr_user.email,
                "role": hr_role_str,
                "is_impersonated": True,
                "admin_info": {
                    "id": current_user.id,
                    "name": current_user.name,
                    "email": current_user.email
                }
            }
        }
    )


@router.get("/{hr_id}/activity", response_model=APIResponse[dict])
def get_hr_activity(
    hr_id: int,
    current_user: User = Depends(require_roles([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """Retrieve audit activity logs for a specific HR account."""
    logs = db.query(ActivityLog).filter(ActivityLog.user_id == hr_id).order_by(ActivityLog.created_at.desc()).limit(20).all()
    items = [{
        "id": l.id,
        "action": l.action,
        "created_at": l.created_at.isoformat() if l.created_at else None
    } for l in logs]

    return APIResponse(
        success=True,
        message=f"Fetched {len(items)} activity logs for HR #{hr_id}",
        data={"items": items, "total": len(items)}
    )
