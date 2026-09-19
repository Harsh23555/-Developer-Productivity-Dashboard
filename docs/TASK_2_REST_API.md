# Task 2 — Users, Projects & Tasks REST API

## 📌 Overview
Task 2 delivers a standardized RESTful API layer powering user authentication, user management, project lifecycle tracking, and task management.

---

## 🔐 Security & Auth Model
- **Password Security**: Passwords hashed using PBKDF2 with SHA-256 (`pbkdf2_sha256`).
- **Authentication**: JWT tokens issued upon login (`Authorization: Bearer <token>`).
- **Role-Based Access Control (RBAC)**: Roles enforced (`admin`, `manager`, `developer`, `user`).

---

## 🛠️ API Reference

### Auth Router (`/api/auth`)
- `POST /api/auth/register` — Register user account
- `POST /api/auth/login` — Authenticate and receive JWT token
- `GET /api/auth/me` — Retrieve active user details

### Users Router (`/api/users`)
- `GET /api/users` — List users with pagination and role filters
- `POST /api/users` — Create user (Requires Admin/Manager)
- `GET /api/users/{id}` — Get user by ID
- `PUT /api/users/{id}` — Update user name or role
- `DELETE /api/users/{id}` — Deactivate user

### Projects Router (`/api/projects`)
- `GET /api/projects` — List projects with status and progress %
- `POST /api/projects` — Create project
- `GET /api/projects/{id}` — Get project by ID
- `PUT /api/projects/{id}` — Update project metadata
- `PATCH /api/projects/{id}/status` — Update project status (`planning`, `active`, `on_hold`, `completed`, `archived`)
- `GET /api/projects/{id}/tasks` — Get all tasks under project

### Tasks Router (`/api/tasks`)
- `GET /api/tasks` — List tasks with status, priority, and project filters
- `POST /api/tasks` — Create task
- `GET /api/tasks/{id}` — Get task details
- `PUT /api/tasks/{id}` — Update task details
- `PATCH /api/tasks/{id}/status` — Move task status (`todo`, `in_progress`, `completed`, `blocked`)
- `PATCH /api/tasks/{id}/assign` — Reassign task to developer
- `GET /api/tasks/overdue` — Fetch overdue tasks
- `GET /api/tasks/upcoming` — Fetch tasks due soon
