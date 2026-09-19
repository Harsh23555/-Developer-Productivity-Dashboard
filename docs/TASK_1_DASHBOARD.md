# Task 1 — Developer Productivity Dashboard

## 📌 Overview
The Developer Productivity Dashboard provides real-time visibility into developer performance, project health, task progress, and activity trends using data from the **Neon PostgreSQL** database.

---

## 🎯 Key Features
1. **Summary KPIs**:
   - Total & Active Users
   - Total & Active Projects
   - Total, Completed, In-Progress, Blocked, and Overdue Tasks
   - Overall System Productivity Score (0–100)

2. **Productivity Velocity Trend**:
   - 14-Day interactive chart showing tasks created vs. tasks completed daily.

3. **Distribution Breakdown**:
   - Task Status Pill distribution (`TODO`, `IN_PROGRESS`, `COMPLETED`, `BLOCKED`).
   - Priority distribution (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`).

4. **Developer Leaderboard**:
   - Real-time ranking of developers based on productivity score, completed tasks, and speed.

5. **Project Progress Tracking**:
   - Multi-project progress bars with completion percentages and active task counters.

---

## 📐 Productivity Score Formula
$$\text{Score} = \left( \text{Completion Ratio} \times 0.40 + \text{Deadline Perf} \times 0.25 + \text{Speed Score} \times 0.20 + (1 - \text{Overdue Ratio}) \times 0.15 \right) \times 100$$

---

## 💻 API Endpoints
- `GET /api/dashboard/summary` — Overview metrics & system score
- `GET /api/dashboard/productivity` — Daily trend data with date, user, and project filters
- `GET /api/dashboard/tasks-by-status` — Count of tasks grouped by status
- `GET /api/dashboard/tasks-by-priority` — Count of tasks grouped by priority
- `GET /api/dashboard/project-progress` — Per-project task progress percentages
- `GET /api/dashboard/user-productivity` — Per-developer productivity scores & ranks
- `GET /api/dashboard/recent-activity` — Activity log audit feed
- `GET /api/dashboard/upcoming-deadlines` — Overdue and upcoming task deadlines
