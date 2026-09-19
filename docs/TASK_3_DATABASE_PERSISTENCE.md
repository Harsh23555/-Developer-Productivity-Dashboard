# Task 3 — Persistent Data Layer (Neon PostgreSQL)

## 📌 Overview
Task 3 establishes the database schema, relational integrity, indexing, transaction handling, and schema migration layer targeting **Neon PostgreSQL** with safe fallback for local execution.

---

## 🗄️ Database Technology & Configuration
- **Database Server**: Neon Serverless PostgreSQL (`sslmode=require`).
- **ORM & Driver**: SQLAlchemy 2.0 + Psycopg2 / Asyncpg.
- **Migration Framework**: Alembic (`alembic upgrade head`).

---

## 📐 Schema & Tables

### 1. `users` Table
- `id` (Integer, Primary Key)
- `name` (String, Indexed)
- `email` (String, Unique, Indexed)
- `password_hash` (String)
- `role` (Enum: `admin`, `manager`, `developer`, `user`)
- `is_active` (Boolean, Default: `True`)
- `created_at`, `updated_at` (DateTime, UTC)

### 2. `projects` Table
- `id` (Integer, Primary Key)
- `name` (String, Indexed)
- `description` (Text)
- `owner_id` (Integer, Foreign Key -> `users.id`)
- `status` (Enum: `planning`, `active`, `on_hold`, `completed`, `archived`)
- `start_date`, `deadline`, `created_at`, `updated_at` (DateTime, UTC)
- `is_active` (Boolean, Default: `True`)

### 3. `tasks` Table
- `id` (Integer, Primary Key)
- `title` (String, Indexed)
- `description` (Text)
- `project_id` (Integer, Foreign Key -> `projects.id`)
- `assignee_id` (Integer, Foreign Key -> `users.id`)
- `status` (Enum: `todo`, `in_progress`, `completed`, `blocked`)
- `priority` (Enum: `low`, `medium`, `high`, `critical`)
- `due_date`, `started_at`, `completed_at`, `created_at`, `updated_at` (DateTime, UTC)

### 4. `activity_logs` Table
- `id` (Integer, Primary Key)
- `user_id` (Integer, Foreign Key -> `users.id`)
- `project_id` (Integer, Foreign Key -> `projects.id`)
- `task_id` (Integer, Foreign Key -> `tasks.id`)
- `activity_type` (Enum)
- `description` (Text)
- `created_at` (DateTime, UTC)

---

## 🚀 Migrations & Seeding
- **Alembic Migration**: `alembic/versions/20260828_0001_v2_schema.py`
- **Database Seeder**: `python -m scripts.seed`
  - Populates **20 Users**, **10 Projects**, **200 Tasks**, and **500+ Activity Logs**.
