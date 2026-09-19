# Task 4 — AI-Powered Project & Task Management Platform

## 📌 Overview
Task 4 introduces AI-assisted developer workflows into the platform. All AI capabilities are exposed via REST APIs with structured JSON output and safety confirmation rules before database mutations.

---

## 🤖 AI Capability Suite

### 1. AI Project Generator (`POST /api/ai/generate-project`)
- **Input**: High-level prompt (e.g. *"Build a SaaS Billing & Invoicing Engine"*).
- **Output**: Structured project plan containing estimated duration, architecture tags, and 5–10 recommended milestone tasks.
- **Safety**: Generates a preview first; tasks are only written to the database upon explicit user confirmation (`Save to DB`).

### 2. AI Task Breakdown Engine (`POST /api/ai/breakdown-task`)
- **Input**: Complex task title & context.
- **Output**: 3–5 subtasks broken down with effort estimations (`1-2 hours`, `3-5 hours`, etc.) and implementation instructions.

### 3. AI Priority Advisor (`POST /api/ai/recommend-priority`)
- **Input**: Task details, blocker flag, due date urgency.
- **Output**: Recommended priority level (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`) with confidence score and risk explanation.

### 4. AI Project Health & Risk Analyzer (`POST /api/ai/project-summary`)
- **Input**: Project ID.
- **Output**: Health status (`GOOD`, `AT_RISK`, `CRITICAL`), progress ratio, and list of key risk factors (overdue task accumulation, bottleneck assignees).

### 5. AI Productivity Insights (`POST /api/ai/productivity-insights`)
- **Input**: Timeframe parameter (`this_week`, `this_month`).
- **Output**: Workload bottleneck detection, velocity score analysis, and actionable productivity tips.
