from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime


# ── Student Auth ──
class StudentRegisterRequest(BaseModel):
    name: str
    email: EmailStr
    password: str
    college: Optional[str] = None
    course: Optional[str] = None
    graduation_year: Optional[int] = None
    phone: Optional[str] = None
    skills: Optional[str] = None


class StudentLoginRequest(BaseModel):
    email: EmailStr
    password: str


# ── Profile ──
class StudentProfileResponse(BaseModel):
    id: int
    user_id: int
    name: str
    email: str
    phone: Optional[str]
    college: Optional[str]
    course: Optional[str]
    graduation_year: Optional[int]
    experience_level: Optional[str]
    preferred_tech: Optional[str]
    skills: Optional[str]
    resume_url: Optional[str]
    github_url: Optional[str]
    portfolio_url: Optional[str]
    bio: Optional[str]
    completion_percentage: int

    class Config:
        from_attributes = True


class StudentProfileUpdate(BaseModel):
    phone: Optional[str] = None
    college: Optional[str] = None
    course: Optional[str] = None
    graduation_year: Optional[int] = None
    experience_level: Optional[str] = None
    preferred_tech: Optional[str] = None
    skills: Optional[str] = None
    resume_url: Optional[str] = None
    github_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    bio: Optional[str] = None


# ── Opportunity ──
class OpportunityResponse(BaseModel):
    id: int
    title: str
    organization: str
    type: str
    location: Optional[str]
    work_mode: str
    stipend: Optional[str]
    duration: Optional[str]
    deadline: Optional[datetime]
    skills_required: Optional[str]
    description: Optional[str]
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


class OpportunityCreate(BaseModel):
    title: str
    organization: str
    type: str = "internship"
    location: Optional[str] = None
    work_mode: str = "remote"
    stipend: Optional[str] = None
    duration: Optional[str] = None
    deadline: Optional[datetime] = None
    skills_required: Optional[str] = None
    description: Optional[str] = None


# ── Application ──
class ApplyRequest(BaseModel):
    opportunity_id: int
    cover_note: Optional[str] = None


class ApplicationResponse(BaseModel):
    id: int
    student_id: int
    opportunity_id: int
    status: str
    cover_note: Optional[str]
    feedback: Optional[str]
    interview_time: Optional[datetime]
    applied_at: datetime
    opportunity_title: Optional[str] = None
    organization: Optional[str] = None

    class Config:
        from_attributes = True


# ── Project Submission ──
class SubmissionCreate(BaseModel):
    project_id: int
    title: str
    description: Optional[str] = None
    github_url: Optional[str] = None
    live_demo_url: Optional[str] = None
    tech_stack: Optional[str] = None


class SubmissionReviewRequest(BaseModel):
    status: str  # approved, revision_required, rejected
    mentor_feedback: Optional[str] = None


class SubmissionResponse(BaseModel):
    id: int
    student_id: int
    project_id: int
    title: str
    description: Optional[str]
    github_url: Optional[str]
    live_demo_url: Optional[str]
    tech_stack: Optional[str]
    status: str
    mentor_feedback: Optional[str]
    submitted_at: datetime
    reviewed_at: Optional[datetime]

    class Config:
        from_attributes = True


# ── Certificate ──
class CertificateResponse(BaseModel):
    id: int
    certificate_code: str
    title: str
    issue_date: datetime
    pdf_url: Optional[str]

    class Config:
        from_attributes = True


# ── Notification ──
class NotificationResponse(BaseModel):
    id: int
    title: str
    message: str
    is_read: bool
    notification_type: str
    created_at: datetime

    class Config:
        from_attributes = True


# ── Student Dashboard Metrics ──
class StudentDashboardResponse(BaseModel):
    total_opportunities: int
    applied_opportunities: int
    shortlisted_opportunities: int
    interview_scheduled: int
    hired: int
    active_internships: int
    completed_internships: int
    projects_assigned: int
    projects_submitted: int
    projects_approved: int
    projects_pending_review: int
    tasks_assigned: int
    tasks_completed: int
    tasks_pending: int
    productivity_score: float
    profile_completion_pct: int
    certificates_count: int
    journey_stage: str
