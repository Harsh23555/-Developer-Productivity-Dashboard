import random
from datetime import datetime, timedelta, timezone
from app.core.database import SessionLocal, engine, Base
from app.core.security import hash_password
from app.models.models import (
    User, Project, Task, ActivityLog, UserRole, ProjectStatus, TaskStatus, TaskPriority, ActivityType,
    StudentProfile, Opportunity, OpportunityType, WorkMode, Application, ApplicationStatus,
    Internship, InternshipStatus, ProjectSubmission, SubmissionStatus, Certificate, Notification
)

def seed_database():
    print("[+] Ensuring database tables exist and seeding demo data...")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    # Pre-defined explicit accounts for all roles
    explicit_accounts = [
        {"name": "Rahul Sharma (Admin)", "email": "rahul.sharma@example.com", "role": UserRole.ADMIN},
        {"name": "Neha HR (Recruiter)", "email": "hr@example.com", "role": UserRole.HR},
        {"name": "Arjun Mentor", "email": "mentor@example.com", "role": UserRole.MENTOR},
        {"name": "Priya Patel (Manager)", "email": "priya.patel@example.com", "role": UserRole.MANAGER},
        {"name": "Sneha Gupta (Student)", "email": "sneha.gupta@example.com", "role": UserRole.STUDENT},
        {"name": "Vikram Singh (Student)", "email": "vikram.singh@example.com", "role": UserRole.STUDENT},
        {"name": "Ananya Roy (Student)", "email": "ananya.roy@example.com", "role": UserRole.STUDENT},
    ]

    users_map = {}
    for acc in explicit_accounts:
        user = db.query(User).filter(User.email == acc["email"]).first()
        if not user:
            user = User(
                name=acc["name"],
                email=acc["email"],
                password_hash=hash_password("Password123!"),
                role=acc["role"],
                is_active=True
            )
            db.add(user)
            db.commit()
            db.refresh(user)
            print(f"  [+] Created account: {acc['email']} ({acc['role']})")
        users_map[acc["email"]] = user

    # Ensure Student Profiles exist
    student_users = db.query(User).filter(User.role == UserRole.STUDENT).all()
    colleges = ["IIT Bombay", "BITS Pilani", "Delhi Technological University", "NIT Trichy", "SRM Institute"]
    courses = ["B.Tech Computer Science", "B.Tech Information Technology", "MCA", "B.Sc Data Science"]

    for s in student_users:
        sp = db.query(StudentProfile).filter(StudentProfile.user_id == s.id).first()
        if not sp:
            sp = StudentProfile(
                user_id=s.id,
                phone="+91 98765 43210",
                college=random.choice(colleges),
                course=random.choice(courses),
                graduation_year=2026,
                skills="Python, FastAPI, React, PostgreSQL, Git, TypeScript",
                experience_level="Fresher / Student",
                preferred_tech="Full Stack Development",
                github_url=f"https://github.com/{s.name.lower().replace(' ', '')}",
                completion_percentage=85
            )
            db.add(sp)
            db.commit()

    # Ensure Opportunities exist
    opp_data = [
        ("Full Stack Developer Internship", "Innovation Hacks AI", OpportunityType.INTERNSHIP, WorkMode.REMOTE, "₹15,000 / month", "3 Months", "Python, React, FastAPI, PostgreSQL"),
        ("Frontend Engineer Intern", "TechFlow SaaS", OpportunityType.INTERNSHIP, WorkMode.HYBRID, "₹12,000 / month", "6 Months", "React, TypeScript, CSS, Tailwind"),
        ("AI Application Developer Project", "DeepMind Lab", OpportunityType.PROJECT, WorkMode.REMOTE, "₹20,000 fixed", "1 Month", "Python, OpenAI API, LangChain"),
        ("Backend Engineering Trainee", "CloudScale Systems", OpportunityType.TRAINING, WorkMode.ONSITE, "Stipend Provided", "2 Months", "Go, Docker, PostgreSQL, REST APIs"),
        ("National Hackathon 2026", "Developer Association", OpportunityType.HACKATHON, WorkMode.REMOTE, "₹1,00,000 Prize Pool", "48 Hours", "Web Dev, Mobile Dev, AI/ML"),
    ]

    now = datetime.now(timezone.utc)
    opportunities = db.query(Opportunity).all()
    if not opportunities:
        for title, org, type_, mode, stipend, duration, skills in opp_data:
            o = Opportunity(
                title=title,
                organization=org,
                type=type_,
                work_mode=mode,
                stipend=stipend,
                duration=duration,
                deadline=now + timedelta(days=random.randint(15, 60)),
                skills_required=skills,
                description=f"Great opportunity for students to work on real projects with {org}.",
                is_active=True
            )
            db.add(o)
            opportunities.append(o)
        db.commit()

    # Ensure Projects exist
    project_titles = [
        ("Developer Productivity Dashboard", "AI-driven real-time developer productivity analytics platform."),
        ("E-Commerce Portal", "Scalable online marketplace with payment gateway and inventory tracking."),
        ("Mobile Banking App", "Secure cross-platform Flutter application for mobile transfers and bill pay."),
        ("Cloud Infrastructure Migration", "Migrating monolithic services to Kubernetes and AWS serverless.")
    ]

    projects = db.query(Project).all()
    if not projects:
        admin_user = users_map["rahul.sharma@example.com"]
        for name, desc in project_titles:
            p = Project(
                name=name,
                description=desc,
                owner_id=admin_user.id,
                status=ProjectStatus.ACTIVE,
                start_date=now - timedelta(days=30),
                deadline=now + timedelta(days=60),
                is_active=True,
            )
            db.add(p)
            projects.append(p)
        db.commit()

    print("[SUCCESS] Database seeding verified and ready!")
    db.close()

if __name__ == "__main__":
    seed_database()
