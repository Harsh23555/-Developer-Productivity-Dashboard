from typing import Optional, List
from pydantic import BaseModel, Field


# 1. Project Generator
class AIProjectRequest(BaseModel):
    prompt: str = Field(..., description="Prompt describing the project e.g. Build an e-commerce platform")


class AIGeneratedTaskItem(BaseModel):
    title: str
    description: str
    priority: str = "medium"
    estimated_effort: str = "1-2 days"
    dependencies: List[str] = []


class AIProjectResponse(BaseModel):
    project_name: str
    project_description: str
    objectives: List[str]
    recommended_milestones: List[str]
    recommended_tasks: List[AIGeneratedTaskItem]


# 2. Task Breakdown
class AITaskBreakdownRequest(BaseModel):
    task_title: str
    project_context: Optional[str] = None


class AISubtaskItem(BaseModel):
    title: str
    description: str
    priority: str = "medium"
    estimated_effort: str = "4 hours"
    dependencies: List[str] = []
    acceptance_criteria: List[str] = []


class AITaskBreakdownResponse(BaseModel):
    parent_task: str
    subtasks: List[AISubtaskItem]


# 3. Task Description
class AITaskDescriptionRequest(BaseModel):
    title: str
    context: Optional[str] = None


class AITaskDescriptionResponse(BaseModel):
    title: str
    description: str
    acceptance_criteria: List[str]
    expected_result: str
    technical_notes: str
    testing_requirements: List[str]


# 4. Priority Recommendation
class AIPriorityRequest(BaseModel):
    task_title: str
    due_date: Optional[str] = None
    has_dependencies: bool = False
    is_blocking: bool = False
    workload: Optional[str] = None


class AIPriorityResponse(BaseModel):
    priority: str  # LOW, MEDIUM, HIGH, CRITICAL
    reason: str
    risk_level: str
    recommendation: str


# 5. Project Summary
class AIProjectSummaryRequest(BaseModel):
    project_id: int


class AIProjectSummaryResponse(BaseModel):
    project_id: int
    project_name: str
    project_health: str  # GOOD, AT_RISK, CRITICAL
    progress_percentage: float
    completed_tasks: int
    remaining_tasks: int
    overdue_tasks: int
    blocked_tasks: int
    key_risks: List[str]
    recommendations: List[str]


# 6. Productivity Insights
class AIProductivityInsightsRequest(BaseModel):
    user_id: Optional[int] = None
    timeframe: str = "this_week"


class AIProductivityInsightsResponse(BaseModel):
    productivity_trends: str
    bottlenecks: List[str]
    overdue_risks: List[str]
    workload_issues: List[str]
    recommendations: List[str]
    overall_health: str
