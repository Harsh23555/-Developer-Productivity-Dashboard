from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models.models import (
    User, UserRole, StudentProfile, Opportunity, Application, ApplicationStatus,
    Internship, InternshipStatus, ProjectSubmission, SubmissionStatus,
    Certificate, Notification, Task, Project, ActivityLog, ActivityType
)
from app.services.dashboard_service import calculate_user_productivity
from app.core.security import hash_password
from datetime import datetime
import uuid


class StudentService:

    @staticmethod
    def register_student(db: Session, req) -> tuple[User, StudentProfile]:
        existing = db.query(User).filter(User.email == req.email).first()
        if existing:
            raise ValueError("User with this email already exists.")

        user = User(
            name=req.name,
            email=req.email,
            password_hash=hash_password(req.password),
            role=UserRole.STUDENT
        )

        db.add(user)
        db.flush()

        profile = StudentProfile(
            user_id=user.id,
            college=req.college,
            course=req.course,
            graduation_year=req.graduation_year,
            phone=req.phone,
            skills=req.skills,
            completion_percentage=65 if req.college and req.skills else 40
        )
        db.add(profile)
        db.commit()
        db.refresh(user)
        db.refresh(profile)
        return user, profile

    @staticmethod
    def get_student_profile(db: Session, student_id: int):
        profile = db.query(StudentProfile).filter(StudentProfile.user_id == student_id).first()
        if not profile:
            user = db.query(User).filter(User.id == student_id).first()
            if not user:
                raise ValueError("User not found")
            profile = StudentProfile(user_id=student_id, completion_percentage=30)
            db.add(profile)
            db.commit()
            db.refresh(profile)
        return profile

    @staticmethod
    def update_student_profile(db: Session, student_id: int, updates):
        profile = StudentService.get_student_profile(db, student_id)
        for field, value in updates.dict(exclude_unset=True).items():
            setattr(profile, field, value)
        
        # Recalculate profile completion pct
        filled = sum(1 for v in [profile.phone, profile.college, profile.course, profile.graduation_year, profile.skills, profile.resume_url, profile.github_url] if v)
        profile.completion_percentage = min(100, int((filled / 7.0) * 100))
        db.commit()
        db.refresh(profile)
        return profile

    @staticmethod
    def apply_opportunity(db: Session, student_id: int, opportunity_id: int, cover_note: str = None):
        existing = db.query(Application).filter(
            Application.student_id == student_id,
            Application.opportunity_id == opportunity_id
        ).first()
        if existing:
            raise ValueError("You have already applied for this opportunity.")

        app = Application(
            student_id=student_id,
            opportunity_id=opportunity_id,
            status=ApplicationStatus.APPLIED,
            cover_note=cover_note
        )
        db.add(app)

        log = ActivityLog(
            activity_type=ActivityType.application_submitted,
            description=f"Student applied for opportunity #{opportunity_id}",
            user_id=student_id
        )
        db.add(log)
        db.commit()
        db.refresh(app)
        return app

    @staticmethod
    def submit_project(db: Session, student_id: int, req):
        submission = ProjectSubmission(
            student_id=student_id,
            project_id=req.project_id,
            title=req.title,
            description=req.description,
            github_url=req.github_url,
            live_demo_url=req.live_demo_url,
            tech_stack=req.tech_stack,
            status=SubmissionStatus.SUBMITTED,
            submitted_at=datetime.utcnow()
        )
        db.add(submission)

        notif = Notification(
            user_id=student_id,
            title="Project Submitted",
            message=f"Your submission for '{req.title}' has been received and is under review.",
            notification_type="submission"
        )
        db.add(notif)

        db.commit()
        db.refresh(submission)
        return submission

    @staticmethod
    def get_student_dashboard(db: Session, student_id: int):
        total_opps = db.query(Opportunity).filter(Opportunity.is_active == True).count()
        apps = db.query(Application).filter(Application.student_id == student_id).all()
        applied_count = len(apps)
        shortlisted_count = sum(1 for a in apps if a.status in [ApplicationStatus.SHORTLISTED, ApplicationStatus.INTERVIEW_SCHEDULED, ApplicationStatus.SELECTED, ApplicationStatus.HIRED])
        interview_count = sum(1 for a in apps if a.status in [ApplicationStatus.INTERVIEW_SCHEDULED, ApplicationStatus.SELECTED, ApplicationStatus.HIRED])
        hired_count = sum(1 for a in apps if a.status == ApplicationStatus.HIRED)

        internships = db.query(Internship).filter(Internship.student_id == student_id).all()
        active_internships = sum(1 for i in internships if i.status == InternshipStatus.ACTIVE)
        completed_internships = sum(1 for i in internships if i.status == InternshipStatus.COMPLETED)

        submissions = db.query(ProjectSubmission).filter(ProjectSubmission.student_id == student_id).all()
        projects_submitted = len(submissions)
        projects_approved = sum(1 for s in submissions if s.status == SubmissionStatus.APPROVED)
        projects_pending_review = sum(1 for s in submissions if s.status == SubmissionStatus.SUBMITTED)

        tasks = db.query(Task).filter(Task.assignee_id == student_id).all()
        tasks_assigned = len(tasks)
        tasks_completed = sum(1 for t in tasks if t.status == "completed")
        tasks_pending = tasks_assigned - tasks_completed

        prod_score = calculate_user_productivity(db, student_id)
        profile = StudentService.get_student_profile(db, student_id)
        certs_count = db.query(Certificate).filter(Certificate.student_id == student_id).count()

        # Compute journey stage
        if certs_count > 0:
            stage = "Completed & Certified"
        elif projects_approved > 0 or completed_internships > 0:
            stage = "Project Approved"
        elif projects_submitted > 0:
            stage = "Project Submitted"
        elif active_internships > 0 or hired_count > 0:
            stage = "Hired / Active Internship"
        elif interview_count > 0:
            stage = "Interview Scheduled"
        elif shortlisted_count > 0:
            stage = "Shortlisted"
        elif applied_count > 0:
            stage = "Opportunity Applied"
        else:
            stage = "Registered & Building Profile"

        return {
            "total_opportunities": total_opps,
            "applied_opportunities": applied_count,
            "shortlisted_opportunities": shortlisted_count,
            "interview_scheduled": interview_count,
            "hired": hired_count,
            "active_internships": active_internships,
            "completed_internships": completed_internships,
            "projects_assigned": db.query(Project).count(),
            "projects_submitted": projects_submitted,
            "projects_approved": projects_approved,
            "projects_pending_review": projects_pending_review,
            "tasks_assigned": tasks_assigned,
            "tasks_completed": tasks_completed,
            "tasks_pending": tasks_pending,
            "productivity_score": prod_score,
            "profile_completion_pct": profile.completion_percentage,
            "certificates_count": certs_count,
            "journey_stage": stage
        }
