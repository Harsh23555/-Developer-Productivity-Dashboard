from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.schemas.response import APIResponse
from app.schemas.ai import (
    AIProjectRequest, AIProjectResponse,
    AITaskBreakdownRequest, AITaskBreakdownResponse,
    AITaskDescriptionRequest, AITaskDescriptionResponse,
    AIPriorityRequest, AIPriorityResponse,
    AIProjectSummaryRequest, AIProjectSummaryResponse,
    AIProductivityInsightsRequest, AIProductivityInsightsResponse,
)
from app.services.ai_service import AIService
from app.models.models import User

router = APIRouter(prefix="/api/ai", tags=["AI Management"])


@router.post("/generate-project", response_model=APIResponse[AIProjectResponse])
def generate_project(
    req: AIProjectRequest,
    _: User = Depends(get_current_user)
):
    result = AIService.generate_project(req)
    return APIResponse(success=True, message="AI project plan generated successfully", data=result)


@router.post("/breakdown-task", response_model=APIResponse[AITaskBreakdownResponse])
def breakdown_task(
    req: AITaskBreakdownRequest,
    _: User = Depends(get_current_user)
):
    result = AIService.breakdown_task(req)
    return APIResponse(success=True, message="AI task breakdown generated successfully", data=result)


@router.post("/task-description", response_model=APIResponse[AITaskDescriptionResponse])
def generate_task_description(
    req: AITaskDescriptionRequest,
    _: User = Depends(get_current_user)
):
    result = AIService.generate_task_description(req)
    return APIResponse(success=True, message="AI task description generated successfully", data=result)


@router.post("/recommend-priority", response_model=APIResponse[AIPriorityResponse])
def recommend_priority(
    req: AIPriorityRequest,
    _: User = Depends(get_current_user)
):
    result = AIService.recommend_priority(req)
    return APIResponse(success=True, message="AI priority recommendation generated successfully", data=result)


@router.post("/project-summary", response_model=APIResponse[AIProjectSummaryResponse])
def project_summary(
    req: AIProjectSummaryRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user)
):
    result = AIService.summarize_project(db, req)
    return APIResponse(success=True, message="AI project summary generated successfully", data=result)


@router.post("/productivity-insights", response_model=APIResponse[AIProductivityInsightsResponse])
def productivity_insights(
    req: AIProductivityInsightsRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user)
):
    result = AIService.productivity_insights(db, req)
    return APIResponse(success=True, message="AI productivity insights generated successfully", data=result)


@router.post("/student-assistant")
def student_assistant(
    skills: str = "",
    goal: str = "Internship",
    _: User = Depends(get_current_user)
):
    result = AIService.student_career_assistant(skills, goal)
    return APIResponse(success=True, data=result, message="Student AI recommendations generated successfully")


