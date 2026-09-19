# DevPulse AI — Integrated Developer Productivity Platform & Student Internship Portal

An enterprise-grade, role-based platform built with **Python FastAPI**, **Neon PostgreSQL**, and **React + Vite**. DevPulse AI integrates developer productivity management with a dedicated Student Portal, HR Recruitment Pipeline, Mentor/Manager reviews, and AI career tools.

---

## 🌟 Key Role Portals & Workflows

### 1. 🎓 Student Portal (`STUDENT`)
- **Visual Journey Timeline**: Registered → Profile Ready → Applied → Under Review → Shortlisted → Interview → Hired → Internship Active → Project Submitted → Certificate Issued.
- **Opportunities Hub**: Multi-filter by skills, work mode (Remote/Hybrid/On-Site), type, stipend, and one-click application with custom cover notes.
- **Application Tracking**: Real-time status badges (`Applied`, `Under Review`, `Shortlisted`, `Interview Scheduled`, `Selected`, `Hired`, `Rejected`, `Withdrawn`) and scheduled interview dates.
- **Internships & Projects**: Track active internships, submit project deliverables (GitHub repo, live demo, tech stack, notes), and view mentor feedback.
- **Task Kanban Sync**: Complete assigned tasks to auto-log activity and boost individual productivity scores.
- **AI Career Assistant**: Get AI resume improvement suggestions, interview preparation tips, and tailored opportunity recommendations.
- **Certificates**: View and verify unique digital internship/project completion certificates.

### 2. 👔 HR & Recruiter Portal (`HR`)
- **HR Dashboard**: KPIs for Total Opportunities, Active Opportunities, Total Applications, Shortlisted, Interviews Scheduled, Hired, and Recruitment Conversion Rate.
- **Create & Publish Opportunities**: Publish internships, jobs, project roles, and training programs with custom skill requirements and stipends.
- **Recruitment Pipeline**: Review applicant profiles/resumes, shortlist candidates, schedule interviews with datetime notifications, select/hire candidates, or send rejections.
- **Internships & Submissions Review**: Track hired candidates, monitor internship vacancies, and evaluate project submissions.

### 3. 👑 Admin Platform Management (`ADMIN`)
- **Full Platform Control**: System-wide access to all users, students, HR accounts, mentors, managers, companies, opportunities, applications, projects, tasks, and system settings.
- **Admin Dashboard**: System health KPIs, daily productivity velocity chart, status/priority distributions, leaderboard, and active project progress.

### 4. 👨‍🏫 Mentor & 💼 Manager Portals (`MENTOR` / `MANAGER`)
- **Mentorship & Submissions**: Review student code submissions, provide feedback, request revisions, or approve projects.
- **Project & Task Management**: Manage project scope, task assignments, due dates, team productivity, and velocity.

---

## 🔐 Pre-Seeded Demo Accounts (Password: `Password123!`)

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| **Student (Primary)** | Sneha Gupta | `sneha.gupta@example.com` | `Password123!` |
| **Student** | Vikram Singh | `vikram.singh@example.com` | `Password123!` |
| **Student** | Ananya Roy | `ananya.roy@example.com` | `Password123!` |
| **HR / Recruiter** | Neha HR | `hr@example.com` | `Password123!` |
| **Admin** | Rahul Sharma | `rahul.sharma@example.com` | `Password123!` |
| **Mentor** | Arjun Mentor | `mentor@example.com` | `Password123!` |
| **Manager** | Priya Patel | `priya.patel@example.com` | `Password123!` |

---

## 🏗️ System Architecture

```
React + Vite Frontend (Port 5173)
├── Student Portal View (STUDENT role)
├── HR & Recruitment Portal View (HR role)
└── Admin Management Suite (ADMIN/MANAGER/MENTOR roles)
        │
        │ HTTP / REST API (JWT Authorization Header)
        ▼
FastAPI Backend Services (Port 8000)
 ├── Auth & Security (PBKDF2 + JWT)
 ├── Student Platform & Opportunity Routers
 ├── HR Recruitment & Submissions Routers
 ├── Developer Productivity & Analytics Engine
 └── AI Career & Workspace Automation Engine
        │
        │ SQLAlchemy 2 ORM / Alembic Migrations
        ▼
Neon PostgreSQL Database (Live Connection Verified)
```

---

## 🚀 Quick Start Guide

### 1. Start FastAPI Backend (Port 8000)

```powershell
cd backend
C:\Python313\python.exe -m uvicorn app.main:app --reload --port 8000
```
- **Swagger Documentation**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **Health Check**: [http://localhost:8000/health](http://localhost:8000/health)

### 2. Start React Frontend (Port 5173)

```powershell
cd frontend
npm run dev
```
- **Web App**: [http://localhost:5173](http://localhost:5173)

---

## 🧪 Automated Testing & Verification

Run the full backend test suite (`pytest`) covering authentication, role-based authorization, opportunities, applications, internships, submissions, certificates, and AI endpoints:

```powershell
C:\Python313\python.exe -m pytest backend/app/tests
```

> **Test Results**: `34 / 34 PASSED` (100% test pass rate).