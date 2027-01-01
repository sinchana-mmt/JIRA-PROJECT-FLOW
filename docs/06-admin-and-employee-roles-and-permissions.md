# 06 — Admin and Employee Roles and Permissions

> **Navigation:** [05 Modules](./05-module-and-feature-documentation.md) · **06 Roles & Permissions** · [07 API Documentation](./07-api-documentation.md) · [08 Docker Deployment](./08-docker-architecture-and-deployment.md)

## Table of Contents

- [1. Role Model Overview](#1-role-model-overview)
- [2. Route-Level & Proxy Enforcement](#2-route-level--proxy-enforcement)
- [3. Keycloak Role Synchronization Rules](#3-keycloak-role-synchronization-rules)
- [4. Module-by-Module Permissions Matrix](#4-module-by-module-permissions-matrix)
- [5. External Share Link Permission Tiers](#5-external-share-link-permission-tiers)

---

## 1. Role Model Overview

ProjectFlow enforces a strict two-role internal authorization model (`enum Role` in `prisma/schema.prisma`):
- **`ADMIN`**: Full workspace governance, master-data creation, user provisioning, IssueFlow sharing/import/export, reporting exports, notification rule configuration, and cross-department issue routing.
- **`EMPLOYEE`**: Scoped execution portal restricted to assigned projects, assigned or project-member stories/bugs, department ticket queues, shared customer context, personal daily follow-ups, personal workload, and personal to-do items.

Additional contextual permissions exist at the record level for Employees:
- **Project Membership (`ProjectMember`)**
- **Task Assignment (`Task.assigneeId`)**
- **Department Membership (`User.departmentId`)**
- **Ownership (`PersonalTodo.userId`, `Attachment.uploaderId`, `*Comment.authorId`, `Issue.reportedById`)**

---

## 2. Route-Level & Proxy Enforcement

1. **Edge Request Proxy (`src/proxy.ts`)**:
   - Unauthenticated access to `/admin/**` or `/employee/**` triggers `307 Redirect -> /login`.
   - `/share/**`, `/api/share/**`, `/api/auth/**`, `/api/cron/overdue-tasks`, `/invite/**`, and `/auth/redirect` pass through Proxy to their route-specific guards.
   - Authenticated users hitting `/`, `/login`, or `/register` are redirected to `/admin` or `/employee`.
2. **Server Component & Action Guards (`src/lib/auth.ts`)**:
   - `getCurrentUser()` verifies both the signed Auth.js JWT and live PostgreSQL state (`isActive === true && deletedAt === null`).
   - `requireRole(Role.ADMIN)` on all `/admin/**` layouts and admin-only actions redirects `EMPLOYEE` users back to `/employee`.
   - `requireRole(Role.EMPLOYEE)` on all `/employee/**` layouts redirects `ADMIN` users back to `/admin`.
   - Soft-deleted or deactivated employees lose access immediately on their next server request or API call.

---

## 3. Keycloak Role Synchronization Rules

Implemented in `src/auth.ts`:
- When authenticating via Keycloak OIDC, `extractKeycloakRole(profile)` reads `profile.realm_access.roles` (and fallback `profile.roles`):
  - Contains `"admin"` (case-insensitive) -> `Role.ADMIN`
  - Contains `"employee"` (case-insensitive) -> `Role.EMPLOYEE`
- **Existing Users**: If the user exists in PostgreSQL, their database `role` is preserved **unless** Keycloak carries a non-empty `realm_access.roles` role mapping, in which case `user.role` is synchronized on login.
- **Auto-Provisioned Users**: If a Keycloak-verified email does not yet exist in PostgreSQL, `signIn()` creates an active `User` with `role` derived from Keycloak (defaulting to `EMPLOYEE` if no role claim is present).
- **Inactive/Soft-Deleted Guard**: If the matched `User` has `isActive: false` or `deletedAt !== null`, sign-in fails with `?error=AccountInactive`.

---

## 4. Module-by-Module Permissions Matrix

| Capability / Action | `ADMIN` | `EMPLOYEE` | Enforced In |
| --- | --- | --- | --- |
| **Customers & Branches** | | | |
| View customers & branch hierarchy | All customers & branches | Only customers/branches linked to assigned projects or tasks (`buildEmployeeCustomerAccessWhere`) | `src/lib/customers.ts` |
| Create/Edit/Archive Customers & Branches | Allowed | Denied (`requireRole(ADMIN)`) | `src/app/actions/customers.ts` |
| **Employees & Invites** | | | |
| View directory, create/edit/toggle/delete/invite | Allowed (`EMPLOYEE` targets only; cannot edit other Admins here) | Denied (`requireRole(ADMIN)`) | `src/app/actions/employees.ts` |
| Search employees via `/api/search?type=EMPLOYEE` | Allowed | `403 Forbidden` | `src/app/api/search/route.ts` |
| Edit own name, phone, JPG avatar | Settings (`/admin/settings`) | Allowed (`/employee/profile`, `updateEmployeeProfileAction`) | `employees.ts`, `/api/avatars/upload` |
| **Projects** | | | |
| Create/Edit/Archive project, manage members, change deadline/progress/status | Allowed | Denied (`requireRole(ADMIN)`) | `src/app/actions/projects.ts` |
| View projects | All projects | Assigned `ProjectMember` projects only | `src/lib/projects.ts` |
| Post project-level comments (`ProjectComment`) | Allowed (`ADMIN` only) | Denied | `src/app/actions/comments.ts` |
| **Tasks & Subtasks** | | | |
| Create/Delete tasks, reassign owner, change priority/deadline, review (`DONE` approval) | Allowed | Denied (`requireRole(ADMIN)`) | `src/app/actions/tasks.ts` |
| Transition own assigned task status (`TODO` / `IN_PROGRESS` / `IN_REVIEW`) | Via Admin controls | Allowed (`assigneeId === user.id`, cannot mark `DONE`) | `employeeUpdateTaskStatusAction` |
| Edit assigned task title/description/labels | Full edit | Allowed (`assigneeId === user.id`) | `employeeUpdateTaskDetailsAction` |
| Story collaborative edit, progress slider, subtasks | Allowed | Allowed if `ProjectMember` of task's project | `updateStoryDetailsAction`, `createSubtaskAction` |
| Upload/Download/Preview task attachments | All tasks | Authorized `ProjectMember` / assignee (`assertCollaborationAccess`) | `/api/attachments/*` |
| Delete attachments | Any attachment | Own uploads only (`uploaderId === user.id`) | `/api/attachments/[id]` |
| Edit / Delete `TaskComment` | Edit own; delete any | Edit/Delete own comments only | `src/app/actions/comments.ts` |
| **Issues & Follow-ups — Tickets (`TCK-XXX`)** | | | |
| Raise a ticket | Allowed | Allowed (scoped to accessible customers/projects) | `createIssueAction` |
| Reassign department (`Department`) | Allowed | Denied (`requireRole(ADMIN)`) | `reassignIssueDepartmentAction` |
| Assign ticket owner | Any active employee | Own department members only (`user.departmentId === issue.departmentId`) | `assignIssueAction` |
| Transition ticket status (`OPEN` -> `RESOLVED` -> `CLOSED`) | Allowed | Department members / assignee; Reporter can close or reopen `RESOLVED` | `changeIssueStatusAction` |
| Update ticket priority | Allowed | Denied | `changeIssuePriorityAction` |
| **Issues & Follow-ups — Bugs (`BUG-XXX`)** | | | |
| Report / Edit / Comment / Submit fix for review | Any project | Must be `ProjectMember` of the bug's project | `src/app/actions/bugs.ts` |
| Approve bug (`VERIFIED`) | Allowed (self-approval requires `adminOverrideSelfApprove`) | Allowed for project members **except** own submissions (`submittedById === user.id` blocked) | `reviewBugDecisionAction` |
| **IssueFlow (`CustomerIssue`)** | | | |
| View, Create, Update, Assign, Escalate, Comment, Attach | Allowed | Allowed (all non-archived issues; can delete only own comments/attachments) | `src/app/actions/issueflow.ts`, `src/lib/issueflow.ts` |
| Archive/Restore/Hard Delete IssueFlow issue | Allowed (delete is `ADMIN`-only) | Can toggle archive via update; cannot permanently delete (`requireRole(ADMIN)`) | `deleteCustomerIssueAction` |
| Set Customer `issueKey` prefix, Manage Share Links, Excel Import/Export | Allowed (`ADMIN`-only) | Denied (`requireRole(ADMIN)` / `403`) | `issueflow.ts`, `/api/issueflow/import`, `/export` |
| **Daily Follow-ups, To-Do, Reports, Settings** | | | |
| Submit daily follow-up | Denied (`requireRole(EMPLOYEE)`) | Allowed for assigned projects | `createDailyFollowUpAction` |
| Review daily follow-up & toggle backdating | Allowed (`requireRole(ADMIN)`) | Denied | `reviewDailyFollowUpAction` |
| Personal To-Do CRUD | Own todos (`/admin/todo`) | Own todos (`/employee/todo`) | `src/app/actions/todo.ts` |
| Organization Reports & CSV/PDF Export | Allowed (`/admin/reports`, `/api/reports/export`) | Self-workload view only (`/employee/reports`; export returns `403`) | `src/app/api/reports/export/route.ts` |
| Trigger Overdue Scan (`POST /api/cron/overdue-tasks`) | Allowed (`ADMIN` or `CRON_SECRET`) | Denied (`403`) | `src/app/api/cron/overdue-tasks/route.ts` |

---

## 5. External Share Link Permission Tiers

Public visitors authenticated via `/share/[token]` receive permissions defined strictly by `ShareLink.permission` (`src/lib/issueflow-share.ts`):

| Permission | View Issues & Non-Internal Comments | Download Shareable Attachments | Post Shared Comments (`internal = false`) | Upload Shareable Attachments (`shareable = true`) |
| --- | --- | --- | --- | --- |
| `READ` | Yes | Yes | No (`403`) | No (`403`) |
| `COMMENT` | Yes | Yes | Yes (`POST .../comments`) | No (`403`) |
| `UPLOAD` | Yes | Yes | Yes (`POST .../comments`) | Yes (`POST .../attachments`) |

> Internal comments (`CustomerIssueComment.internal = true`) and non-shareable attachments (`CustomerIssueAttachment.shareable = false`) are never returned to share-portal visitors regardless of tier.
