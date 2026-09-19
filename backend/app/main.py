from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.api.routers import auth, users, projects, tasks, dashboard, analytics, ai, student_auth, student_platform, admin_hr

app = FastAPI(
    title="AI-Powered Developer Project & Productivity Management Platform API",
    description="Integrated Platform API supporting Auth, Users, Projects, Tasks, Dashboard Analytics, AI Management, and Student Internship features.",
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(auth.router)
app.include_router(users.router)
app.include_router(projects.router)
app.include_router(tasks.router)
app.include_router(dashboard.router)
app.include_router(analytics.router)
app.include_router(ai.router)
app.include_router(student_auth.router)
app.include_router(student_platform.router)
app.include_router(admin_hr.router)





@app.get("/")
def root():
    return {
        "message": "Developer Productivity Dashboard API",
        "docs": "/docs",
        "health": "/health",
        "api": "/api/dashboard/summary"
    }


@app.get("/health")
def health():
    return {"status": "ok"}

