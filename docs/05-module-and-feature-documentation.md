# 05 — Module and Feature Documentation

> **Navigation:** [04 Database Schema](./04-database-schema-and-relationships.md) · **05 Modules & Features** · [06 Roles & Permissions](./06-admin-and-employee-roles-and-permissions.md) · [07 API Documentation](./07-api-documentation.md)

## Table of Contents

- [1. Customers & Branches (Sub-Branches)](#1-customers--branches-sub-branches)
- [2. Projects](#2-projects)
- [3. Tasks & Subtasks (Stories)](#3-tasks--subtasks-stories)
- [4. Employees & Onboarding](#4-employees--onboarding)
- [5. Issues & Follow-ups: Tickets (`TCK-XXX`)](#5-issues--follow-ups-tickets-tck-xxx)
- [6. Issues & Follow-ups: Project Bugs (`BUG-XXX`)](#6-issues--follow-ups-project-bugs-bug-xxx)
- [7. IssueFlow (`<PREFIX>-0001`) & Customer Share Portal](#7-issueflow-prefix-0001--customer-share-portal)
- [8. Daily Follow-ups](#8-daily-follow-ups)
- [9. Personal To-Do List](#9-personal-to-do-list)
- [10. Notifications & Overdue Task Detection](#10-notifications--overdue-task-detection)
- [11. History & Activity Logs](#11-history--activity-logs)
- [12. Reports & Exports](#12-reports--exports)
- [13. Global Search (`Ctrl+K`)](#13-global-search-ctrlk)
- [14. Features Explicitly Not Implemented](#14-features-explicitly-not-implemented)

---

## 1. Customers & Branches (Sub-Branches)

**Implemented Files**: `src/lib/customers.ts`, `src/app/actions/customers.ts`, `src/lib/validations/customer.ts`, `/admin/customers/**`, `/employee/customers/**`

### Functional Workflow
1. **Customer Registration**:
   - Admins create customers with auto-generated sequential codes (`CUS-001`, `CUS-002`, ...) via `generateNextCustomerCode()`.
   - Enforces case-insensitive duplicate checks on both `name` and `email`.
   - Supports inline creation (`createInlineCustomerAction`) directly inside the Project creation/edit screen without losing unsaved project form state.
2. **Branch & Sub-Branch Hierarchy**:
   - Each customer can contain multiple primary branches (`BRN-001`, ...) and one level of nested sub-branches (`parentBranchId` pointing to a parent branch).
   - Stores physical address, `city`, `state`, `country`, branch contact info, status (`ACTIVE`/`INACTIVE`), and a freeform operational `story`.
3. **Archiving vs. Deletion**:
   - Archiving a customer or branch sets `status = INACTIVE` and `archivedAt` while retaining all historical projects, tasks, tickets, and IssueFlow issues.
   - Attempting to delete a branch (`deleteCustomerBranchAction`) automatically archives it instead if it has linked projects, tasks, issues, or sub-branches.

---

## 2. Projects

**Implemented Files**: `src/lib/projects.ts`, `src/app/actions/projects.ts`, `src/lib/validations/project.ts`, `/admin/projects/**`, `/employee/projects/**`

### Functional Workflow
1. **Customer & Branch Binding**: New projects require an `ACTIVE` registered `customerId` and optionally scope to an `ACTIVE` branch belonging to that customer. Legacy projects can be linked afterward via `assignProjectCustomerAction`.
2. **Team Membership (`ProjectMember`)**: Admins add or remove active `EMPLOYEE` accounts. Adding a new member emits a `PROJECT_ASSIGNED` notification and logs `"Employee added"` in `Activity`.
3. **Lifecycle Status & Progress**:
   - Valid `ProjectStatus` values: `PLANNING`, `ACTIVE`, `IN_PROGRESS`, `ON_HOLD`, `COMPLETED`, `ARCHIVED`.
   - Admins can adjust deadlines (validated against `startDate`), update progress percentage (`0–100`), or archive projects (`archiveProjectAction` sets `archivedAt` rather than deleting work history).
4. **Project Collaboration**: Admins can post project-level comments (`ProjectComment`, immutable once posted) and selectively notify project members (`notifyUserIds`). Project-level file attachments are intentionally blocked by `/api/attachments/upload`, which requires attachments on tasks, follow-ups, or issues.

---

## 3. Tasks & Subtasks (Stories)

**Implemented Files**: `src/lib/tasks.ts`, `src/app/actions/tasks.ts`, `src/lib/task-utils.ts`, `/admin/tasks/**`, `/employee/tasks/**`

### Functional Workflow
1. **Atomic Keying**: Every task/story and subtask receives a sequential `PF-001` `issueKey` generated via raw SQL upsert on `TaskCounter`.
2. **Assignee Scoping**: Tasks can only be assigned to active `EMPLOYEE` accounts who belong to the task's `ProjectMember` list.
3. **Employee Execution Workflow**:
   - Employees see a quick completion checkbox (`EmployeeTaskQuickCheckbox.tsx`), inline progress slider + work comment + review submission panel (`EmployeeTaskWorkPanel.tsx`), and scoped detail editing (title, description, labels).
   - Valid employee transitions (`canEmployeeTransitionStatus`):
     - `TODO` -> `IN_PROGRESS` (quick checkbox sets `IN_REVIEW` when checking off an incomplete task, or employees submit via work panel)
     - `IN_PROGRESS` <-> `IN_REVIEW`
   - Employees **cannot** directly set a task to `DONE`, reassign owners, or alter administrative priority/deadlines.
4. **Admin Review & Approval**:
   - Admins review `IN_REVIEW` tasks (`reviewTaskAction`) with `"approve"` (-> `DONE`, sets `completedAt` and `reviewedAt`, emits `TASK_APPROVED`) or `"request_changes"` (-> `IN_PROGRESS` with feedback note, emits `TASK_CHANGES_REQUESTED`).
5. **Subtasks & Progress Sync**:
   - Project members and admins can attach subtasks (`parentTaskId`) and toggle `syncProgressWithSubtasks`. When enabled, parent story `progress` automatically recalculates as `Math.round((doneSubtasks / totalSubtasks) * 100)`.
6. **Attachments & Threaded Comments**:
   - Task comments (`TaskComment`) support single-level threaded replies, author-only editing (`editCommentAction`), and author/Admin deletion (`deleteCommentAction`).

---

## 4. Employees & Onboarding

**Implemented Files**: `src/lib/employees.ts`, `src/app/actions/employees.ts`, `src/app/actions/invite.ts`, `/admin/employees/**`, `/invite/[token]`, `/employee/profile`

### Functional Workflow
1. **Department Normalization**: `resolveOrCreateDepartmentId()` automatically resolves or creates matching `Department` records from an employee's department string.
2. **Three Onboarding Modes** (`createEmployeeAction`):
   - `password`: Hashes an Admin-provided initial password with `bcryptjs` (12 rounds).
   - `temp_password`: Generates a random temporary password and sets `mustChangePassword = true`.
   - `invite`: Generates a cryptographic token whose SHA-256 hash is stored in `EmployeeInvite` (7-day expiration). The admin shares `/invite/<token>`, where `acceptInviteAction` lets the employee set their password and sets `emailVerified`.
3. **Soft Delete vs. Hard Delete (`deleteEmployeeAction`)**:
   - If the employee has any tasks, comments, attachments, created projects, follow-ups, or activities, they are **soft-deleted** (`deletedAt`, `isActive = false`), unassigned from open non-`DONE` tasks (creating `TaskHistory`), and removed from `ProjectMember`.
   - Only accounts with zero historical records are hard-deleted.
4. **Self-Service Profile**: Employees can update their name, phone, and JPG profile avatar (`updateEmployeeProfileAction`) on `/employee/profile`.

---

## 5. Issues & Follow-ups: Tickets (`TCK-XXX`)

**Implemented Files**: `src/lib/issues.ts`, `src/app/actions/issues.ts`, `/admin/issues`, `/employee/issues`

### Functional Workflow
1. **Ticket Creation**: Any authenticated Admin or Employee raises a ticket (`TCK-001`, ...) categorized by `IssueType` (`BLOCKER`, `TECHNICAL_ISSUE`, `TASK_DELAY`, `REQUIREMENT_CLARIFICATION`, `FOLLOW_UP`, `OTHER`), `IssuePriority` (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), target `Department`, authorized `Customer`, optional `CustomerBranch`, and optional `Project`/`Task`.
2. **Department Routing & Ownership**:
   - Admins can route tickets between departments (`reassignIssueDepartmentAction`) or assign any active employee.
   - Employees belonging to the assigned `departmentId` can assign the ticket within their department and transition its status.
3. **Ticket Status Lifecycle**:
   - `OPEN` -> `ASSIGNED` -> `IN_PROGRESS` <-> `WAITING_FOR_EMPLOYEE` -> `RESOLVED` -> `CLOSED` (reporters can confirm `CLOSED` or reopen `RESOLVED` tickets back to `OPEN`).
4. **Audit & Notifications**: Uses `IssueNote`, `IssueHistory`, `Activity`, and `WorkspaceSettings` notification rules (`ticketNotifyAdmins`, `ticketNotifyDepartment`, `ticketNotifyProjectMembers`).

---

## 6. Issues & Follow-ups: Project Bugs (`BUG-XXX`)

**Implemented Files**: `src/lib/bugs.ts`, `src/app/actions/bugs.ts`, `/admin/issues?view=bugs`, `/employee/issues?view=bugs`

### Functional Workflow
1. **Collaborative Project Bugs**: Stored in `Issue` with `kind = BUG` and sequential `BUG-001` keys. Requires a linked `Project` (and only members of that project or Admins can view, edit, comment, or submit fixes).
2. **Reproduction Metadata**: Captures `reproductionSteps`, `expectedResult`, `actualResult`, manual `progress` (`0–100%`), optional Story (`taskId`), assignee, and `reviewerId`.
3. **Peer Code/Fix Review**:
   - Developers submit a fix (`submitBugForReviewAction`) -> status transitions to `READY_FOR_REVIEW`.
   - Another project member or an Admin reviews (`reviewBugDecisionAction`): `"approve"` -> `VERIFIED` (`progress = 100`, sets `resolvedAt`); `"request_changes"` -> `IN_PROGRESS` with mandatory review comment.
   - **Self-Approval Guard**: Employees cannot approve their own bug submission; Admins can only approve their own submission when explicitly confirming `adminOverrideSelfApprove`.

---

## 7. IssueFlow (`<PREFIX>-0001`) & Customer Share Portal

**Implemented Files**: `src/lib/issueflow.ts`, `src/lib/issueflow-share.ts`, `src/lib/issueflow-utils.ts`, `src/app/actions/issueflow.ts`, `/admin/issueflow/**`, `/employee/issueflow/**`, `/share/[token]/**`

### Functional Workflow
1. **Per-Customer Prefix & Counter**: Customers have an optional unique `issueKey` (2–10 uppercase alphanumeric chars, e.g., `ACME`). Issues display as `ACME-0001` (falling back to `customerCode` if `issueKey` is unset).
2. **Status & Priority**: Uses `OPEN`, `PENDING`, `IN_PROGRESS`, `CLOSED` and priorities `P1`, `P2`, `P3`, `P4`. Closing sets `closedAt`; reopening clears it. Admins can archive (`archivedAt`) or permanently delete (`deleteCustomerIssueAction`).
3. **Concurrency, Assignments & Escalations**:
   - Updates compare `expectedUpdatedAt` to detect concurrent edits and prompt conflict refresh.
   - Records `CustomerIssueAssignment` and `CustomerIssueEscalation` audit records alongside `CustomerIssueActivity` and `Notification`.
4. **Comments, `@Mentions` & Dual Visibility**:
   - Internal users mark comments as `internal: true` (internal team only) or `internal: false` (visible on shared customer portals).
   - `@Full Name` tokens automatically notify matched active users (`CUSTOMER_ISSUE_COMMENT`).
5. **Excel (`.xlsx`) Import / Export & CSV / JSON Export**:
   - Admins download `.xlsx` templates (`GET /api/issueflow/import-template`), preview/dry-run or import up to `.xlsx` sheets (`POST /api/issueflow/import`), and export filtered or selected issues as `.csv`, `.xlsx`, or `.json` (`GET /api/issueflow/export`).
6. **External Customer Share Links (`/share/[token]`)**:
   - Admins create share links per customer (`SharePermission`: `READ`, `COMMENT`, `UPLOAD`) with optional expiration date, optional 6+ char access code (hashed via `scrypt`), and optional recipient email allow-list (`ShareLinkRecipient`).
   - Visitors verify via `POST /api/share/[token]/verify`, receive a 7-day HMAC-SHA256 `httpOnly` cookie, browse non-archived customer issues, view non-internal comments, and (if permitted) post shared comments or upload shareable attachments.

---

## 8. Daily Follow-ups

**Implemented Files**: `src/lib/daily-followup.ts`, `src/app/actions/daily-followup.ts`, `/employee/daily-followup`, `/admin/daily-followups/**`

- Employees document daily work (`entryDate`, assigned `projectId`, optional assigned `taskId`, `workCompleted`, `workInProgress`, `issuesFaced`, `blockers`, `followUpRequired`, `tomorrowsPlan`, hours/minutes spent, `reportedIssue`, plus file attachments).
- Backdated dates (`entryDate < today` in `Asia/Kolkata`) are blocked unless Admin enables `allowBackdatedFollowups` in `/admin/settings`.
- Entries flagging `blockers` or `followUpRequired` automatically start as `FOLLOW_UP_NEEDED`; others start as `SUBMITTED`. Admins review and transition to `REVIEWED` or `RESOLVED` with an optional `adminNote`.

---

## 9. Personal To-Do List

**Implemented Files**: `src/app/actions/todo.ts`, `src/components/employee/PersonalTodoClient.tsx`, `/admin/todo`, `/employee/todo`

- Strictly private per-user task organizer (`userId` ownership checked on every read, toggle, status change, update, and delete).
- Tracks `title`, `description`, `notes`, `priority` (`LOW`/`MEDIUM`/`HIGH`/`URGENT`), `status` (`PENDING`/`IN_PROGRESS`/`COMPLETED`), `isCompleted`, and `dueDate`.

---

## 10. Notifications & Overdue Task Detection

**Implemented Files**: `src/lib/notifications.ts`, `src/lib/overdue-detector.ts`, `src/app/actions/notifications.ts`, `NotificationBell.tsx`

- Top-bar bell displays unread count and latest 8 notifications; dedicated `/admin/notifications` and `/employee/notifications` pages provide paginated filtering (`all` / `unread`) and mark-read actions.
- **Overdue Scanner**: `runOverdueTaskDetection()` queries non-`DONE` tasks in non-`ARCHIVED` projects where `dueDate < now`, writing idempotent `TASK_OVERDUE` (`URGENT`) notifications for admins, assignees, and creators keyed by `overdue:<taskId>:<YYYY-MM-DD>:<recipientId>`. Can be triggered by Admins in UI, `npm run cron:overdue`, or `POST /api/cron/overdue-tasks`.

---

## 11. History & Activity Logs

**Implemented Files**: `src/lib/history.ts`, `/admin/history`, `/employee/history`

- Centralized paginated feed over `Activity`, cross-referenced with `Customer`, `CustomerBranch`, `Project`, `Task`, `Issue`, and actor (`User`).
- Supports keyword search and filtering by customer, branch, project, and category. Employees only see activity on records they acted on or are assigned/member to.

---

## 12. Reports & Exports

**Implemented Files**: `src/lib/reports.ts`, `src/lib/reports-types.ts`, `src/lib/report-export.ts`, `/admin/reports`, `/employee/reports`, `GET /api/reports/export`

- Aggregates task completion rates, status/priority breakdowns, deadline adherence, daily trend buckets, per-project metrics, and per-employee workload across `7d`, `30d`, `90d`, or `custom` date ranges filtered by employee, project, customer, and branch.
- Admins export filtered datasets to **CSV** (RFC 4180 + formula-prefix neutralization) or multi-page **PDF** (`buildReportPdf`). Employees view personal workload metrics on `/employee/reports` without export access.

---

## 13. Global Search (`Ctrl+K`)

**Implemented Files**: `src/lib/search-query.ts`, `src/lib/search.ts`, `src/app/api/search/route.ts`, `src/components/search/GlobalSearch.tsx`

- Unified search across `CUSTOMER`, `BRANCH`, `PROJECT`, `TASK`, `ISSUE_KEY` (`TCK-*`/`BUG-*`), and `EMPLOYEE` (Admin only). Enforces role-based visibility predicates on every category.

---

## 14. Features Explicitly Not Implemented

| Feature | Actual Codebase Status |
| --- | --- |
| Employee Kanban Drag-and-Drop Route (`/employee/board`) | **NOT IMPLEMENTED** — redirects immediately to `/employee/tasks`. |
| Automated Email Password Reset (`/forgot-password`) | **NOT IMPLEMENTED** — displays administrator contact instructions only. |
| Outbound Email / SMTP Delivery | **NOT IMPLEMENTED** — no email transport; invite links & notifications are DB/UI only. |
| S3 Object Storage Driver (`STORAGE_DRIVER=s3`) | **NOT IMPLEMENTED** — `getStorageStatus()` returns SDK missing error; use `STORAGE_DRIVER=local`. |
| In-App Real-Time WebSockets / SSE Push | **NOT IMPLEMENTED** — UI uses Server Component revalidation & manual/route navigation refreshes. |
| Multi-tenant Organization Separation | **NOT IMPLEMENTED** — single `WorkspaceSettings` singleton (`id = "default"`). |
