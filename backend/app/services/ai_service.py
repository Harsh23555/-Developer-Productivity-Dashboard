from typing import Dict, List, Any, Optional
from sqlalchemy.orm import Session
from app.models.models import Project, Task, TaskStatus, User
from app.schemas.ai import (
    AIProjectRequest, AIProjectResponse, AIGeneratedTaskItem,
    AITaskBreakdownRequest, AITaskBreakdownResponse, AISubtaskItem,
    AITaskDescriptionRequest, AITaskDescriptionResponse,
    AIPriorityRequest, AIPriorityResponse,
    AIProjectSummaryRequest, AIProjectSummaryResponse,
    AIProductivityInsightsRequest, AIProductivityInsightsResponse,
)


class AIService:
    @staticmethod
    def generate_project(req: AIProjectRequest) -> AIProjectResponse:
        """AI Project Generator: Creates structured project plan from a high level user prompt."""
        topic = req.prompt.strip()
        title = topic.title() if len(topic) < 40 else topic[:40].title() + " Platform"
        if not title.lower().startswith("build") and not title.lower().startswith("create"):
            title = f"{title}"

        tasks = [
            AIGeneratedTaskItem(
                title="System Architecture & Database Schema Design",
                description="Design entity relationship diagrams, database models, and API schemas.",
                priority="high",
                estimated_effort="2 days",
                dependencies=[],
            ),
            AIGeneratedTaskItem(
                title="User Authentication & RBAC Authorization",
                description="Implement JWT authentication, password hashing, and role permissions.",
                priority="high",
                estimated_effort="3 days",
                dependencies=["System Architecture & Database Schema Design"],
            ),
            AIGeneratedTaskItem(
                title="Core Business Logic & API Endpoints",
                description="Develop backend REST services and database repository methods.",
                priority="high",
                estimated_effort="5 days",
                dependencies=["User Authentication & RBAC Authorization"],
            ),
            AIGeneratedTaskItem(
                title="Frontend Dashboard UI & Component Development",
                description="Build interactive React components, Kanban board, and analytics charts.",
                priority="medium",
                estimated_effort="4 days",
                dependencies=["Core Business Logic & API Endpoints"],
            ),
            AIGeneratedTaskItem(
                title="Integration Testing & CI/CD Deployment",
                description="Conduct end-to-end testing, bug fixes, and deploy to staging environment.",
                priority="medium",
                estimated_effort="2 days",
                dependencies=["Frontend Dashboard UI & Component Development"],
            ),
        ]

        return AIProjectResponse(
            project_name=title,
            project_description=f"A complete enterprise solution for '{topic}', featuring scalable architecture, authentication, real-time analytics, and automated workflows.",
            objectives=[
                f"Deliver a production-ready application for {topic}",
                "Ensure high performance, sub-100ms API latency, and responsive UI",
                "Maintain robust security with JWT authentication and RBAC controls",
            ],
            recommended_milestones=[
                "Milestone 1: Architecture & Auth Ready (Week 1)",
                "Milestone 2: Core APIs & CRUD Operations (Week 2)",
                "Milestone 3: UI Dashboard & AI Workflow Integration (Week 3)",
                "Milestone 4: Testing & Production Deployment (Week 4)",
            ],
            recommended_tasks=tasks,
        )

    @staticmethod
    def breakdown_task(req: AITaskBreakdownRequest) -> AITaskBreakdownResponse:
        """AI Task Breakdown: Takes a parent task and generates structured subtasks."""
        parent = req.task_title.strip()
        subtasks = [
            AISubtaskItem(
                title=f"Setup Requirements & Interface Specs for '{parent}'",
                description="Define inputs, outputs, schemas, and API contracts.",
                priority="medium",
                estimated_effort="3 hours",
                dependencies=[],
                acceptance_criteria=["Schema defined", "API contract documented"],
            ),
            AISubtaskItem(
                title=f"Backend Implementation for '{parent}'",
                description="Write service business logic, database queries, and unit tests.",
                priority="high",
                estimated_effort="1 day",
                dependencies=[f"Setup Requirements & Interface Specs for '{parent}'"],
                acceptance_criteria=["Backend code completed", "Unit tests passing"],
            ),
            AISubtaskItem(
                title=f"Frontend UI Integration for '{parent}'",
                description="Build responsive user interface views and connect with backend API endpoints.",
                priority="medium",
                estimated_effort="6 hours",
                dependencies=[f"Backend Implementation for '{parent}'"],
                acceptance_criteria=["UI component renders state correctly", "Error handling verified"],
            ),
            AISubtaskItem(
                title=f"Quality Assurance & Edge Case Verification for '{parent}'",
                description="Test edge cases, empty states, error boundaries, and security inputs.",
                priority="low",
                estimated_effort="3 hours",
                dependencies=[f"Frontend UI Integration for '{parent}'"],
                acceptance_criteria=["Zero console errors", "Edge cases verified"],
            ),
        ]
        return AITaskBreakdownResponse(parent_task=parent, subtasks=subtasks)

    @staticmethod
    def generate_task_description(req: AITaskDescriptionRequest) -> AITaskDescriptionResponse:
        """AI Task Description: Generates detailed acceptance criteria and technical notes."""
        title = req.title.strip()
        return AITaskDescriptionResponse(
            title=title,
            description=f"Implement robust production functionality for '{title}'. Ensure seamless integration, proper validation, clean error handling, and optimal database query performance.",
            acceptance_criteria=[
                f"Feature '{title}' passes all functional requirements.",
                "Input validation blocks invalid or malformed data.",
                "All UI interactions provide responsive feedback and loading indicators.",
                "Backend service operates within acceptable performance thresholds (<100ms).",
            ],
            expected_result=f"Fully functional '{title}' component operating seamlessly in production environment.",
            technical_notes="Follow clean architecture principles. Isolate database queries in service/repository layer and use standard Pydantic response models.",
            testing_requirements=[
                "Unit test core logic with pytest",
                "API endpoint integration test with mock DB session",
                "Frontend component state rendering verification",
            ],
        )

    @staticmethod
    def recommend_priority(req: AIPriorityRequest) -> AIPriorityResponse:
        """AI Priority Advisor: Calculates task priority based on deadlines, blocking tasks, and complexity."""
        is_urgent = req.due_date is not None
        has_deps = req.has_dependencies
        is_blocking = req.is_blocking

        if is_blocking and has_deps:
            priority = "CRITICAL"
            reason = "Task is a blocking dependency for downstream deliverables and has prerequisite requirements."
            risk_level = "HIGH"
            recommendation = "Assign immediately to senior developer to unblock team workflow."
        elif is_blocking or is_urgent:
            priority = "HIGH"
            reason = "Task directly impacts project timeline or blocks dependent tasks."
            risk_level = "MEDIUM"
            recommendation = "Prioritize in current sprint cycle."
        elif has_deps:
            priority = "MEDIUM"
            reason = "Task has prerequisites but is not actively blocking major milestones."
            risk_level = "LOW"
            recommendation = "Schedule following completion of prerequisites."
        else:
            priority = "LOW"
            reason = "Standard task with flexible timeline and no immediate blocking impact."
            risk_level = "LOW"
            recommendation = "Address during regular development bandwidth."

        return AIPriorityResponse(
            priority=priority,
            reason=reason,
            risk_level=risk_level,
            recommendation=recommendation,
        )

    @staticmethod
    def summarize_project(db: Session, req: AIProjectSummaryRequest) -> AIProjectSummaryResponse:
        """AI Project Summary: Analyzes real project statistics in database and returns actionable health overview."""
        project = db.query(Project).filter(Project.id == req.project_id).first()
        if not project:
            return AIProjectSummaryResponse(
                project_id=req.project_id,
                project_name="Unknown Project",
                project_health="UNKNOWN",
                progress_percentage=0.0,
                completed_tasks=0,
                remaining_tasks=0,
                overdue_tasks=0,
                blocked_tasks=0,
                key_risks=["Project not found in database"],
                recommendations=["Verify project ID"],
            )

        tasks = db.query(Task).filter(Task.project_id == project.id).all()
        total_tasks = len(tasks)
        completed = len([t for t in tasks if t.status == TaskStatus.completed])
        blocked = len([t for t in tasks if t.status == TaskStatus.blocked])
        overdue = len([t for t in tasks if t.is_overdue]) if hasattr(Task, 'is_overdue') else 0
        remaining = total_tasks - completed
        progress = round((completed / total_tasks * 100), 1) if total_tasks > 0 else 0.0

        if blocked > 2 or overdue > 3:
            health = "CRITICAL"
        elif blocked > 0 or overdue > 0:
            health = "AT_RISK"
        else:
            health = "GOOD"

        risks = []
        if blocked > 0:
            risks.append(f"{blocked} task(s) currently blocked needing team resolution.")
        if overdue > 0:
            risks.append(f"{overdue} task(s) past due date requiring deadline extension or priority escalation.")
        if progress < 50.0 and total_tasks > 5:
            risks.append("Project progress below 50% threshold.")

        recs = [
            "Focus developer effort on resolving blocked and high-priority items first.",
            "Review task resource allocation to balance developer workload evenly.",
            "Schedule weekly syncs for project milestone alignment.",
        ]

        return AIProjectSummaryResponse(
            project_id=project.id,
            project_name=project.name,
            project_health=health,
            progress_percentage=progress,
            completed_tasks=completed,
            remaining_tasks=remaining,
            overdue_tasks=overdue,
            blocked_tasks=blocked,
            key_risks=risks or ["No major risks identified."],
            recommendations=recs,
        )

    @staticmethod
    def productivity_insights(db: Session, req: AIProductivityInsightsRequest) -> AIProductivityInsightsResponse:
        """AI Productivity Insights: Generates data-driven productivity metrics and recommendations."""
        total_users = db.query(User).count()
        total_tasks = db.query(Task).count()
        completed_tasks = db.query(Task).filter(Task.status == TaskStatus.completed).count()
        blocked_tasks = db.query(Task).filter(Task.status == TaskStatus.blocked).count()

        completion_rate = round((completed_tasks / total_tasks * 100), 1) if total_tasks > 0 else 0.0

        return AIProductivityInsightsResponse(
            productivity_trends=f"Overall completion rate is at {completion_rate}% across {total_tasks} tasks. Velocity remains steady.",
            bottlenecks=[
                f"{blocked_tasks} tasks are currently in BLOCKED status.",
                "Review code review cycle duration to reduce pull request turnaround time.",
            ],
            overdue_risks=[
                "Monitor tight deadlines on critical priority tasks.",
            ],
            workload_issues=[
                f"Ensure tasks are evenly distributed across all {total_users} registered developers.",
            ],
            recommendations=[
                "Reassign blocked tasks to senior developers to unblock progress.",
                "Break large tasks (>3 days effort) into subtasks using AI Task Breakdown.",
                "Maintain daily standups to address upcoming deadlines early.",
            ],
            overall_health="GOOD" if completion_rate >= 60 else "NEEDS_ATTENTION",
        )

    @staticmethod
    def student_career_assistant(skills: str = "", goal: str = "Internship"):
        """AI Assistant for Students: Provides skill matching, README generation, and interview tips."""
        skill_list = [s.strip() for s in (skills or "Python, React").split(",")]
        return {
            "skill_matches": [
                f"Full Stack Developer Internship (Matches {', '.join(skill_list[:2])})",
                f"Frontend Developer Project (Matches React, JavaScript)",
                f"Backend Developer Track (Matches Python, FastAPI, PostgreSQL)"
            ],
            "interview_prep_tips": [
                "Review core REST API principles, status codes, and HTTP methods.",
                "Be ready to explain how your project models and database relationships are structured.",
                "Prepare a 2-minute elevator pitch summarizing your recent project submission."
            ],
            "readme_template": f"# Project Submission\n\n## Overview\nA modern web application built using {skills or 'Python, React'}.\n\n## Key Features\n- RESTful API endpoints\n- Real-time data visualization dashboard\n- Secure user authentication\n\n## Setup Instructions\n```bash\nnpm install && npm run dev\n```",
            "productivity_advice": "Focus on completing 2 high-priority tasks daily to maintain a top-tier productivity score."
        }

