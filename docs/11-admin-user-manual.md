# 11 — Admin User Manual

> **Navigation:** [10 Testing](./10-testing-documentation.md) · **11 Admin Manual** · [12 Employee Manual](./12-employee-user-manual.md) · [13 External APIs](./13-external-api-integration-documentation.md)

## Table of Contents

- [1. Logging In as Administrator](#1-logging-in-as-administrator)
- [2. Navigating the Admin Workspace](#2-navigating-the-admin-workspace)
- [3. Managing Customers & Branches](#3-managing-customers--branches)
- [4. Managing Employees & Onboarding](#4-managing-employees--onboarding)
- [5. Managing Projects & Team Membership](#5-managing-projects--team-membership)
- [6. Creating, Tracking & Reviewing Tasks](#6-creating-tracking--reviewing-tasks)
- [7. Managing Issues & Follow-ups (Tickets & Bugs)](#7-managing-issues--follow-ups-tickets--bugs)
- [8. Managing IssueFlow & Customer Share Links](#8-managing-issueflow--customer-share-links)
- [9. Reviewing Daily Follow-ups](#9-reviewing-daily-follow-ups)
- [10. Reports, History & Settings](#10-reports-history--settings)

---

## 1. Logging In as Administrator

1. Navigate to `/login`.
2. Sign in using either:
   - Your administrator email and password, or
   - **Continue with Keycloak** / **Continue with Google** (if enabled in `.env`).
3. You are automatically routed via `/auth/redirect` to `/admin`.

---

## 2. Navigating the Admin Workspace

The left sidebar (`AdminSidebar`) provides access to all operational modules:
- **Dashboard (`/admin`)**: KPI summary cards, task status & project progress charts, employee workload chart, upcoming deadlines, quick actions, and recent activity.
- **Global Search (`Ctrl+K`)**: Press `Ctrl+K` or click the top search bar to jump to any customer (`CUS-*`), branch (`BRN-*`), project, task (`PF-*`), ticket/bug (`TCK-*`/`BUG-*`), or employee.
- **Notification Bell**: Displays unread count and recent alerts; click **Notifications (`/admin/notifications`)** for full history or to manually run an **Overdue Task Check**.

---

## 3. Managing Customers & Branches

1. Open **Customers (`/admin/customers`)** -> click **New Customer** (`/admin/customers/new`).
2. Enter Customer Name, Official Email (both checked for duplicates), optional Contact Person, Phone, Industry, Website, Address, and Notes.
3. Under **Branches & Locations**, click **+ Add Branch** to create primary branches (`BRN-XXX`) and nested sub-branches, including city/state/country and branch story notes.
4. Click into any customer row (`/admin/customers/[id]`) to view consolidated projects, tasks, issues, branches, IssueFlow prefix configuration, and Share Links.
5. Use **Archive** to mark inactive customers/branches (`INACTIVE`) without breaking historical projects or issues.

---

## 4. Managing Employees & Onboarding

1. Open **Employees (`/admin/employees`)** -> click **New Employee** (`/admin/employees/new`).
2. Enter Name, unique Employee ID, Email, Phone, Department (auto-creates a matching `Department` if new), Designation, and Joining Date.
3. Select an **Onboarding Mode**:
   - **Direct Password**: Set initial credentials immediately.
   - **Temporary Password**: Generates a one-time random temporary password shown once after creation.
   - **Invite Link**: Generates a 7-day `/invite/<token>` URL to share directly with the employee.
4. On `/admin/employees/[id]`, you can **Activate/Deactivate** login access, regenerate an unaccepted invite, or **Delete** (automatically soft-deletes accounts with historical work so audit logs stay intact).

---

## 5. Managing Projects & Team Membership

1. Open **Projects (`/admin/projects`)** -> click **New Project** (`/admin/projects/new`).
2. Select an **Active Customer** (or click the inline "+ New Customer" flow to register one without leaving the page), optionally choose an **Active Branch**, set Status (`PLANNING`, `ACTIVE`, `IN_PROGRESS`, `ON_HOLD`, `COMPLETED`, `ARCHIVED`), dates, progress (`0–100%`), and assign Employees.
3. On `/admin/projects/[id]`:
   - Add or remove project members (newly added members receive a `PROJECT_ASSIGNED` notification).
   - Post official project comments (`ProjectComment`) and select which members to notify.
   - Archive completed/cancelled projects from Controls without losing tasks.

---

## 6. Creating, Tracking & Reviewing Tasks

1. Open **Tasks (`/admin/tasks`)** -> click **New Task** (`/admin/tasks/new`).
2. Choose Project, optional Customer Branch, Priority (`LOW`, `MEDIUM`, `HIGH`, `URGENT`), Assignee (restricted to current `ProjectMember`s), Dates, Labels, and whether to sync progress automatically from subtasks. Each saved task gets a sequential `PF-XXX` key.
3. **Reviewing Employee Submissions**:
   - Filter tasks by status `IN_REVIEW` or click review notifications.
   - Open `/admin/tasks/[id]` and either **Approve** (marks `DONE`, records completion timestamp, notifies employee) or **Request Changes** (returns to `IN_PROGRESS` with mandatory feedback note).

---

## 7. Managing Issues & Follow-ups (Tickets & Bugs)

1. Open **Issues & Follow-ups (`/admin/issues`)**.
2. Toggle between tabs at the top-right:
   - **Tickets (`TCK-XXX`)**: Filter by department, priority, status, customer, branch, or overdue status. Open any ticket to route it to another Department, assign an owner, update priority, transition status, record `Resolution Details`, post notes, or upload attachments.
   - **Bugs (`BUG-XXX`)**: Switch to `?view=bugs`. View reproduction steps (`Steps to Reproduce`, `Expected Result`, `Actual Result`), assign developers or reviewers, review fixes in `READY_FOR_REVIEW` (with explicit Admin self-approval override checkbox if approving your own submission), verify (`VERIFIED`), and close (`CLOSED`).

---

## 8. Managing IssueFlow & Customer Share Links

1. Open **IssueFlow (`/admin/issueflow`)**.
2. Click **Create Issue** to log a customer-scoped issue (`<PREFIX>-0001`), set priority (`P1`–`P4`), due date, assignee, and branch.
3. Open an issue detail page (`/admin/issueflow/[id]`) to:
   - Reassign owner or **Escalate** with a required reason (`CustomerIssueEscalation`).
   - Post **Internal** comments (hidden from customer links) or **Public / Shared** comments (visible on share portals), using `@Name` mentions to notify colleagues.
   - Attach files and mark them **Shareable** if external clients should see them.
4. **Customer Prefixes & Share Portals**:
   - Set a customer's `issueKey` prefix (e.g., `ACME`) and generate Share Links (`/share/<token>`) with `READ`, `COMMENT`, or `UPLOAD` permissions, optional expiry, optional access code (shown once on creation), and optional email allow-list.
5. **Bulk Excel Import / Export**:
   - Click **Download Template** (`GET /api/issueflow/import-template`), populate rows, run **Dry Run** preview via **Import `.xlsx`**, then commit import.
   - Export filtered/selected issues as `.csv`, `.xlsx`, or `.json`.

---

## 9. Reviewing Daily Follow-ups

1. Open **Daily Follow-ups (`/admin/daily-followups`)** to filter employee submissions by date, project, or status (`SUBMITTED`, `FOLLOW_UP_NEEDED`, `REVIEWED`, `RESOLVED`).
2. Click an entry (`/admin/daily-followups/[id]`) to review completed work, blockers, time logged, and attachments; update status and add an `Admin Note` (emits `DAILY_FOLLOWUP_REVIEWED` notification).

---

## 10. Reports, History & Settings

- **Reports (`/admin/reports`)**: Choose `7d`, `30d`, `90d`, or `Custom` range, filter by employee/project/customer/branch, inspect charts & workload tables, and export **CSV** or **PDF**.
- **History (`/admin/history`)**: Search global audit activity across customers, branches, projects, tasks, and issues.
- **My To-Do (`/admin/todo`)**: Private personal checklist for admin reminders.
- **Settings (`/admin/settings`)**: Upload admin JPG avatar (`< 10 MB`), toggle **Allow Backdated Daily Follow-ups**, customize **Ticket & Bug Notification Rules**, and inspect live PostgreSQL / Auth / Storage / Cron diagnostics.
