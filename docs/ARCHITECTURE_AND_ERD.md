# System Architecture & Database ER Diagram

## 🏗️ System Architecture

```mermaid
graph TD
    Client[React + Vite Frontend (Port 5173)] -->|HTTPS / REST API| API[FastAPI Application Server (Port 8000)]
    
    subgraph FastAPI Backend
        API --> Auth[Auth Router / JWT & PBKDF2]
        API --> Users[Users Router]
        API --> Projects[Projects Router]
        API --> Tasks[Tasks Router]
        API --> Analytics[Analytics & Leaderboard Engine]
        API --> AI[AI Workspace & Automation Engine]
        API --> Dash[Dashboard Services]
    end
    
    subgraph Data Layer
        Auth --> DB[(Neon PostgreSQL Database)]
        Users --> DB
        Projects --> DB
        Tasks --> DB
        Analytics --> DB
        Dash --> DB
    end
```

---

## 🗄️ Database ER Diagram (Entity Relationship)

```mermaid
erDiagram
    USERS ||--o{ PROJECTS : "owns"
    USERS ||--o{ TASKS : "assigned to"
    PROJECTS ||--o{ TASKS : "contains"
    USERS ||--o{ ACTIVITY_LOGS : "triggers"
    PROJECTS ||--o{ ACTIVITY_LOGS : "logs"
    TASKS ||--o{ ACTIVITY_LOGS : "logs"

    USERS {
        int id PK
        string name
        string email UK
        string password_hash
        string role
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    PROJECTS {
        int id PK
        string name
        string description
        int owner_id FK
        string status
        datetime start_date
        datetime deadline
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    TASKS {
        int id PK
        string title
        string description
        int project_id FK
        int assignee_id FK
        string status
        string priority
        datetime due_date
        datetime started_at
        datetime completed_at
        datetime created_at
        datetime updated_at
    }

    ACTIVITY_LOGS {
        int id PK
        int user_id FK
        int project_id FK
        int task_id FK
        string activity_type
        string description
        datetime created_at
    }
```
