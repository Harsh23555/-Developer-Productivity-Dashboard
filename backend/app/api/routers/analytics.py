from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.schemas.response import APIResponse
from app.services.analytics_service import AnalyticsService
from app.models.models import User

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/overview", response_model=APIResponse[dict])
def get_analytics_overview(
    days: int = Query(30, ge=1, le=365),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user)
):
    data = AnalyticsService.get_analytics_overview(db, days)
    return APIResponse(success=True, message="Analytics overview fetched successfully", data=data)
