from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.encoders import jsonable_encoder
from sqlalchemy.orm import Session
from datetime import datetime
from typing import Optional, List
from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.models import (
    User, UserRole, StudentProfile, Opportunity, Application, ApplicationStatus,
    Internship, ProjectSubmission, SubmissionStatus, Certificate, Notification, Task, Project
)
from app.services.student_service import StudentService
from app.schemas.student import (
    StudentProfileUpdate, ApplyRequest, OpportunityCreate, SubmissionCreate, SubmissionReviewRequest
)
from app.schemas.response import APIResponse

router = APIRouter(prefix="/api", tags=["Student Platform"])


def _to_json_val(val):
    if hasattr(val, 'isoformat'):
        return val.isoformat()
    if hasattr(val, 'value'):
        return val.value
    return val


def opp_to_dict(o: Opportunity):
    return {
        "id": o.id,
        "title": o.title,
        "organization": o.organization,
        "type": _to_json_val(o.type),
        "location": o.location,
        "work_mode": _to_json_val(o.work_mode),
        "stipend": o.stipend,
        "duration": o.duration,
        "deadline": _to_json_val(o.deadline),
        "skills_required": o.skills_required,
        "description": o.description,
        "is_active": o.is_active,
        "created_at": _to_json_val(o.created_at)
    }


def app_to_dict(a: Application, opp: Optional[Opportunity] = None):
    return {
        "id": a.id,
        "student_id": a.student_id,
        "opportunity_id": a.opportunity_id,
        "status": _to_json_val(a.status),
        "cover_note": a.cover_note,
        "feedback": a.feedback,
        "interview_time": _to_json_val(a.interview_time),
        "applied_at": _to_json_val(a.applied_at),
        "opportunity_title": opp.title if opp else "Opportunity",
        "organization": opp.organization if opp else "Company"
    }


def profile_to_dict(profile: StudentProfile, current_user: User):
    return {
        "id": profile.id,
        "user_id": current_user.id,
        "name": current_user.name,
        "email": current_user.email,
        "phone": profile.phone,
        "college": profile.college,
        "course": profile.course,
        "graduation_year": profile.graduation_year,
        "experience_level": profile.experience_level,
        "preferred_tech": profile.preferred_tech,
        "skills": profile.skills,
        "resume_url": profile.resume_url,
        "github_url": profile.github_url,
        "portfolio_url": profile.portfolio_url,
        "bio": profile.bio,
        "completion_percentage": profile.completion_percentage
    }


# ── Profile ──
@router.get("/student/profile")
def get_profile(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = StudentService.get_student_profile(db, current_user.id)
    return APIResponse(success=True, data=profile_to_dict(profile, current_user))


@router.put("/student/profile")
def update_profile(req: StudentProfileUpdate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = StudentService.update_student_profile(db, current_user.id, req)
    return APIResponse(success=True, data=profile_to_dict(profile, current_user), message="Profile updated successfully")


# ── Dashboard ──
@router.get("/student/dashboard")
def get_dashboard(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    data = StudentService.get_student_dashboard(db, current_user.id)
    return APIResponse(success=True, data=data)


# ── Opportunities ──
@router.get("/opportunities")
def list_opportunities(
    q: Optional[str] = Query(None),
    type: Optional[str] = Query(None),
    work_mode: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    query = db.query(Opportunity).filter(Opportunity.is_active == True)
    if q:
        query = query.filter((Opportunity.title.ilike(f"%{q}%")) | (Opportunity.organization.ilike(f"%{q}%")) | (Opportunity.skills_required.ilike(f"%{q}%")))
    if type:
        query = query.filter(Opportunity.type == type)
    if work_mode:
        query = query.filter(Opportunity.work_mode == work_mode)
    
    items = [opp_to_dict(o) for o in query.order_by(Opportunity.created_at.desc()).all()]
    return APIResponse(success=True, data={"items": items, "total": len(items)})


@router.post("/opportunities", status_code=status.HTTP_201_CREATED)
def create_opportunity(
    req: OpportunityCreate,
    current_user: User = Depends(require_roles([UserRole.HR, UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    opp = Opportunity(**(req.model_dump() if hasattr(req, 'model_dump') else req.dict()))
    db.add(opp)
    db.commit()
    db.refresh(opp)
    return APIResponse(success=True, data=opp_to_dict(opp), message="Opportunity created successfully")


@router.get("/opportunities/{id}")
def get_opportunity(id: int, db: Session = Depends(get_db)):
    opp = db.query(Opportunity).filter(Opportunity.id == id).first()
    if not opp:
        raise HTTPException(status_code=404, detail="Opportunity not found")
    return APIResponse(success=True, data=opp_to_dict(opp))


# ── Applications ──
@router.post("/applications", status_code=status.HTTP_201_CREATED)
def apply_opportunity(req: ApplyRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    try:
        app = StudentService.apply_opportunity(db, current_user.id, req.opportunity_id, req.cover_note)
        opp = db.query(Opportunity).filter(Opportunity.id == app.opportunity_id).first()
        return APIResponse(success=True, data=app_to_dict(app, opp), message="Application submitted successfully")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/applications")
def list_my_applications(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    apps = db.query(Application).filter(Application.student_id == current_user.id).all()
    res = []
    for a in apps:
        opp = db.query(Opportunity).filter(Opportunity.id == a.opportunity_id).first()
        res.append(app_to_dict(a, opp))
    return APIResponse(success=True, data={"items": res, "total": len(res)})


# ── Hired & Internships ──
@router.get("/student/hired")
@router.get("/student/internships")
def list_internships(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = db.query(Internship).filter(Internship.student_id == current_user.id).all()
    res = []
    for i in items:
        res.append({
            "id": i.id,
            "title": i.title,
            "status": i.status.value if hasattr(i.status, 'value') else str(i.status),
            "start_date": i.start_date,
            "end_date": i.end_date,
            "progress_percentage": i.progress_percentage
        })
    return APIResponse(success=True, data={"items": res, "total": len(res)})


# ── Projects & Submissions ──
@router.get("/student/projects")
def list_student_projects(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    projects = db.query(Project).filter(Project.is_active == True).all()
    submissions = db.query(ProjectSubmission).filter(ProjectSubmission.student_id == current_user.id).all()
    sub_map = {s.project_id: s for s in submissions}

    res = []
    for p in projects:
        sub = sub_map.get(p.id)
        res.append({
            "id": p.id,
            "name": p.name,
            "description": p.description,
            "status": p.status,
            "submission": {
                "id": sub.id,
                "title": sub.title,
                "status": sub.status.value if hasattr(sub.status, 'value') else str(sub.status),
                "github_url": sub.github_url,
                "live_demo_url": sub.live_demo_url,
                "mentor_feedback": sub.mentor_feedback,
                "submitted_at": sub.submitted_at
            } if sub else None
        })
    return APIResponse(success=True, data={"items": res, "total": len(res)})


@router.post("/student/projects/{id}/submit")
def submit_project(id: int, req: SubmissionCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    req.project_id = id
    sub = StudentService.submit_project(db, current_user.id, req)
    return APIResponse(success=True, data={
        "id": sub.id,
        "student_id": sub.student_id,
        "project_id": sub.project_id,
        "title": sub.title,
        "status": sub.status.value if hasattr(sub.status, 'value') else str(sub.status),
        "submitted_at": sub.submitted_at
    }, message="Project submitted for mentor review")


# ── Tasks ──
@router.get("/student/tasks")
def list_student_tasks(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    tasks = db.query(Task).filter(Task.assignee_id == current_user.id).all()
    res = [{
        "id": t.id,
        "title": t.title,
        "description": t.description,
        "status": t.status.value if hasattr(t.status, 'value') else str(t.status),
        "priority": t.priority.value if hasattr(t.priority, 'value') else str(t.priority),
        "due_date": t.due_date
    } for t in tasks]
    return APIResponse(success=True, data={"items": res, "total": len(res)})


# ── Certificates ──
@router.get("/student/certificates")
def list_certificates(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    certs = db.query(Certificate).filter(Certificate.student_id == current_user.id).all()
    res = [{
        "id": c.id,
        "certificate_code": c.certificate_code,
        "title": c.title,
        "issue_date": c.issue_date,
        "pdf_url": c.pdf_url
    } for c in certs]
    return APIResponse(success=True, data={"items": res, "total": len(res)})


# ── Notifications ──
@router.get("/student/notifications")
def list_notifications(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    notifs = db.query(Notification).filter(Notification.user_id == current_user.id).order_by(Notification.created_at.desc()).all()
    res = [{
        "id": n.id,
        "title": n.title,
        "message": n.message,
        "is_read": n.is_read,
        "notification_type": n.notification_type,
        "created_at": n.created_at
    } for n in notifs]
    return APIResponse(success=True, data={"items": res, "total": len(res)})


@router.patch("/student/notifications/{id}/read")
def mark_notification_read(id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    n = db.query(Notification).filter(Notification.id == id, Notification.user_id == current_user.id).first()
    if n:
        n.is_read = True
        db.commit()
    return APIResponse(success=True, message="Notification marked as read")


# ── HR & Admin Management Routes ──
@router.put("/opportunities/{id}")
def update_opportunity(
    id: int,
    req: OpportunityCreate,
    current_user: User = Depends(require_roles([UserRole.HR, UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    opp = db.query(Opportunity).filter(Opportunity.id == id).first()
    if not opp:
        raise HTTPException(status_code=404, detail="Opportunity not found")
    data = req.model_dump() if hasattr(req, 'model_dump') else req.dict()
    for k, v in data.items():
        setattr(opp, k, v)
    db.commit()
    db.refresh(opp)
    return APIResponse(success=True, data=opp_to_dict(opp), message="Opportunity updated successfully")


@router.delete("/opportunities/{id}")
def delete_opportunity(
    id: int,
    current_user: User = Depends(require_roles([UserRole.HR, UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    opp = db.query(Opportunity).filter(Opportunity.id == id).first()
    if not opp:
        raise HTTPException(status_code=404, detail="Opportunity not found")
    opp.is_active = False
    db.commit()
    return APIResponse(success=True, message="Opportunity deactivated successfully")


@router.patch("/applications/{id}/status")
def update_application_status(
    id: int,
    payload: dict,
    current_user: User = Depends(require_roles([UserRole.HR, UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    app_obj = db.query(Application).filter(Application.id == id).first()
    if not app_obj:
        raise HTTPException(status_code=404, detail="Application not found")
    
    status_str = payload.get("status")
    feedback = payload.get("feedback")
    interview_time = payload.get("interview_time")

    if status_str:
        app_obj.status = status_str
    if feedback:
        app_obj.feedback = feedback
    if interview_time:
        if isinstance(interview_time, str):
            try:
                interview_time = datetime.fromisoformat(interview_time.replace("Z", "+00:00"))
            except Exception:
                pass
        app_obj.interview_time = interview_time

    # If selected or hired, automatically create internship record if not present
    if status_str in ["selected", "hired"]:
        existing_internship = db.query(Internship).filter(Internship.student_id == app_obj.student_id, Internship.opportunity_id == app_obj.opportunity_id).first()
        if not existing_internship:
            opp = db.query(Opportunity).filter(Opportunity.id == app_obj.opportunity_id).first()
            new_internship = Internship(
                student_id=app_obj.student_id,
                opportunity_id=app_obj.opportunity_id,
                title=opp.title if opp else "Internship",
                status="active",
                progress_percentage=25.0
            )
            db.add(new_internship)
    
    db.commit()
    db.refresh(app_obj)

    # Notify student automatically
    notif = Notification(
        user_id=app_obj.student_id,
        title=f"Application Status Updated: {app_obj.status.value.upper() if hasattr(app_obj.status, 'value') else str(app_obj.status).upper()}",
        message=f"Your application status was updated to {app_obj.status}. Feedback: {feedback or 'No additional details.'}",
        notification_type="application"
    )
    db.add(notif)
    db.commit()

    opp = db.query(Opportunity).filter(Opportunity.id == app_obj.opportunity_id).first()
    return APIResponse(success=True, data=app_to_dict(app_obj, opp), message="Application status updated successfully")


@router.get("/submissions")
def list_all_submissions(
    current_user: User = Depends(require_roles([UserRole.HR, UserRole.ADMIN, UserRole.MENTOR])),
    db: Session = Depends(get_db)
):
    subs = db.query(ProjectSubmission).order_by(ProjectSubmission.submitted_at.desc()).all()
    res = []
    for s in subs:
        student = db.query(User).filter(User.id == s.student_id).first()
        project = db.query(Project).filter(Project.id == s.project_id).first()
        res.append({
            "id": s.id,
            "student_id": s.student_id,
            "student_name": student.name if student else "Unknown",
            "project_id": s.project_id,
            "project_name": project.name if project else "Project",
            "title": s.title,
            "description": s.description,
            "github_url": s.github_url,
            "live_demo_url": s.live_demo_url,
            "tech_stack": s.tech_stack,
            "status": s.status.value if hasattr(s.status, 'value') else str(s.status),
            "mentor_feedback": s.mentor_feedback,
            "submitted_at": s.submitted_at
        })
    return APIResponse(success=True, data={"items": res, "total": len(res)})


@router.post("/submissions/{id}/review")
def review_submission(
    id: int,
    payload: dict,
    current_user: User = Depends(require_roles([UserRole.HR, UserRole.ADMIN, UserRole.MENTOR])),
    db: Session = Depends(get_db)
):
    sub = db.query(ProjectSubmission).filter(ProjectSubmission.id == id).first()
    if not sub:
        raise HTTPException(status_code=404, detail="Submission not found")
    
    status_val = payload.get("status", "approved")
    sub.status = status_val
    sub.mentor_feedback = payload.get("mentor_feedback", "Reviewed")
    db.commit()

    # Notify student
    notif = Notification(
        user_id=sub.student_id,
        title=f"Submission {str(sub.status).upper()}",
        message=f"Your submission '{sub.title}' was reviewed. Mentor Feedback: {sub.mentor_feedback}",
        notification_type="submission"
    )
    db.add(notif)
    db.commit()

    return APIResponse(success=True, message="Submission review saved")


@router.get("/certificates")
def list_all_certificates(
    current_user: User = Depends(require_roles([UserRole.HR, UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    certs = db.query(Certificate).all()
    res = []
    for c in certs:
        student = db.query(User).filter(User.id == c.student_id).first()
        res.append({
            "id": c.id,
            "certificate_code": c.certificate_code,
            "title": c.title,
            "student_id": c.student_id,
            "student_name": student.name if student else "Student",
            "issue_date": c.issue_date,
            "pdf_url": c.pdf_url
        })
    return APIResponse(success=True, data={"items": res, "total": len(res)})


@router.post("/certificates")
def issue_certificate(
    payload: dict,
    current_user: User = Depends(require_roles([UserRole.HR, UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    import random
    cert = Certificate(
        student_id=payload.get("student_id"),
        internship_id=payload.get("internship_id", 1),
        certificate_code=f"CERT-{random.randint(100000, 999999)}",
        title=payload.get("title", "Certificate of Completion"),
        pdf_url=payload.get("pdf_url", "https://example.com/certificates/sample.pdf")
    )
    db.add(cert)
    db.commit()
    db.refresh(cert)
    return APIResponse(success=True, data={"id": cert.id, "certificate_code": cert.certificate_code}, message="Certificate issued successfully")


@router.get("/notifications")
def list_all_notifications(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    notifs = db.query(Notification).order_by(Notification.created_at.desc()).all()
    res = [{
        "id": n.id,
        "user_id": n.user_id,
        "title": n.title,
        "message": n.message,
        "is_read": n.is_read,
        "notification_type": n.notification_type,
        "created_at": n.created_at
    } for n in notifs]
    return APIResponse(success=True, data={"items": res, "total": len(res)})


@router.get("/analytics/recruitment")
def get_recruitment_analytics(
    current_user: User = Depends(require_roles([UserRole.HR, UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    total_opps = db.query(Opportunity).count()
    active_opps = db.query(Opportunity).filter(Opportunity.is_active == True).count()
    total_apps = db.query(Application).count()
    shortlisted = db.query(Application).filter(Application.status == ApplicationStatus.SHORTLISTED).count()
    interviews = db.query(Application).filter(Application.status == ApplicationStatus.INTERVIEW_SCHEDULED).count()
    hired = db.query(Application).filter(Application.status.in_([ApplicationStatus.SELECTED, ApplicationStatus.HIRED])).count()
    active_internships = db.query(Internship).filter(Internship.status == "active").count()

    return APIResponse(success=True, data={
        "total_opportunities": total_opps,
        "active_opportunities": active_opps,
        "total_applications": total_apps,
        "shortlisted": shortlisted,
        "interviews_scheduled": interviews,
        "hired": hired,
        "active_internships": active_internships,
        "conversion_rate": round((hired / max(total_apps, 1)) * 100, 1)
    })

