import pytest
import uuid
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def _get_student_token(client, name="Test Student"):
    uid = uuid.uuid4().hex[:6]
    email = f"student_{uid}@example.com"
    reg_data = {
        "name": name,
        "email": email,
        "password": "Password123!",
        "college": "IIT Delhi",
        "course": "B.Tech Computer Science",
        "graduation_year": 2026,
        "skills": "Python, React"
    }
    r = client.post("/api/student/auth/register", json=reg_data)
    assert r.status_code == 200
    token = r.json()["data"]["access_token"]
    return token


def test_student_registration_and_login(client):
    uid = uuid.uuid4().hex[:6]
    email = f"karan_{uid}@example.com"
    reg_data = {
        "name": "Karan Student",
        "email": email,
        "password": "Password123!",
        "college": "IIT Delhi",
        "course": "B.Tech Computer Science",
        "graduation_year": 2026,
        "skills": "Python, React"
    }
    r = client.post("/api/student/auth/register", json=reg_data)
    assert r.status_code == 200
    data = r.json()["data"]
    assert "access_token" in data
    assert data["user"]["role"] == "student"

    login_data = {
        "email": email,
        "password": "Password123!"
    }
    r2 = client.post("/api/student/auth/login", json=login_data)
    assert r2.status_code == 200
    assert r2.json()["data"]["access_token"] is not None


def test_student_profile_and_dashboard(client):
    token = _get_student_token(client, "Profile Student")
    headers = {"Authorization": f"Bearer {token}"}

    # Get Profile
    r = client.get("/api/student/profile", headers=headers)
    assert r.status_code == 200
    profile = r.json()["data"]
    assert profile["college"] == "IIT Delhi"

    # Update Profile
    update_data = {"phone": "+91 99999 88888", "github_url": "https://github.com/karan"}
    r_up = client.put("/api/student/profile", json=update_data, headers=headers)
    assert r_up.status_code == 200

    # Dashboard
    r_dash = client.get("/api/student/dashboard", headers=headers)
    assert r_dash.status_code == 200
    dash = r_dash.json()["data"]
    assert "journey_stage" in dash
    assert "total_opportunities" in dash


def test_opportunities_and_applications(client, db):
    token = _get_student_token(client, "Applicant Student")
    headers = {"Authorization": f"Bearer {token}"}

    # List Opportunities
    r = client.get("/api/opportunities")
    assert r.status_code == 200
    opps = r.json()["data"]["items"]

    if not opps:
        from app.core.security import create_access_token
        from app.models.models import User, UserRole
        hr_user = User(name="Test HR", email="testhr@example.com", role=UserRole.HR, is_active=True)
        db.add(hr_user)
        db.commit()
        db.refresh(hr_user)
        hr_token = create_access_token({"sub": str(hr_user.id), "role": str(hr_user.role), "email": hr_user.email})
        hr_headers = {"Authorization": f"Bearer {hr_token}"}
        c_r = client.post("/api/opportunities", json={
            "title": "Backend Intern",
            "organization": "DevCorp",
            "type": "internship",
            "work_mode": "remote"
        }, headers=hr_headers)
        assert c_r.status_code == 201
        opp_id = c_r.json()["data"]["id"]
    else:
        opp_id = opps[0]["id"]

    # Apply for opportunity
    r_app = client.post("/api/applications", json={"opportunity_id": opp_id, "cover_note": "Excited!"}, headers=headers)
    assert r_app.status_code in [200, 201]

    # My Applications
    r_my = client.get("/api/applications", headers=headers)
    assert r_my.status_code == 200
    assert len(r_my.json()["data"]["items"]) >= 1


def test_student_ai_assistant(client):
    token = _get_student_token(client, "AI Student")
    headers = {"Authorization": f"Bearer {token}"}

    r = client.post("/api/ai/student-assistant?skills=Python,React", headers=headers)
    assert r.status_code == 200
    data = r.json()["data"]
    assert "skill_matches" in data
    assert "interview_prep_tips" in data
