import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.core.database import get_db
from app.core.security import hash_password, create_access_token
from app.models.models import User, UserRole, Opportunity, Application, Internship, ActivityLog

client = TestClient(app)


def test_admin_hr_recruitment_workflow(db, client):
    # 1. Create Seed Admin, HR, and Student Users
    admin_user = User(
        name="Rahul Sharma Admin",
        email="admin.test@example.com",
        password_hash=hash_password("Password123!"),
        role=UserRole.ADMIN,
        is_active=True
    )
    hr_user = User(
        name="Ananya HR",
        email="hr.test@example.com",
        password_hash=hash_password("Password123!"),
        role=UserRole.HR,
        is_active=True
    )
    student_user = User(
        name="Sneha Student",
        email="student.test@example.com",
        password_hash=hash_password("Password123!"),
        role=UserRole.STUDENT,
        is_active=True
    )
    db.add_all([admin_user, hr_user, student_user])
    db.commit()
    db.refresh(admin_user)
    db.refresh(hr_user)
    db.refresh(student_user)

    # Auth Tokens
    admin_token = create_access_token({"sub": str(admin_user.id), "role": str(admin_user.role), "email": admin_user.email})
    hr_token = create_access_token({"sub": str(hr_user.id), "role": str(hr_user.role), "email": hr_user.email})
    student_token = create_access_token({"sub": str(student_user.id), "role": str(student_user.role), "email": student_user.email})

    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    hr_headers = {"Authorization": f"Bearer {hr_token}"}
    student_headers = {"Authorization": f"Bearer {student_token}"}

    # 2. Test Admin List HR Accounts
    res = client.get("/api/admin/hr", headers=admin_headers)
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert data["data"]["total"] >= 1

    # 3. Test Admin Create New HR Account
    new_hr_payload = {
        "name": "Karan Malhotra HR",
        "email": "karan.hr@example.com",
        "password": "Password123!",
        "organization": "Innovate Tech"
    }
    res = client.post("/api/admin/hr", json=new_hr_payload, headers=admin_headers)
    assert res.status_code == 201
    created_hr = res.json()["data"]
    assert created_hr["email"] == "karan.hr@example.com"

    # 4. Test Admin Impersonate HR Account
    res = client.post(f"/api/admin/hr/{hr_user.id}/impersonate", headers=admin_headers)
    assert res.status_code == 200
    impersonate_data = res.json()["data"]
    assert impersonate_data["user"]["is_impersonated"] is True
    assert "access_token" in impersonate_data

    # 5. Test HR Create & Publish Opportunity
    opp_payload = {
        "title": "Backend Engineering Intern",
        "organization": "DevPulse AI",
        "type": "internship",
        "work_mode": "remote",
        "stipend": "₹20,000 / month",
        "duration": "6 Months",
        "skills_required": "Python, FastAPI, PostgreSQL",
        "description": "Build high-performance AI backend microservices."
    }
    res = client.post("/api/opportunities", json=opp_payload, headers=hr_headers)
    assert res.status_code == 201
    opp_id = res.json()["data"]["id"]

    # 6. Test Student Apply for Opportunity
    app_payload = {
        "opportunity_id": opp_id,
        "cover_note": "Extremely excited to apply for Backend Engineering Intern position."
    }
    res = client.post("/api/applications", json=app_payload, headers=student_headers)
    assert res.status_code == 201
    application_id = res.json()["data"]["id"]

    # 7. Test HR Review & Shortlist Application
    res = client.patch(
        f"/api/applications/{application_id}/status",
        json={"status": "shortlisted", "feedback": "Strong Python skills"},
        headers=hr_headers
    )
    assert res.status_code == 200
    assert res.json()["data"]["status"] == "shortlisted"

    # 8. Test HR Schedule Interview
    res = client.patch(
        f"/api/applications/{application_id}/status",
        json={"status": "interview_scheduled", "feedback": "Technical round scheduled", "interview_time": "2026-09-01T10:00:00Z"},
        headers=hr_headers
    )
    assert res.status_code == 200
    assert res.json()["data"]["status"] == "interview_scheduled"

    # 9. Test HR Mark as Hired
    res = client.patch(
        f"/api/applications/{application_id}/status",
        json={"status": "hired", "feedback": "Selected for internship!"},
        headers=hr_headers
    )
    assert res.status_code == 200
    assert res.json()["data"]["status"] == "hired"

    # 10. Test Security & RBAC: Student attempting Admin HR management receives 403 Forbidden
    res = client.get("/api/admin/hr", headers=student_headers)
    assert res.status_code == 403
