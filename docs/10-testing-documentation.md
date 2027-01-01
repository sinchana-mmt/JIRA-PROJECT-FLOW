# 10 — Testing Documentation

> **Navigation:** [09 Local Setup](./09-installation-and-local-setup-guide.md) · **10 Testing** · [11 Admin Manual](./11-admin-user-manual.md) · [12 Employee Manual](./12-employee-user-manual.md)

## Table of Contents

- [1. Existing Test & Verification Coverage](#1-existing-test--verification-coverage)
- [2. Build, Lint & Typecheck Verification Commands](#2-build-lint--typecheck-verification-commands)
- [3. Functional & RBAC Test Cases Matrix](#3-functional--rbac-test-cases-matrix)
- [4. Security & Storage Test Cases](#4-security--storage-test-cases)

---

## 1. Existing Test & Verification Coverage

Based on direct inspection of `package.json`, `src/`, and project files:

- **Automated Unit / Integration / E2E Test Suite (`*.test.ts`, Jest, Vitest, Playwright)**: **NOT IMPLEMENTED**. No `test` script exists in `package.json`, and no automated spec files exist under `src/` or `tests/`.
- **Implemented Verification Tooling**:
  - Static TypeScript compilation (`tsc --noEmit`).
  - ESLint (`eslint-config-next 16.5.1`).
  - Next.js production route/component build (`next build`).
  - Database schema validation & migration verification (`prisma validate` / `prisma migrate status`).
  - Overdue task scanner CLI (`prisma/check-overdue.ts`).
  - Live runtime readiness indicators on `/admin/settings` (`SELECT 1` DB check, `AUTH_SECRET`, OAuth status, `getStorageStatus()`, `CRON_SECRET`).

---

## 2. Build, Lint & Typecheck Verification Commands

Run the following baseline verification suite on Windows PowerShell before deploying or merging changes:

```powershell
# 1. Validate Prisma schema syntax
node .\node_modules\prisma\build\index.js validate

# 2. TypeScript typecheck
node .\node_modules\typescript\bin\tsc --noEmit

# 3. ESLint check
npm.cmd run lint

# 4. Full Next.js production build check
npm.cmd run build

# 5. Overdue task scanner smoke run
node .\node_modules\tsx\dist\cli.mjs prisma\check-overdue.ts
```

---

## 3. Functional & RBAC Test Cases Matrix

Use these end-to-end test cases to validate core ProjectFlow, IssueFlow, and permission boundaries manually or when implementing an automated E2E suite.

### 3.1 Authentication & Access Control

| ID | Scenario | Steps | Expected Result |
| --- | --- | --- | --- |
| `AUTH-01` | Unauthenticated redirect | Request `/admin` or `/employee` without session cookie | Proxy (`src/proxy.ts`) redirects `307` to `/login` |
| `AUTH-02` | Employee hitting Admin portal | Log in as `EMPLOYEE`, navigate to `/admin/employees` | `requireRole(ADMIN)` redirects to `/employee` |
| `AUTH-03` | Inactive / Soft-deleted user | Admin deactivates or soft-deletes employee; employee refreshes `/employee/tasks` | `getCurrentUser()` returns `null`; session rejected immediately without waiting 24h for JWT expiry |
| `AUTH-04` | Invite token onboarding | Admin creates employee (`onboardingMode=invite`), visits `/invite/<token>`, sets password twice | `EmployeeInvite.acceptedAt` stamped, password hashed, redirects to `/login?invited=1`; second use of same `/invite/<token>` fails |
| `AUTH-05` | Keycloak OIDC login | Click **Continue with Keycloak**, log in as user with `admin` role in Keycloak | Redirected via `/auth/redirect` to `/admin`; `Account` linked in PostgreSQL |

### 3.2 Customers, Branches & Projects

| ID | Scenario | Steps | Expected Result |
| --- | --- | --- | --- |
| `CUST-01` | Customer + Branches creation | On `/admin/customers/new`, fill required customer details, add primary branch + nested sub-branch | Customer created with `CUS-001`, branches get sequential `BRN-001`, `BRN-002`, Activity logged |
| `CUST-02` | Duplicate customer rejection | Submit customer with existing case-insensitive `name` or `email` | Action returns `fieldErrors` on `name`/`email`; no duplicate row inserted |
| `PROJ-01` | Create project & assign team | Admin creates project under active customer & branch, selects active employees | Project created; `ProjectMember` rows saved; `PROJECT_ASSIGNED` notification sent to employees |
| `PROJ-02` | Employee project scoping | Employee logs in and opens `/employee/projects` | Sees only projects where `ProjectMember.userId === user.id`; accessing unassigned `/employee/projects/<otherId>` fails/returns empty |

### 3.3 Tasks, Subtasks & Review Workflow

| ID | Scenario | Steps | Expected Result |
| --- | --- | --- | --- |
| `TASK-01` | Atomic `PF-XXX` key generation | Admin creates 2 tasks on a project | Keys `PF-001`, `PF-002` generated sequentially without collision |
| `TASK-02` | Quick checkbox update (`Employee`) | On `/employee/tasks`, click checkbox on `TODO` or `IN_PROGRESS` assigned task | `employeeUpdateTaskStatusAction` transitions task to `IN_REVIEW` (never directly `DONE`); Admin notified |
| `TASK-03` | Admin task review | Admin opens `IN_REVIEW` task -> Approve vs Request Changes | Approve moves to `DONE`, sets `completedAt`, notifies assignee (`TASK_APPROVED`); Request Changes moves to `IN_PROGRESS` (`TASK_CHANGES_REQUESTED`) |
| `TASK-04` | Subtask progress sync | Toggle `syncProgressWithSubtasks = true`, mark 1 of 2 subtasks `DONE` | Parent story `progress` updates automatically to `50` |
| `TASK-05` | Protected task deletion | Admin tries `deleteTaskAction` on an `IN_REVIEW` or `DONE` task | Action rejects deletion to preserve audit/review history |

### 3.4 Issues & Follow-ups (Tickets & Bugs)

| ID | Scenario | Steps | Expected Result |
| --- | --- | --- | --- |
| `TCK-01` | Department Ticket routing | Employee raises ticket (`TCK-001`) selecting customer & Support department | Ticket created as `OPEN`; active admins + department members notified per `WorkspaceSettings` |
| `BUG-01` | Bug peer-review self-approval block | Employee A submits fix (`READY_FOR_REVIEW`) then attempts `reviewBugDecisionAction(approve)` | Server rejects self-approval; requires another project member or Admin override |

### 3.5 IssueFlow & External Share Portal

| ID | Scenario | Steps | Expected Result |
| --- | --- | --- | --- |
| `IF-01` | Per-customer issue numbering | Set customer `issueKey` = `ACME`; create 2 IssueFlow issues | Issues keyed `ACME-0001`, `ACME-0002` |
| `IF-02` | Optimistic concurrency conflict | Load issue edit form in 2 tabs; save tab 1; attempt save in tab 2 | `expectedUpdatedAt` mismatch detected; tab 2 blocked from overwriting silently |
| `IF-03` | Internal vs Shared comment | Post comment with `internal: true` and comment with `internal: false` on issue; open `/share/<token>` | External portal displays only `internal: false` comment |
| `IF-04` | Share tier & access code enforcement | Create `READ` share link with access code; visit `/share/<token>` | Requires code verification (`POST /verify`); `POST .../comments` and `POST .../attachments` return `403` |
| `IF-05` | Excel `.xlsx` import dry-run & commit | Admin uploads `.xlsx` on `/admin/issueflow` with `dryRun=true`, then `dryRun=false` | Dry-run validates rows without writing DB; commit imports rows and increments customer counter |

---

## 4. Security & Storage Test Cases

| ID | Scenario | Steps | Expected Result |
| --- | --- | --- | --- |
| `SEC-01` | Magic-byte spoofing rejection | Rename an `.html` or `.exe` script to `.png` and POST to `/api/attachments/upload` | `validateAttachmentFile` rejects spoofed buffer (`400 Bad Request`) |
| `SEC-02` | Non-JPG avatar rejection | Upload `.png` to `/api/avatars/upload` | `validateJpgProfilePicture` rejects non-JPEG payload (`400`) |
| `SEC-03` | Cron endpoint auth | POST `/api/cron/overdue-tasks` without `CRON_SECRET` and without Admin cookie | Returns `401` (unauthenticated) or `403` (Employee); succeeds `200` with valid `Bearer` secret or Admin session |
| `SEC-04` | Share rate limiting | Send > 10 POST requests in 15 min to `/api/share/<token>/verify` | Returns `429 Too Many Requests` |
