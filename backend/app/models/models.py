from sqlalchemy import (
    Column, Integer, String, Float, Text, Boolean,
    DateTime, ForeignKey, Enum as SAEnum, Index
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import enum
from app.core.database import Base


class UserRole(str, enum.Enum):
    ADMIN = "admin"
    MANAGER = "manager"
    DEVELOPER = "developer"
    STUDENT = "student"
    HR = "hr"
    MENTOR = "mentor"
    USER = "user"


class ProjectStatus(str, enum.Enum):
    PLANNING = "planning"
    ACTIVE = "active"
    COMPLETED = "completed"
    ARCHIVED = "archived"


class TaskStatus(str, enum.Enum):
    todo = "todo"
    in_progress = "in_progress"
    completed = "completed"
    blocked = "blocked"


class TaskPriority(str, enum.Enum):
    low = "low"
    medium = "medium"
    high = "high"
    critical = "critical"


class ActivityType(str, enum.Enum):
    user_created = "user_created"
    project_created = "project_created"
    project_updated = "project_updated"
    project_completed = "project_completed"
    task_created = "task_created"
    task_assigned = "task_assigned"
    task_started = "task_started"
    task_updated = "task_updated"
    task_completed = "task_completed"
    task_blocked = "task_blocked"
    application_submitted = "application_submitted"
    application_updated = "application_updated"
    submission_created = "submission_created"
    submission_reviewed = "submission_reviewed"


class ApplicationStatus(str, enum.Enum):
    APPLIED = "applied"
    UNDER_REVIEW = "under_review"
    SHORTLISTED = "shortlisted"
    INTERVIEW_SCHEDULED = "interview_scheduled"
    SELECTED = "selected"
    HIRED = "hired"
    REJECTED = "rejected"
    WITHDRAWN = "withdrawn"


class InternshipStatus(str, enum.Enum):
    NOT_STARTED = "not_started"
    ACTIVE = "active"
    ON_HOLD = "on_hold"
    COMPLETED = "completed"
    TERMINATED = "terminated"


class SubmissionStatus(str, enum.Enum):
    DRAFT = "draft"
    SUBMITTED = "submitted"
    UNDER_REVIEW = "under_review"
    REVISION_REQUIRED = "revision_required"
    APPROVED = "approved"
    REJECTED = "rejected"


class OpportunityType(str, enum.Enum):
    INTERNSHIP = "internship"
    PROJECT = "project"
    JOB = "job"
    HACKATHON = "hackathon"
    TRAINING = "training"
    MENTORSHIP = "mentorship"


class WorkMode(str, enum.Enum):
    REMOTE = "remote"
    ONSITE = "onsite"
    HYBRID = "hybrid"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=True)
    role = Column(String(50), default=UserRole.DEVELOPER, nullable=False)
    organization = Column(String(255), nullable=True, default="DevPulse Tech")
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    projects = relationship("Project", back_populates="owner")
    tasks = relationship("Task", back_populates="assignee")
    activity_logs = relationship("ActivityLog", back_populates="user")
    student_profile = relationship("StudentProfile", back_populates="user", uselist=False)
    applications = relationship("Application", back_populates="student")
    internships = relationship("Internship", back_populates="student", foreign_keys="[Internship.student_id]")
    submissions = relationship("ProjectSubmission", back_populates="student")
    certificates = relationship("Certificate", back_populates="student")
    notifications = relationship("Notification", back_populates="user")


class StudentProfile(Base):
    __tablename__ = "student_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    phone = Column(String(50), nullable=True)
    college = Column(String(255), nullable=True)
    course = Column(String(255), nullable=True)
    graduation_year = Column(Integer, nullable=True)
    experience_level = Column(String(50), default="fresher")
    preferred_tech = Column(String(255), nullable=True)
    skills = Column(Text, nullable=True)
    resume_url = Column(String(500), nullable=True)
    github_url = Column(String(500), nullable=True)
    portfolio_url = Column(String(500), nullable=True)
    bio = Column(Text, nullable=True)
    completion_percentage = Column(Integer, default=50)

    user = relationship("User", back_populates="student_profile")


class Opportunity(Base):
    __tablename__ = "opportunities"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False, index=True)
    organization = Column(String(255), nullable=False)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    type = Column(SAEnum(OpportunityType), default=OpportunityType.INTERNSHIP, nullable=False)
    location = Column(String(255), nullable=True)
    work_mode = Column(SAEnum(WorkMode), default=WorkMode.REMOTE, nullable=False)
    stipend = Column(String(100), nullable=True)
    duration = Column(String(100), nullable=True)
    deadline = Column(DateTime(timezone=True), nullable=True)
    skills_required = Column(Text, nullable=True)
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    applications = relationship("Application", back_populates="opportunity")
    creator = relationship("User", foreign_keys=[created_by])


class Application(Base):
    __tablename__ = "applications"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    opportunity_id = Column(Integer, ForeignKey("opportunities.id"), nullable=False, index=True)
    status = Column(SAEnum(ApplicationStatus), default=ApplicationStatus.APPLIED, nullable=False, index=True)
    cover_note = Column(Text, nullable=True)
    feedback = Column(Text, nullable=True)
    interview_time = Column(DateTime(timezone=True), nullable=True)
    applied_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    student = relationship("User", back_populates="applications")
    opportunity = relationship("Opportunity", back_populates="applications")


class Internship(Base):
    __tablename__ = "internships"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    opportunity_id = Column(Integer, ForeignKey("opportunities.id"), nullable=True, index=True)
    title = Column(String(255), nullable=False)
    mentor_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    status = Column(SAEnum(InternshipStatus), default=InternshipStatus.ACTIVE, nullable=False, index=True)
    start_date = Column(DateTime(timezone=True), server_default=func.now())
    end_date = Column(DateTime(timezone=True), nullable=True)
    progress_percentage = Column(Float, default=0.0)

    student = relationship("User", foreign_keys=[student_id], back_populates="internships")
    mentor = relationship("User", foreign_keys=[mentor_id])
    opportunity = relationship("Opportunity")
    certificates = relationship("Certificate", back_populates="internship")


class ProjectSubmission(Base):
    __tablename__ = "project_submissions"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    github_url = Column(String(500), nullable=True)
    live_demo_url = Column(String(500), nullable=True)
    tech_stack = Column(String(255), nullable=True)
    status = Column(SAEnum(SubmissionStatus), default=SubmissionStatus.SUBMITTED, nullable=False, index=True)
    mentor_feedback = Column(Text, nullable=True)
    submitted_at = Column(DateTime(timezone=True), server_default=func.now())
    reviewed_at = Column(DateTime(timezone=True), nullable=True)

    student = relationship("User", back_populates="submissions")
    project = relationship("Project")


class Certificate(Base):
    __tablename__ = "certificates"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    internship_id = Column(Integer, ForeignKey("internships.id"), nullable=False)
    certificate_code = Column(String(100), unique=True, nullable=False, index=True)
    title = Column(String(255), nullable=False)
    issue_date = Column(DateTime(timezone=True), server_default=func.now())
    pdf_url = Column(String(500), nullable=True)

    student = relationship("User", back_populates="certificates")
    internship = relationship("Internship", back_populates="certificates")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    notification_type = Column(String(50), default="general")
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="notifications")


class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    status = Column(String(50), default=ProjectStatus.ACTIVE, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    start_date = Column(DateTime(timezone=True), nullable=True)
    deadline = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    completed_at = Column(DateTime(timezone=True), nullable=True)
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    owner = relationship("User", back_populates="projects")
    tasks = relationship("Task", back_populates="project")
    activity_logs = relationship("ActivityLog", back_populates="project")


class Task(Base):
    __tablename__ = "tasks"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    status = Column(SAEnum(TaskStatus), default=TaskStatus.todo, nullable=False, index=True)
    priority = Column(SAEnum(TaskPriority), default=TaskPriority.medium, nullable=False, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False, index=True)
    assignee_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    due_date = Column(DateTime(timezone=True), nullable=True)
    started_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    project = relationship("Project", back_populates="tasks")
    assignee = relationship("User", back_populates="tasks")
    activity_logs = relationship("ActivityLog", back_populates="task")


class ActivityLog(Base):
    __tablename__ = "activity_logs"

    id = Column(Integer, primary_key=True, index=True)
    activity_type = Column(SAEnum(ActivityType), default=ActivityType.user_created, nullable=False, index=True)
    action = Column(Text, nullable=True)
    description = Column(Text, nullable=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=True, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id"), nullable=True, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)

    user = relationship("User", back_populates="activity_logs")
    project = relationship("Project", back_populates="activity_logs")
    task = relationship("Task", back_populates="activity_logs")
