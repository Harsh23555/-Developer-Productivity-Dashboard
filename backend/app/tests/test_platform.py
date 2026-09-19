import pytest
from app.models.models import User, Project, Task, TaskStatus, TaskPriority, UserRole


def test_auth_register_and_login(client):
    # 1. Register
    reg_resp = client.post("/api/auth/register", json={
        "name": "Alice Admin",
        "email": "alice@example.com",
        "password": "Password123!",
        "role": "admin"
    })
    assert reg_resp.status_code == 201
    data = reg_resp.json()["data"]
    assert "access_token" in data
    assert data["user"]["email"] == "alice@example.com"

    # 2. Login
    login_resp = client.post("/api/auth/login", json={
        "email": "alice@example.com",
        "password": "Password123!"
    })
    assert login_resp.status_code == 200
    token = login_resp.json()["data"]["access_token"]
    assert token is not None

    # 3. Get me
    me_resp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_resp.status_code == 200
    assert me_resp.json()["data"]["name"] == "Alice Admin"


def test_user_crud(client):
    # Register admin
    reg_resp = client.post("/api/auth/register", json={
        "name": "Admin",
        "email": "admin@example.com",
        "password": "Password123!",
        "role": "admin"
    })
    token = reg_resp.json()["data"]["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # List users
    users_resp = client.get("/api/users", headers=headers)
    assert users_resp.status_code == 200
    assert users_resp.json()["data"]["total"] >= 1

    # Create user
    create_resp = client.post("/api/users", json={
        "name": "Bob Dev",
        "email": "bob@example.com",
        "role": "developer"
    }, headers=headers)
    assert create_resp.status_code == 201
    user_id = create_resp.json()["data"]["id"]

    # Update user
    update_resp = client.put(f"/api/users/{user_id}", json={"name": "Bob Updated"}, headers=headers)
    assert update_resp.status_code == 200
    assert update_resp.json()["data"]["name"] == "Bob Updated"


def test_project_and_task_flow(client):
    # Register user
    reg_resp = client.post("/api/auth/register", json={
        "name": "Project Manager",
        "email": "pm@example.com",
        "password": "Password123!",
        "role": "manager"
    })
    token = reg_resp.json()["data"]["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Create project
    proj_resp = client.post("/api/projects", json={
        "name": "E-Commerce App",
        "description": "Building online store"
    }, headers=headers)
    assert proj_resp.status_code == 201
    proj_id = proj_resp.json()["data"]["id"]

    # Create task
    task_resp = client.post("/api/tasks", json={
        "title": "Setup Payment Gateway",
        "description": "Integrate Stripe API",
        "project_id": proj_id,
        "priority": "high",
        "status": "todo"
    }, headers=headers)
    assert task_resp.status_code == 201
    task_id = task_resp.json()["data"]["id"]

    # Update status
    patch_resp = client.patch(f"/api/tasks/{task_id}/status", json={"status": "in_progress"}, headers=headers)
    assert patch_resp.status_code == 200
    assert patch_resp.json()["data"]["status"] == "in_progress"


def test_ai_endpoints(client):
    reg_resp = client.post("/api/auth/register", json={
        "name": "AI Dev",
        "email": "aidev@example.com",
        "password": "Password123!"
    })
    token = reg_resp.json()["data"]["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Project Generator
    gen_resp = client.post("/api/ai/generate-project", json={"prompt": "Build a SaaS app"}, headers=headers)
    assert gen_resp.status_code == 200
    assert len(gen_resp.json()["data"]["recommended_tasks"]) > 0

    # 2. Task Breakdown
    break_resp = client.post("/api/ai/breakdown-task", json={"task_title": "Build Auth"}, headers=headers)
    assert break_resp.status_code == 200
    assert len(break_resp.json()["data"]["subtasks"]) > 0

    # 3. Priority Recommendation
    prio_resp = client.post("/api/ai/recommend-priority", json={
        "task_title": "Fix Critical Bug",
        "is_blocking": True
    }, headers=headers)
    assert prio_resp.status_code == 200
    assert prio_resp.json()["data"]["priority"] in ["HIGH", "CRITICAL"]
