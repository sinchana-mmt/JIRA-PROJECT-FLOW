# 07 — API Documentation

> **Navigation:** [06 Roles & Permissions](./06-admin-and-employee-roles-and-permissions.md) · **07 API Documentation** · [08 Docker Deployment](./08-docker-architecture-and-deployment.md) · [09 Local Setup](./09-installation-and-local-setup-guide.md)

## Table of Contents

- [1. Overview & Authentication Mechanics](#1-overview--authentication-mechanics)
- [2. Authentication API (`Auth.js`)](#2-authentication-api-authjs)
- [3. Attachment & Avatar APIs](#3-attachment--avatar-apis)
- [4. Global Search API](#4-global-search-api)
- [5. Reports Export API](#5-reports-export-api)
- [6. Cron / Scheduled Maintenance API](#6-cron--scheduled-maintenance-api)
- [7. IssueFlow Internal APIs](#7-issueflow-internal-apis)
- [8. External Customer Share Portal APIs](#8-external-customer-share-portal-apis)
- [9. Next.js Server Actions Reference](#9-nextjs-server-actions-reference)

---

## 1. Overview & Authentication Mechanics

ProjectFlow exposes **17 HTTP Route Handler files** (`GET`, `POST`, `DELETE`) under `src/app/api/**` plus **13 Server Action modules** under `src/app/actions/*.ts`.

- **Standard Session Auth**: Protected `/api/*` endpoints call `getCurrentUser()` (`src/lib/auth.ts`), which validates the Auth.js JWT cookie and confirms the `User` row is active and non-deleted in PostgreSQL.
- **Common Error Envelope**: All JSON errors follow `{ "error": "<human-readable message>" }` with standard HTTP codes (`400`, `401`, `403`, `404`, `429`, `500`, `503`).

---

## 2. Authentication API (`Auth.js`)

### `GET / POST /api/auth/[...nextauth]`

- **Source**: `src/app/api/auth/[...nextauth]/route.ts`
- **Purpose**: Re-exports NextAuth v5 `{ GET, POST } = handlers` (`src/auth.ts`) for CSRF tokens, session reads, Credentials sign-in, Google OAuth, Keycloak OIDC authorization/callbacks, and sign-out.
- **Authentication**: Public entrypoints managed by Auth.js.
- **Errors**: Auth failures redirect to `/login?error=<Code>` (`CredentialsSignin`, `AccountInactive`, `OAuthUnverifiedEmail`).

---

## 3. Attachment & Avatar APIs

### 3.1 `POST /api/attachments/upload`

- **Source**: `src/app/api/attachments/upload/route.ts`
- **Purpose**: Uploads validated private attachments for ProjectFlow Tasks, Daily Follow-ups, or Issues.
- **Auth & Permissions**: Authenticated `User` (`401` if unauthenticated). Caller must pass `assertCollaborationAccess(user, targetType, targetId)` (`403` otherwise): `ADMIN` for all, or assigned/project/department/reporter `EMPLOYEE`. Note: `targetType=project` explicitly returns `400` ("Project-level attachments have been disabled").
- **Request (`multipart/form-data`)**:
  - `targetType`: `"task"` | `"followup"` | `"issue"`
  - `targetId`: target record `cuid`
  - `file`: `File` (checked against `MAX_UPLOAD_SIZE_MB` default `10`, extension allow-list, and magic bytes in `src/lib/file-validation.ts`).
- **Response (`201 Created`)**:
  ```json
  {
    "attachment": {
      "id": "cuid",
      "filename": "sanitized-name.pdf",
      "mimeType": "application/pdf",
      "fileSize": 102400,
      "createdAt": "2026-12-30T10:00:00.000Z",
      "uploader": { "id": "...", "name": "...", "email": "...", "image": null }
    }
  }
  ```
- **Errors**: `400` invalid form/file/targetType, `401` unauthenticated, `403` unauthorized, `503` storage not configured (`STORAGE_DRIVER=local` + `STORAGE_LOCAL_DIR` missing), `500` disk or DB failure.

### 3.2 `GET /api/attachments/[id]` & `DELETE /api/attachments/[id]`

- **Source**: `src/app/api/attachments/[id]/route.ts`
- **Purpose**: Downloads or previews (`?preview=1`) a private attachment, or deletes it from disk and PostgreSQL.
- **Auth & Permissions**:
  - `GET`: Authenticated user passing `assertCollaborationAccess`.
  - `DELETE`: Same, plus `user.role === ADMIN || attachment.uploaderId === user.id`.
- **Responses**:
  - `GET 200`: Raw file bytes with `Content-Type`, `Content-Disposition` (`inline` for previewable images/PDF if `?preview=1`, else `attachment`), `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`, and `Content-Security-Policy: sandbox` on inline responses.
  - `DELETE 200`: `{ "success": true }`.
- **Errors**: `401`, `403`, `404` attachment or file missing.

### 3.3 `POST / DELETE /api/avatars/upload` & `GET /api/avatars/[filename]`

- **Source**: `src/app/api/avatars/upload/route.ts`, `src/app/api/avatars/[filename]/route.ts`
- **Purpose**: Uploads or removes user JPG profile avatars (`< 10 MB`), or serves stored JPG bytes.
- **Auth & Permissions**: Any authenticated `User` (`401`). `DELETE` clears `User.image` for `user.id`. `GET` validates `/^[a-f0-9-]{36}\.jpg$/i`.
- **Request (`POST multipart/form-data`)**:
  - `file`: JPG image `< 10 MB` (JPEG magic bytes enforced).
  - `saveToSelf`: `"true"` (optional; persists `image` directly onto `user.id`).
- **Response (`POST 201`)**: `{ "url": "/api/avatars/<uuid>.jpg" }`
- **Response (`DELETE 200`)**: `{ "success": true }`
- **Response (`GET 200`)**: `image/jpeg` bytes with `Cache-Control: private, max-age=3600`, `Content-Security-Policy: sandbox`.
- **Errors**: `400` non-JPG / invalid filename / >=10MB, `401`, `404`, `500`.

---

## 4. Global Search API

### `GET /api/search`

- **Source**: `src/app/api/search/route.ts`
- **Purpose**: Unified typeahead search used by the header `GlobalSearch` modal (`Ctrl+K`).
- **Auth & Permissions**: Authenticated `User` (`401`). Requesting `type=EMPLOYEE` as `EMPLOYEE` returns `403`. Employee queries are scoped to assigned projects/tasks/accessible customers.
- **Query Params (Zod)**:
  - `q`: string (max 120 chars, default `""`)
  - `type`: `"ALL"` | `"CUSTOMER"` | `"BRANCH"` | `"PROJECT"` | `"TASK"` | `"ISSUE_KEY"` | `"EMPLOYEE"` (default `"ALL"`)
  - `page`: int `1..100` (default `1`)
  - `pageSize`: int `1..20` (default `8`)
- **Response (`200 OK`)**: JSON `GlobalSearchResponse` (matching groups, items, pagination metadata).
- **Errors**: `400` invalid query params, `401`, `403`, `500`.

---

## 5. Reports Export API

### `GET /api/reports/export`

- **Source**: `src/app/api/reports/export/route.ts`
- **Purpose**: Streams filtered organizational productivity and workload reports in CSV or PDF format.
- **Auth & Permissions**: Authenticated `ADMIN` only (`401` if unauthenticated, `403` for `EMPLOYEE`).
- **Query Params**:
  - `format`: `"csv"` | `"pdf"` (default `"csv"`)
  - `range`: `"7d"` | `"30d"` | `"90d"` | `"custom"` (optional)
  - `from`, `to`: date strings (optional)
  - `employeeId`, `projectId`, `customerId`, `branchId`: filter IDs (optional)
- **Response (`200 OK`)**:
  - `format=csv`: `text/csv; charset=utf-8` (`projectflow-report-<date>.csv`)
  - `format=pdf`: `application/pdf` (`projectflow-report-<date>.pdf`)
- **Errors**: `400` invalid query params, `401`, `403`, `500`.

---

## 6. Cron / Scheduled Maintenance API

### `POST /api/cron/overdue-tasks`

- **Source**: `src/app/api/cron/overdue-tasks/route.ts`
- **Purpose**: Runs `detectAndNotifyOverdueTasks()` to create idempotent `TASK_OVERDUE` alerts for late tasks.
- **Auth & Permissions**: **Either** header `Authorization: Bearer <CRON_SECRET>` (constant-time `timingSafeEqual`) **or** an authenticated `ADMIN` session (`401`/`403` otherwise).
- **Request Body**: None required.
- **Response (`200 OK`)**:
  ```json
  {
    "ok": true,
    "checkedAt": "2026-12-30T10:00:00.000Z",
    "overdueTaskCount": 3,
    "notificationsCreated": 6
  }
  ```
- **Errors**: `401`, `403`, `500`.

---

## 7. IssueFlow Internal APIs

### 7.1 `POST /api/issueflow/attachments`

- **Source**: `src/app/api/issueflow/attachments/route.ts`
- **Purpose**: Attaches a file to a `CustomerIssue` and optionally marks it customer-shareable.
- **Auth & Permissions**: Any authenticated `ADMIN` or `EMPLOYEE` (`401`).
- **Request (`multipart/form-data`)**: `issueId` (required), `file` (`File`, required), `shareable` (`"true"` | `"false"`).
- **Response (`200 OK`)**: `{ "ok": true, "attachment": { ... } }`
- **Errors**: `400` validation/upload failure, `401`.

### 7.2 `GET /api/issueflow/attachments/[id]` & `DELETE /api/issueflow/attachments/[id]`

- **Source**: `src/app/api/issueflow/attachments/[id]/route.ts`
- **Purpose**: Downloads/previews or deletes a `CustomerIssueAttachment`.
- **Auth & Permissions**: Authenticated `User` (`401`). `DELETE` allows `ADMIN` or the original `uploadedById` (`403` otherwise).
- **Response**: Binary file (`inline`/`attachment`) on `GET`, `{ "ok": true }` on `DELETE`.

### 7.3 `GET /api/issueflow/export`

- **Source**: `src/app/api/issueflow/export/route.ts`
- **Purpose**: Exports filtered or ID-selected IssueFlow issues in CSV, XLSX, or JSON format.
- **Auth & Permissions**: `ADMIN` only (`401`, `403`).
- **Query Params**: `format` (`csv` | `xlsx` | `json`, default `csv`), `ids` (comma-separated CUIDs), `q`, `customerId`, `branchId`, `status`, `priority`, `assigneeId`, `archived` (`active` | `archived` | `all`).
- **Response (`200 OK`)**: Download stream with format-appropriate MIME type and `X-Content-Type-Options: nosniff`.

### 7.4 `POST /api/issueflow/import` & `GET /api/issueflow/import-template`

- **Sources**: `src/app/api/issueflow/import/route.ts`, `src/app/api/issueflow/import-template/route.ts`
- **Purpose**: Downloads the blank `.xlsx` import workbook (`GET /import-template`), or previews (`dryRun=true`) / bulk-imports customer issues from an `.xlsx` workbook up to **5 MB** (`POST /import`).
- **Auth & Permissions**: `ADMIN` only (`401`, `403`).
- **Request (`POST multipart/form-data`)**: `customerId` (required), `file` (`.xlsx` <= 5 MB), `dryRun` (`"true"` | `"false"`).
- **Response (`POST 200 OK`)**: `{ "ok": true, ...result }` (counts, created keys, row warnings/errors).
- **Errors**: `400` file > 5 MB or invalid workbook/customer, `401`, `403`.

---

## 8. External Customer Share Portal APIs

All routes under `/api/share/[token]/**` are excluded from standard internal login by `src/proxy.ts` and validated via SHA-256 `tokenHash` + optional signed verification cookie.

### 8.1 `POST /api/share/[token]/verify`

- **Source**: `src/app/api/share/[token]/verify/route.ts`
- **Purpose**: Verifies optional share link `accessCode` and/or `email` allow-list membership, issuing an HTTP-only HMAC-SHA256 verification cookie (`maxAge: 7 days`).
- **Rate Limit**: 10 requests / 15 min per `tokenPrefix + IP` -> `429`.
- **Body (`application/json`)**: `{ "email": "client@example.com", "accessCode": "..." }` (validated by `verifyShareVisitorSchema`).
- **Response (`200 OK`)**: `{ "ok": true }` + `Set-Cookie`.

### 8.2 `POST /api/share/[token]/issues/[issueId]/comments`

- **Source**: `src/app/api/share/[token]/issues/[issueId]/comments/route.ts`
- **Purpose**: Posts a public (`internal: false`) customer comment on an issue belonging to the share link's `customerId`.
- **Permissions**: Active `ShareLink` with `permission` in `["COMMENT", "UPLOAD"]` and valid verification cookie (if gated).
- **Rate Limit**: 30 requests / 15 min -> `429`.
- **Body (`application/json`)**: `{ "body": "Comment text", "authorName": "Optional Client Name" }`.
- **Response (`200 OK`)**: `{ "ok": true, "comment": { ... } }`.

### 8.3 `POST /api/share/[token]/issues/[issueId]/attachments`

- **Source**: `src/app/api/share/[token]/issues/[issueId]/attachments/route.ts`
- **Purpose**: Uploads a customer attachment (`shareable: true`) to a non-archived issue owned by the shared customer.
- **Permissions**: Active `ShareLink` with `permission === "UPLOAD"` and valid verification cookie.
- **Rate Limit**: 20 requests / 15 min -> `429`.
- **Body (`multipart/form-data`)**: `file` (`File`, required), `authorName` (`string`, optional).
- **Response (`200 OK`)**: `{ "ok": true, "attachment": { ... } }`.

### 8.4 `GET /api/share/[token]/attachments/[id]`

- **Source**: `src/app/api/share/[token]/attachments/[id]/route.ts`
- **Purpose**: Downloads or previews an attachment marked `shareable: true` belonging to the shared customer.
- **Permissions**: Active `ShareLink` (any tier) + valid verification cookie. Returns `404`/`403` for non-shareable or cross-customer files.

---

## 9. Next.js Server Actions Reference

All form/button mutations inside `/admin/**` and `/employee/**` execute via `"use server"` actions in `src/app/actions/`:

| Module | Exported Actions |
| --- | --- |
| `auth.ts` | `registerAction`, `loginAction`, `googleSignInAction`, `keycloakSignInAction`, `logoutAction` |
| `customers.ts` | `createCustomerAction`, `createInlineCustomerAction`, `updateCustomerAction`, `createCustomerBranchAction`, `updateCustomerBranchAction`, `archiveCustomerBranchAction`, `reactivateCustomerBranchAction`, `deleteCustomerBranchAction`, `archiveCustomerAction`, `reactivateCustomerAction` |
| `projects.ts` | `createProjectAction`, `updateProjectAction`, `addProjectMemberAction`, `removeProjectMemberAction`, `changeProjectStatusAction`, `updateProjectDeadlineAction`, `updateProjectProgressAction`, `archiveProjectAction`, `addProjectCommentAction`, `assignProjectCustomerAction` |
| `tasks.ts` | `createTaskAction`, `updateTaskAction`, `reassignTaskAction`, `changeTaskPriorityAction`, `changeTaskDeadlineAction`, `changeTaskStatusAction`, `reviewTaskAction`, `deleteTaskAction`, `employeeUpdateTaskStatusAction`, `employeeSubmitWorkUpdateAction`, `employeeUpdateTaskDetailsAction`, `addTaskCommentAction`, `updateStoryDetailsAction`, `updateStoryProgressAction`, `toggleStoryProgressSyncAction`, `createSubtaskAction`, `toggleSubtaskStatusAction`, `updateSubtaskAction`, `deleteSubtaskAction` |
| `employees.ts` | `createEmployeeAction`, `updateEmployeeAction`, `toggleEmployeeStatusAction`, `deleteEmployeeAction`, `regenerateEmployeeInviteAction`, `updateEmployeeProfileAction` |
| `invite.ts` | `acceptInviteAction` |
| `issues.ts` | `createIssueAction`, `updateIssueDetailsAction`, `reassignIssueDepartmentAction`, `assignIssueAction`, `changeIssueStatusAction`, `updateIssueResolutionAction`, `changeIssuePriorityAction`, `addIssueNoteAction`, `updateIssueNotificationRulesAction` |
| `bugs.ts` | `createBugAction`, `updateBugAction`, `updateBugProgressAction`, `assignBugMemberAction`, `changeBugPriorityAction`, `assignBugReviewerAction`, `submitBugForReviewAction`, `reviewBugDecisionAction`, `changeBugStatusAction`, `addBugCommentAction` |
| `issueflow.ts` | `createCustomerIssueAction`, `updateCustomerIssueAction`, `assignCustomerIssueAction`, `escalateCustomerIssueAction`, `deleteCustomerIssueAction`, `addCustomerIssueCommentAction`, `deleteCustomerIssueCommentAction`, `createShareLinkAction`, `revokeShareLinkAction`, `updateCustomerIssuePrefixAction` |
| `daily-followup.ts` | `createDailyFollowUpAction`, `reviewDailyFollowUpAction`, `updateFollowUpSettingsAction` |
| `comments.ts` | `createCommentAction`, `editCommentAction`, `deleteCommentAction` |
| `notifications.ts` | `markNotificationReadAction`, `markAllNotificationsReadAction`, `runOverdueCheckAction` |
| `todo.ts` | `createTodoAction`, `updateTodoAction`, `toggleTodoAction`, `updateTodoStatusAction`, `deleteTodoAction` |
