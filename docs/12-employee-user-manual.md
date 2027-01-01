# 12 — Employee User Manual

> **Navigation:** [11 Admin Manual](./11-admin-user-manual.md) · **12 Employee Manual** · [13 External APIs](./13-external-api-integration-documentation.md) · [README](../README.md)

## Table of Contents

- [1. Getting Started & Onboarding](#1-getting-started--onboarding)
- [2. Employee Workspace Overview](#2-employee-workspace-overview)
- [3. Viewing Customers & My Projects](#3-viewing-customers--my-projects)
- [4. Working on My Tasks (`PF-XXX`)](#4-working-on-my-tasks-pf-xxx)
- [5. Submitting Daily Work Follow-ups](#5-submitting-daily-work-follow-ups)
- [6. Using Issues & Follow-ups (Tickets & Bugs)](#6-using-issues--follow-ups-tickets--bugs)
- [7. Collaborating in IssueFlow](#7-collaborating-in-issueflow)
- [8. Personal To-Do, Workload Reports, History & Profile](#8-personal-to-do-workload-reports-history--profile)

---

## 1. Getting Started & Onboarding

Depending on how your administrator onboarded you:
- **Invitation Link (`/invite/<token>`)**: Open the one-time invite URL provided by your administrator before it expires (7 days), enter a strong password, confirm it, and submit. You are redirected to `/login` with your account activated.
- **Email + Password or Temporary Password**: Sign in on `/login`.
- **Single Sign-On (Keycloak / Google)**: Click **Continue with Keycloak** or **Continue with Google** if configured by your workspace.

---

## 2. Employee Workspace Overview

After login, you land on **Dashboard (`/employee`)**. Use the collapsible left sidebar (`EmployeeSidebar`) to access:
- **Customers (`/employee/customers`)**: Customers & branches associated with your assigned projects and tasks.
- **My Projects (`/employee/projects`)**: Active/historical projects where you are a project member.
- **My Tasks (`/employee/tasks`)**: Your assigned tasks (`PF-XXX`) and quick update controls.
- **Issues & Follow-ups (`/employee/issues`)**: Tickets tab & Project Bugs tab.
- **IssueFlow (`/employee/issueflow`)**: Customer issue tracking workspace.
- **Daily Follow-up (`/employee/daily-followup`)**: Daily work log submission and review status history.
- **My To-Do (`/employee/todo`)**: Private personal checklist.
- **My History (`/employee/history`)**, **Notifications (`/employee/notifications`)**, **My Workload (`/employee/reports`)**, and **Profile (`/employee/profile`)**.

---

## 3. Viewing Customers & My Projects

1. Open **My Projects (`/employee/projects`)** to view assigned projects, deadlines, team rosters, and linked customer/branch details.
2. Click any project (`/employee/projects/[id]`) to view its task list, official Admin comments, and activity feed.
3. Open **Customers (`/employee/customers`)** to inspect customer/branch operational context (`Branch story`, contact details, related tasks/issues).

---

## 4. Working on My Tasks (`PF-XXX`)

1. Open **My Tasks (`/employee/tasks`)**. *(Note: navigating to `/employee/board` automatically redirects here.)*
2. **Quick Status Checkbox**: On active tasks (`TODO` / `IN_PROGRESS` / `IN_REVIEW`), click the quick checkbox (`EmployeeTaskQuickCheckbox`) to toggle submitting a task for Admin review (`IN_REVIEW`) or moving it back to `IN_PROGRESS`. Completed (`DONE`) tasks remain locked until reviewed by an Admin.
3. **Full Work Actions (`/employee/tasks/[id]`)**:
   - **Start Work**: Move a `TODO` task to `IN_PROGRESS`.
   - **Progress & Work Update**: Adjust progress (`0–100%` when not synced to subtasks), enter a progress comment, and either save or click **Submit for Review** (`IN_REVIEW`).
   - **Edit Allowed Details**: Update task Title, Description, Labels, or add a Work Note (Admins retain exclusive control over priority, deadlines, and reassignment).
   - **Subtasks & Story Collaboration**: Project members can add subtasks (`PF-XXX`), toggle subtask statuses (`TODO`/`IN_PROGRESS`/`DONE`), post threaded comments, and upload attachments (up to `MAX_UPLOAD_SIZE_MB`, default `10 MB`).

---

## 5. Submitting Daily Work Follow-ups

1. Open **Daily Follow-up (`/employee/daily-followup`)**.
2. Select `Entry Date` (defaults to today; past dates are blocked unless Admin enables backdating), an assigned `Project`, and optionally an assigned `Task`.
3. Fill in `Work Completed` (required), plus optional `Work in Progress`, `Issues Faced`, `Blockers`, `Follow-up Required`, `Tomorrow's Plan`, `Time Spent (hours/minutes)`, `Reported Issue`, and supporting file attachments.
4. Submit the log. If `Blockers` or `Follow-up Required` are filled, its initial status becomes `FOLLOW_UP_NEEDED`; admins are notified immediately and you receive a notification when they review it.

---

## 6. Using Issues & Follow-ups (Tickets & Bugs)

1. Open **Issues & Follow-ups (`/employee/issues`)**:
   - **Tickets Tab**: Raise new tickets (`New Ticket` -> `/employee/issues/new`) routed to a Department (`BLOCKER`, `TECHNICAL_ISSUE`, `TASK_DELAY`, `REQUIREMENT_CLARIFICATION`, `FOLLOW_UP`, `OTHER`) for an authorized Customer/Project. If a ticket is routed to your own department, you can assign it within your department, transition its status, record `Resolution Details`, and post immutable notes. Reporters can close (`CLOSED`) or reopen (`OPEN`) `RESOLVED` tickets.
   - **Bugs Tab (`?view=bugs`)**: Report bugs linked to your assigned projects (`/employee/issues/new?type=bug`), document reproduction steps, update bug progress, submit fixes (`READY_FOR_REVIEW`), and peer-review another teammate's fix (`VERIFIED` or `CHANGES_REQUESTED`). You cannot approve your own bug fix submission.

---

## 7. Collaborating in IssueFlow

1. Open **IssueFlow (`/employee/issueflow`)** to view and search customer issues across organizations.
2. Create issues (`Create Issue`), update status (`OPEN` / `PENDING` / `IN_PROGRESS` / `CLOSED`) or priority (`P1`–`P4`), assign teammates, escalate issues with a reason, and upload attachments (`/employee/issueflow/[id]`).
3. When posting comments, choose whether the comment is **Internal** (internal team only) or **Public / Shared** (visible on external client Share Portal links). Mention teammates with `@Full Name` to notify them.
   - Note: Setting customer prefixes, managing external Share Links, deleting issues, and Excel import/export are restricted to Administrators.

---

## 8. Personal To-Do, Workload Reports, History & Profile

- **My To-Do (`/employee/todo`)**: Create, edit, prioritize, change status (`PENDING` / `IN_PROGRESS` / `COMPLETED`), toggle checkboxes, and delete your private reminders.
- **My Workload (`/employee/reports`)**: Inspect your personal completion rate, priority/status breakdown, overdue count, and trend charts across `7d`, `30d`, `90d`, or `custom` windows.
- **My History (`/employee/history`)** & **Notifications (`/employee/notifications`)**: Review activity logs scoped to your projects/tasks/tickets and mark unread notifications as read.
- **Profile (`/employee/profile`)**: Update your display name, phone number, and upload/remove a JPG profile picture (`< 10 MB`). Role, Employee ID, Department, Designation, and Joining Date are read-only and managed by Admins.
