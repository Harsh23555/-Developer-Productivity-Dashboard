"""
Tests for all dashboard service functions.
Covers: normal flow, empty DB, zero-task project, invalid IDs, edge cases.
"""
import pytest
from datetime import datetime, timezone, timedelta

from app.services import dashboard_service as svc
from app.models.models import User, Project, Task, TaskStatus, TaskPriority


# ---------------------------------------------------------------------------
# Summary
# ---------------------------------------------------------------------------

class TestSummary:
    def test_empty_db(self, db):
        result = svc.get_summary(db)
        assert result.total_users == 0
        assert result.total_tasks == 0
        assert result.completion_rate == 0.0
        assert result.productivity_score == 0

    def test_with_data(self, populated_db):
        result = svc.get_summary(populated_db)
        assert result.total_users == 3
        assert result.active_users == 2
        assert result.total_projects == 3
        assert result.active_projects == 2
        assert result.total_tasks == 18
        assert result.completed_tasks == 11
        assert result.in_progress_tasks == 4
        assert result.pending_tasks == 3
        assert result.completion_rate == pytest.approx(61.11, abs=0.1)
        assert 0 <= result.productivity_score <= 100

    def test_overdue_tasks(self, populated_db):
        result = svc.get_summary(populated_db)
        # Rahul has 4 in_progress tasks with past due_date
        assert result.overdue_tasks == 4


# ---------------------------------------------------------------------------
# Tasks by status
# ---------------------------------------------------------------------------

class TestTasksByStatus:
    def test_empty(self, db):
        result = svc.get_tasks_by_status(db)
        assert result.todo == 0
        assert result.completed == 0

    def test_counts(self, populated_db):
        result = svc.get_tasks_by_status(populated_db)
        assert result.completed == 11
        assert result.in_progress == 4
        assert result.todo == 3
        assert result.blocked == 0


# ---------------------------------------------------------------------------
# Tasks by priority
# ---------------------------------------------------------------------------

class TestTasksByPriority:
    def test_empty(self, db):
        result = svc.get_tasks_by_priority(db)
        assert result.high == 0

    def test_counts(self, populated_db):
        result = svc.get_tasks_by_priority(populated_db)
        assert result.high == 6   # Rahul's completed
        assert result.medium == 9  # Rahul's in_progress + Amit's completed
        assert result.low == 3    # Amit's todo


# ---------------------------------------------------------------------------
# Project progress
# ---------------------------------------------------------------------------

class TestProjectProgress:
    def test_empty_db(self, db):
        result = svc.get_project_progress(db)
        assert result == []

    def test_zero_task_project(self, db):
        u = User(name="Test", email="t@t.com", is_active=True)
        db.add(u); db.flush()
        p = Project(name="Empty Project", owner_id=u.id, is_active=True)
        db.add(p); db.commit()

        result = svc.get_project_progress(db)
        assert len(result) == 1
        assert result[0].total_tasks == 0
        assert result[0].progress_pct == 0.0  # no division by zero

    def test_with_data(self, populated_db):
        result = svc.get_project_progress(populated_db)
        alpha = next(r for r in result if r.project_name == "Project Alpha")
        assert alpha.total_tasks == 10
        assert alpha.completed_tasks == 6
        assert alpha.progress_pct == pytest.approx(60.0)
        assert alpha.overdue_tasks == 4


# ---------------------------------------------------------------------------
# Developer productivity
# ---------------------------------------------------------------------------

class TestUserProductivity:
    def test_empty(self, db):
        result = svc.get_user_productivity(db)
        assert result == []

    def test_scores_in_range(self, populated_db):
        result = svc.get_user_productivity(populated_db)
        for r in result:
            assert 0 <= r.productivity_score <= 100
            assert 0.0 <= r.completion_rate <= 100.0

    def test_rahul_metrics(self, populated_db):
        result = svc.get_user_productivity(populated_db)
        rahul = next(r for r in result if r.developer == "Rahul Sharma")
        assert rahul.assigned_tasks == 10
        assert rahul.completed_tasks == 6
        assert rahul.completion_rate == pytest.approx(60.0)
        assert rahul.overdue_tasks == 4


# ---------------------------------------------------------------------------
# Recent activity
# ---------------------------------------------------------------------------

class TestRecentActivity:
    def test_empty(self, db):
        result = svc.get_recent_activity(db)
        assert result.total == 0
        assert result.items == []

    def test_pagination(self, populated_db):
        page1 = svc.get_recent_activity(populated_db, page=1, page_size=2)
        assert len(page1.items) == 2
        assert page1.total == 3

        page2 = svc.get_recent_activity(populated_db, page=2, page_size=2)
        assert len(page2.items) == 1

    def test_newest_first(self, populated_db):
        result = svc.get_recent_activity(populated_db)
        if len(result.items) > 1:
            assert result.items[0].created_at >= result.items[1].created_at


# ---------------------------------------------------------------------------
# Upcoming deadlines
# ---------------------------------------------------------------------------

class TestUpcomingDeadlines:
    def test_empty(self, db):
        result = svc.get_upcoming_deadlines(db)
        assert result.upcoming == []
        assert result.overdue == []

    def test_split_correctly(self, populated_db):
        result = svc.get_upcoming_deadlines(populated_db)
        # All overdue items must have is_overdue=True
        for item in result.overdue:
            assert item.is_overdue is True
        for item in result.upcoming:
            assert item.is_overdue is False


# ---------------------------------------------------------------------------
# Productivity score unit tests
# ---------------------------------------------------------------------------

class TestProductivityScore:
    def test_perfect_score(self):
        score = svc._productivity_score(10, 10, 10, 10, 12.0, 0)
        assert score == 100

    def test_zero_assigned(self):
        score = svc._productivity_score(0, 0, 0, 0, None, 0)
        assert score == 0

    def test_score_range(self):
        for assigned in [1, 5, 20]:
            for completed in range(0, assigned + 1, max(1, assigned // 3)):
                score = svc._productivity_score(
                    assigned, completed,
                    tasks_with_due=assigned,
                    completed_on_time=completed,
                    avg_completion_hours=24.0,
                    overdue=assigned - completed,
                )
                assert 0 <= score <= 100, f"Score {score} out of range"

    def test_overdue_penalty_reduces_score(self):
        good = svc._productivity_score(10, 8, 10, 8, 20.0, 0)
        bad  = svc._productivity_score(10, 8, 10, 8, 20.0, 6)
        assert good > bad

    def test_fast_completion_improves_score(self):
        slow = svc._productivity_score(10, 8, 10, 8, 48.0, 0)
        fast = svc._productivity_score(10, 8, 10, 8, 8.0,  0)
        assert fast >= slow


# ---------------------------------------------------------------------------
# Filter / edge cases
# ---------------------------------------------------------------------------

class TestFilters:
    def test_productivity_invalid_user(self, populated_db):
        # Should return empty/zero for non-existent user, not crash
        result = svc.get_productivity(populated_db, user_id=99999)
        assert result.total_created == 0
        assert result.total_completed == 0

    def test_productivity_invalid_project(self, populated_db):
        result = svc.get_productivity(populated_db, project_id=99999)
        assert result.total_created == 0

    def test_invalid_date_range(self, populated_db):
        # Future range — no tasks
        result = svc.get_productivity(
            populated_db,
            start_date="2099-01-01",
            end_date="2099-12-31",
        )
        assert result.total_created == 0
