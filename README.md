# Developer Productivity Dashboard

A modern, full-stack, dark-mode-first **Developer Productivity Dashboard** built for **Internship Task 1 — Developer Productivity Dashboard**. It enables developers to manage projects and tasks, run Kanban and Calendar workflows, measure work sessions with an accurate elapsed-time stopwatch, stay focused with a Pomodoro timer, and inspect real PostgreSQL-backed productivity analytics.

---

## Objectives

- Provide a centralized workspace where developers can plan, execute, and review daily work.
- Persist all projects, tasks, sessions, activities, and settings in PostgreSQL using Prisma ORM.
- Calculate KPIs, charts, and productivity scores exclusively from real stored records (no fake statistics).
- Enforce strict user-scoped authentication, authorization, validation, and security best practices.

---

## Features

- **Main Dashboard**: 8 live KPI cards (Total Projects, Total Tasks, Completed Tasks, Pending Tasks, Productivity Score, Completed Today, Weekly Completion Rate, Average Completion Time) with previous-period comparisons and clickable navigation, plus 6 Recharts visualizations and recent activity.
- **Task Management**: Full CRUD, detail modal, tags, status (`TODO`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`), priority (`LOW`, `MEDIUM`, `HIGH`, `URGENT`), due dates, search, status/priority/due/project filters, sorting, and pagination.
- **Kanban Board**: 4-column drag-and-drop board with quick add per column, project filtering, and instant status persistence.
- **Project Management**: Full CRUD, status tracking (`ACTIVE`, `COMPLETED`, `ARCHIVED`), timelines, progress bars, task counts, and dedicated Project Details page.
- **Developer Activity Tracking**: Live work session stopwatch (`Start`, `Pause`, `Resume`, `Stop & Save`) using drift-free wall-clock accumulation, plus manual time logging linked to projects/tasks.
- **Focus Mode (Pomodoro)**: Customizable focus (default 25m), short break (5m), and long break (15m) timer with browser notifications and persisted session history.
- **Productivity Analytics**: Date-range filtering (`Today`, `Last 7 days`, `Last 30 days`, `This month`, `Custom range`), 6 interactive charts, most-used tags, and documented score formula.
- **Interactive Calendar**: Month, Week, and Day views showing task due dates and project deadlines. Click any date to schedule a task or click a task to inspect details.
- **Activity Log**: Paginated, filterable audit trail of task, project, work session, focus session, and settings events.
- **User Settings**: Profile editing, Dark/Light theme persistence, notification toggle, daily productivity goal, and default Pomodoro durations.
- **Optional Integrations Panel**: Honest integration discovery endpoint (`/api/integrations/status`) documenting GitHub and VS Code hooks as `NOT_CONFIGURED` until authorized credentials are supplied.

---

## Productivity Score Formula

Calculated server-side from actual PostgreSQL records for the selected evaluation window (default: last 7 days):

```text
Productivity Score (0–100) =
  Completion Rate (40 pts)        +
  Daily Goal Attainment (30 pts)  +
  Focus & Work Consistency (30 pts)
```

- **Completion Rate (40 pts)**: `(completedTasks / (completedTasks + pendingNonCancelledTasks)) × 40`
- **Daily Goal Attainment (30 pts)**: `min(1, (completedInPeriod / periodDays) / dailyProductivityGoal) × 30`
- **Focus & Work Consistency (30 pts)**: `min(1, totalLoggedMinutesInPeriod / (periodDays × 60)) × 30`

Daily chart points weight goal completion at 60% and logged work/focus minutes (60m baseline) at 40%. When there is no activity or tasks, the score is `0`.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite 6, Tailwind CSS, Shadcn/UI-style Radix primitives, Lucide React, Recharts, React Router 6, TanStack Query 5, React Hook Form, Zod, Sonner, date-fns |
| **Backend** | Node.js, Express.js, TypeScript, REST API, Zod validation, Helmet, CORS, Express Rate Limit, bcryptjs, JSON Web Tokens (HTTP-only cookie + Bearer header) |
| **Database** | PostgreSQL, Prisma ORM 6 |
| **Testing** | Vitest, Supertest (backend API), React Testing Library (frontend components & forms), Playwright (end-to-end) |

---

## Architecture

```text
┌──────────────────────────────────────────────────────────┐
│  React + TypeScript + Vite Frontend (localhost:5173)     │
│  ├── Auth Context & Protected Routes                     │
│  ├── TanStack Query Cache & API Client (/api proxy)      │
│  ├── Pages: Dashboard, Projects, Tasks, Kanban,          │
│  │          Calendar, Analytics, Work Sessions,          │
│  │          Focus Mode, Activity Log, Settings           │
│  └── Recharts Visualizations & Tailwind Design System    │
└──────────────────────────┬───────────────────────────────┘
                           │ HTTP / REST + JWT (Cookie / Bearer)
                           ▼
┌──────────────────────────────────────────────────────────┐
│  Node.js + Express + TypeScript API (localhost:4000)     │
│  ├── Helmet, CORS, Rate Limiting, Cookie Parser          │
│  ├── Zod Input Validation & Central Error Middleware     │
│  ├── Routers: auth, users, projects, tasks, analytics,   │
│  │            work-sessions, focus-sessions,             │
│  │            activity, settings, integrations           │
│  └── Prisma Client (user-scoped data isolation)          │
└──────────────────────────┬───────────────────────────────┘
                           │ Prisma ORM
                           ▼
┌──────────────────────────────────────────────────────────┐
│  PostgreSQL Database (?schema=productivity_dashboard)    │
│  Tables: User, Project, Task, WorkSession,               │
│          FocusSession, Activity, UserSettings            │
└──────────────────────────────────────────────────────────┘
```

---

## Database Schema

Defined in [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma) with initial SQL migration at [`backend/prisma/migrations/20260101000000_init/migration.sql`](backend/prisma/migrations/20260101000000_init/migration.sql):

- **User**: `id`, `name`, `email` (unique), `passwordHash`, `createdAt`, `updatedAt`
- **Project**: `id`, `name`, `description`, `status` (`ACTIVE | COMPLETED | ARCHIVED`), `startDate`, `deadline`, `userId`, `createdAt`, `updatedAt`
- **Task**: `id`, `title`, `description`, `status` (`TODO | IN_PROGRESS | COMPLETED | CANCELLED`), `priority` (`LOW | MEDIUM | HIGH | URGENT`), `tags[]`, `dueDate`, `completedAt`, `projectId?`, `userId`, `createdAt`, `updatedAt`
- **WorkSession**: `id`, `userId`, `projectId?`, `taskId?`, `title?`, `category`, `notes?`, `startTime`, `endTime?`, `durationSeconds`, `createdAt`
- **FocusSession**: `id`, `userId`, `projectId?`, `taskId?`, `sessionType` (`FOCUS | SHORT_BREAK | LONG_BREAK`), `focusDurationSeconds`, `completed`, `createdAt`
- **Activity**: `id`, `userId`, `projectId?`, `taskId?`, `type`, `description`, `createdAt`
- **UserSettings**: `id`, `userId` (unique), `theme` (`DARK | LIGHT`), `dailyProductivityGoal`, `focusDurationMinutes`, `shortBreakMinutes`, `longBreakMinutes`, `notificationsEnabled`, `updatedAt`

---

## Installation & Setup

### Prerequisites
- Node.js 20+ (tested on Node v24)
- npm 10+
- A running PostgreSQL instance (local PostgreSQL, Neon, Supabase, or Docker)

### 1. Install dependencies

```bash
npm --prefix backend install
npm --prefix frontend install
```

### 2. Configure environment variables

Copy the example env files and populate real values (**never commit `.env` to git**):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Key `backend/.env` variables:
- `DATABASE_URL` — PostgreSQL connection string (append `?schema=productivity_dashboard` to isolate tables if sharing a database)
- `TEST_DATABASE_URL` — Dedicated test database/schema URL
- `JWT_SECRET` — Strong random string (min 16+ characters, recommended 32+)
- `CORS_ORIGIN` — Allowed frontend URL (`http://localhost:5173`)
- `PORT` — API port (default `4000`)

Key `frontend/.env` variables:
- `VITE_API_URL` — Defaults to `/api` (proxied to `http://localhost:4000` by Vite in dev)

### 3. Database setup & seed

```bash
npm run db:generate
npm run db:push      # or: npm --prefix backend run db:deploy
npm run db:seed
```

Seeded demo account (created by `backend/prisma/seed.ts`):
- **Email**: `demo@devpulse.dev`
- **Password**: `DemoPass123!`

---

## Development Commands

```bash
# Start backend API (http://localhost:4000)
npm run dev:backend

# Start frontend web app (http://localhost:5173)
npm run dev:frontend

# Typecheck & build both apps
npm run build

# Run backend + frontend unit/integration tests
npm test

# Run Playwright E2E tests (with backend + frontend running)
npm run test:e2e
```

---

## REST API Documentation

All endpoints except `/api/health`, `/api/auth/register`, `/api/auth/login`, and `/api/auth/logout` require authentication via HTTP-only cookie (`dpd_token`) or `Authorization: Bearer <token>`.

### Authentication & Users
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Register a new user and default settings |
| `POST` | `/api/auth/login` | Authenticate user and return JWT + HTTP-only cookie |
| `POST` | `/api/auth/logout` | Clear authentication cookie |
| `GET` | `/api/auth/me` | Return current authenticated user |
| `GET` | `/api/users/me` | Fetch current user profile |
| `PUT` | `/api/users/me` | Update profile name/email |

### Projects
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/projects` | Create project |
| `GET` | `/api/projects` | List projects with computed progress & task counts (`?status=&search=`) |
| `GET` | `/api/projects/:id` | Get single project with tasks & work sessions |
| `PUT` | `/api/projects/:id` | Update project |
| `DELETE` | `/api/projects/:id` | Delete project (linked tasks remain unassigned) |

### Tasks
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/tasks` | Create task |
| `GET` | `/api/tasks` | List tasks (`?search=&status=&priority=&projectId=&dueFilter=&sortBy=&sortOrder=&page=&limit=`) |
| `GET` | `/api/tasks/:id` | Get task details with linked sessions |
| `PUT` | `/api/tasks/:id` | Update task |
| `DELETE` | `/api/tasks/:id` | Delete task |
| `PATCH` | `/api/tasks/:id/status` | Update status and auto-manage `completedAt` |

### Analytics
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/analytics/overview` | 8 KPI metrics, deltas, and productivity score formula |
| `GET` | `/api/analytics/productivity` | Daily, weekly, monthly series (`?range=today|7d|30d|month|custom&from=&to=`) |
| `GET` | `/api/analytics/tasks` | Task distribution by status, priority, and top tags |
| `GET` | `/api/analytics/projects` | Progress, task counts, and logged time per project |

### Work Sessions, Focus Sessions, Activity, Settings & Integrations
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` / `GET` | `/api/work-sessions` | Create / list work sessions with total summary |
| `PUT` / `DELETE` | `/api/work-sessions/:id` | Update / delete a work session |
| `POST` / `GET` | `/api/focus-sessions` | Save / list completed Pomodoro focus & break sessions |
| `GET` | `/api/activity` | Paginated activity log (`?type=&projectId=&page=&limit=`) |
| `GET` / `PUT` | `/api/settings` | Fetch / update theme, daily goal, notifications, timer lengths |
| `GET` | `/api/integrations/status` | Report status of optional external integrations |

---

## Testing

```bash
# Backend API tests (Vitest + Supertest)
npm run test:backend

# Frontend component, form validation, dashboard & timer tests (Vitest + RTL)
npm run test:frontend

# End-to-end tests (Playwright; start backend & frontend servers first)
npx playwright install chromium
npm run test:e2e
```

---

## Screenshots

Add screenshots of your running instance under `docs/screenshots/`:
- `dashboard-dark.png` — Main dashboard overview with 8 KPI cards and 6 charts
- `kanban-board.png` — Drag-and-drop Kanban board
- `analytics-view.png` — Date-range analytics and score formula
- `focus-mode.png` — Pomodoro focus timer and history

---

## Security Practices

- Password hashing with `bcryptjs` (salt rounds: 12)
- JWT verification with HTTP-only cookies and Bearer token support
- Strict `userId` scoping on every database read, update, and delete
- Input validation with Zod on all write and query endpoints
- Security headers via `helmet` and explicit CORS allowlist
- Rate limiting on all `/api` and `/api/auth` routes
- Parameterized queries via Prisma ORM preventing SQL injection
- Secrets loaded strictly from environment variables (never committed)

---

## Future Enhancements

- Optional GitHub OAuth integration for read-only commits and PR metrics
- Optional VS Code extension bridge using revocable personal API tokens
- CSV/PDF export of custom date-range analytics reports
- Recurring tasks and team workspace collaboration roles
- Web Push / email digest reminders
