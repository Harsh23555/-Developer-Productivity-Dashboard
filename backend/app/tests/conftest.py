"""
Test fixtures. Uses SQLite in-memory so tests run without a real Neon connection.
The service functions are tested against the SQLAlchemy ORM layer which is DB-agnostic
for unit tests. Integration tests against real Neon require DATABASE_URL in .env.
"""
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from datetime import datetime, timezone, timedelta
from fastapi.testclient import TestClient

from app.main import app
from app.core.database import Base, get_db
from app.models.models import (
    User, Project, Task, ActivityLog,
    TaskStatus, TaskPriority, ActivityType,
)

SQLALCHEMY_TEST_URL = "sqlite://"


@pytest.fixture(scope="function")
def db():
    engine = create_engine(
        SQLALCHEMY_TEST_URL,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    Base.metadata.create_all(bind=engine)
    TestSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestSession()
    yield session
    session.close()
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


@pytest.fixture(scope="function")
def client(db):
    def override_get_db():
        try:
            yield db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture()
def populated_db(db):
    """DB with realistic seed data."""
    now = datetime.now(tz=timezone.utc)

    u1 = User(name="Rahul Sharma", email="rahul@example.com", is_active=True)
    u2 = User(name="Amit Patel", email="amit@example.com", is_active=True)
    u3 = User(name="Sara Khan", email="sara@example.com", is_active=False)
    db.add_all([u1, u2, u3])
    db.flush()

    p1 = Project(name="Project Alpha", owner_id=u1.id, is_active=True)
    p2 = Project(name="Project Beta", owner_id=u2.id, is_active=True)
    p3 = Project(name="Project Gamma", owner_id=u1.id, is_active=False)
    db.add_all([p1, p2, p3])
    db.flush()

    tasks = []
    # Rahul: 10 tasks on p1
    for i in range(6):
        due = now + timedelta(days=3)
        t = Task(
            title=f"Task-R{i}",
            status=TaskStatus.completed,
            priority=TaskPriority.high,
            project_id=p1.id,
            assignee_id=u1.id,
            due_date=due,
            started_at=now - timedelta(hours=20),
            completed_at=now - timedelta(hours=2),
            created_at=now - timedelta(days=5),
        )
        tasks.append(t)
    for i in range(4):
        t = Task(
            title=f"Task-RP{i}",
            status=TaskStatus.in_progress,
            priority=TaskPriority.medium,
            project_id=p1.id,
            assignee_id=u1.id,
            due_date=now - timedelta(days=1),  # overdue
            created_at=now - timedelta(days=3),
        )
        tasks.append(t)

    # Amit: 8 tasks on p2
    for i in range(5):
        t = Task(
            title=f"Task-A{i}",
            status=TaskStatus.completed,
            priority=TaskPriority.medium,
            project_id=p2.id,
            assignee_id=u2.id,
            due_date=now + timedelta(days=2),
            started_at=now - timedelta(hours=30),
            completed_at=now - timedelta(hours=5),
            created_at=now - timedelta(days=4),
        )
        tasks.append(t)
    for i in range(3):
        t = Task(
            title=f"Task-AT{i}",
            status=TaskStatus.todo,
            priority=TaskPriority.low,
            project_id=p2.id,
            assignee_id=u2.id,
            due_date=now + timedelta(days=7),
            created_at=now - timedelta(days=2),
        )
        tasks.append(t)

    db.add_all(tasks)
    db.flush()

    # Activity logs
    logs = [
        ActivityLog(activity_type=ActivityType.project_created, user_id=u1.id, project_id=p1.id,
                    description="Project Alpha created", created_at=now - timedelta(days=10)),
        ActivityLog(activity_type=ActivityType.task_created, user_id=u1.id, project_id=p1.id,
                    task_id=tasks[0].id, description="Task created", created_at=now - timedelta(days=5)),
        ActivityLog(activity_type=ActivityType.task_completed, user_id=u1.id, project_id=p1.id,
                    task_id=tasks[0].id, description="Task completed", created_at=now - timedelta(hours=2)),
    ]
    db.add_all(logs)
    db.commit()

    return db
