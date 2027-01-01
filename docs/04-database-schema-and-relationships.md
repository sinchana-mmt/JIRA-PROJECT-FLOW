# 04 — Database Schema and Relationships

> **Navigation:** [02 Architecture](./02-system-architecture.md) · [03 Tech Stack](./03-technology-stack.md) · **04 Database Schema** · [05 Modules & Features](./05-module-and-feature-documentation.md)

## Table of Contents

- [1. Overview & Migrations](#1-overview--migrations)
- [2. Entity Relationship Diagram](#2-entity-relationship-diagram)
- [3. Prisma Enums](#3-prisma-enums)
- [4. Core Organization, Auth & User Models](#4-core-organization-auth--user-models)
- [5. Project & Task Delivery Models](#5-project--task-delivery-models)
- [6. Collaboration, Daily Follow-ups & Settings Models](#6-collaboration-daily-follow-ups--settings-models)
- [7. Internal Issues (Tickets & Bugs) Models](#7-internal-issues-tickets--bugs-models)
- [8. IssueFlow & Share Portal Models](#8-issueflow--share-portal-models)
- [9. Important Constraints & Cascading Behavior](#9-important-constraints--cascading-behavior)

---

## 1. Overview & Migrations

All data lives in a single PostgreSQL database defined in `prisma/schema.prisma` (30 models, 11 enums, 16 chronological migrations):

- `20261215000000_init` -> `20261216000000_employee_management` -> `20261216000001_project_management` -> `20261216000002_task_management` -> `20261216000003_employee_personal_todo` -> `20261216000004_comments_and_attachments` -> `20261216000005_notifications` -> `20261216000006_daily_followups` -> `20261216000007_employee_fields_and_soft_delete` -> `20261217000001_audit_features_issues_todos_progress` -> `20261217000002_department_ticket_management` -> `20261218000001_collaborative_bugs_story_progress` -> `20261222000000_add_customer_management` -> `20261223000000_customer_branches_and_optional_contact` -> `20261223120000_restructure_customer_branch_architecture` -> `20261230000000_unify_issueflow_and_projectflow`.

---

## 2. Entity Relationship Diagram

```mermaid
erDiagram
    Department ||--o{ User : has
    Department ||--o{ Issue : routes
    User ||--o{ Account : links
    User ||--o{ Session : holds
    User ||--o{ EmployeeInvite : receives
    User ||--o{ ProjectMember : joins
    User ||--o{ Task : "assigned / created"
    User ||--o{ DailyFollowUp : "submits / reviews"
    User ||--o{ PersonalTodo : owns
    User ||--o{ Notification : receives
    Customer ||--o{ CustomerBranch : owns
    CustomerBranch ||--o{ CustomerBranch : "sub-branches"
    Customer ||--o{ Project : commissions
    CustomerBranch ||--o{ Project : scopes
    Project ||--o{ ProjectMember : includes
    Project ||--o{ Task : contains
    Task ||--o{ Task : subtasks
    Task ||--o{ TaskComment : discusses
    Task ||--o{ TaskHistory : tracks
    Customer ||--o{ Issue : links
    Project ||--o{ Issue : "tickets / bugs"
    Issue ||--o{ IssueNote : discusses
    Issue ||--o{ IssueHistory : tracks
    Customer ||--o{ CustomerIssue : tracks
    CustomerBranch ||--o{ CustomerIssue : locates
    CustomerIssue ||--o{ CustomerIssueComment : comments
    CustomerIssue ||--o{ CustomerIssueAttachment : files
    CustomerIssue ||--o{ CustomerIssueActivity : audits
    CustomerIssue ||--o{ CustomerIssueAssignment : assigns
    CustomerIssue ||--o{ CustomerIssueEscalation : escalates
    Customer ||--o{ ShareLink : publishes
    ShareLink ||--o{ ShareLinkRecipient : restricts
```

---

## 3. Prisma Enums

| Enum | Values |
| --- | --- |
| `Role` | `ADMIN`, `EMPLOYEE` |
| `ProjectStatus` | `PLANNING`, `ACTIVE`, `IN_PROGRESS`, `ON_HOLD`, `COMPLETED`, `ARCHIVED` |
| `CustomerStatus` | `ACTIVE`, `INACTIVE` |
| `TaskStatus` | `TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE` |
| `TaskPriority` | `LOW`, `MEDIUM`, `HIGH`, `URGENT` |
| `NotificationType` | `TASK_ASSIGNED`, `PROJECT_ASSIGNED`, `COMMENT_ADDED`, `COMMENT_REPLY`, `TASK_PRIORITY_CHANGED`, `TASK_DEADLINE_CHANGED`, `TASK_REASSIGNED`, `TASK_SUBMITTED_FOR_REVIEW`, `TASK_APPROVED`, `TASK_CHANGES_REQUESTED`, `TASK_OVERDUE`, `DAILY_FOLLOWUP_SUBMITTED`, `DAILY_FOLLOWUP_REVIEWED`, `ISSUE_REPORTED`, `ISSUE_ASSIGNED`, `ISSUE_UPDATED`, `ISSUE_RESOLVED`, `STORY_UPDATED`, `BUG_REPORTED`, `BUG_ASSIGNED`, `BUG_UPDATED`, `BUG_SUBMITTED_FOR_REVIEW`, `BUG_REVIEWER_ASSIGNED`, `BUG_CHANGES_REQUESTED`, `BUG_VERIFIED`, `BUG_CLOSED`, `CUSTOMER_ISSUE_CREATED`, `CUSTOMER_ISSUE_ASSIGNED`, `CUSTOMER_ISSUE_REASSIGNED`, `CUSTOMER_ISSUE_ESCALATED`, `CUSTOMER_ISSUE_COMMENT`, `CUSTOMER_ISSUE_PRIORITY_CHANGED`, `CUSTOMER_ISSUE_STATUS_CHANGED`, `CUSTOMER_ISSUE_CLOSED`, `CUSTOMER_ISSUE_REOPENED` |
| `NotificationPriority` | `LOW`, `MEDIUM`, `HIGH`, `URGENT`, `CRITICAL` |
| `TodoStatus` | `PENDING`, `IN_PROGRESS`, `COMPLETED` |
| `IssueType` | `BLOCKER`, `TECHNICAL_ISSUE`, `TASK_DELAY`, `REQUIREMENT_CLARIFICATION`, `FOLLOW_UP`, `OTHER` |
| `IssuePriority` | `LOW`, `MEDIUM`, `HIGH`, `CRITICAL` |
| `IssueKind` | `TICKET`, `BUG` |
| `IssueStatus` | `OPEN`, `ASSIGNED`, `IN_PROGRESS`, `WAITING_FOR_EMPLOYEE`, `RESOLVED`, `READY_FOR_REVIEW`, `CHANGES_REQUESTED`, `VERIFIED`, `CLOSED` |
| `FollowUpStatus` | `SUBMITTED`, `REVIEWED`, `FOLLOW_UP_NEEDED`, `RESOLVED` |
| `CustomerIssueStatus` | `OPEN`, `PENDING`, `IN_PROGRESS`, `CLOSED` |
| `CustomerIssuePriority` | `P1`, `P2`, `P3`, `P4` |
| `SharePermission` | `READ`, `COMMENT`, `UPLOAD` |

---

## 4. Core Organization, Auth & User Models

### `Department`
| Field | Type & Constraints | Purpose |
| --- | --- | --- |
| `id` | `String @id @default(cuid())` | Primary key |
| `name` | `String @unique` | Unique department name |
| `isActive` | `Boolean @default(true)` | Active toggle |
| `createdAt`, `updatedAt` | `DateTime` | Timestamps |

### `User`
| Field | Type & Constraints | Purpose |
| --- | --- | --- |
| `id` | `String @id @default(cuid())` | Primary key |
| `name` | `String?` | Display name |
| `employeeId` | `String? @unique` | Company employee code (e.g. `EMP-001`) |
| `email` | `String @unique` | Lowercased login & OAuth matching email |
| `emailVerified` | `DateTime?` | Timestamp of email verification |
| `passwordHash` | `String?` | Bcrypt hash (`null` for OAuth/pending-invite users) |
| `role` | `Role @default(EMPLOYEE)` | Portal role (`ADMIN` / `EMPLOYEE`) |
| `image` | `String?` | `/api/avatars/<uuid>.jpg` or OAuth avatar URL |
| `phone` | `String?` | Contact phone |
| `department`, `departmentId` | `String?`, FK -> `Department.id` (`onDelete: SetNull`) | Department link |
| `designation` | `String?` | Job title |
| `joiningDate` | `DateTime? @db.Date` | Joining date |
| `isActive` | `Boolean @default(true)` | Login / visibility toggle |
| `deletedAt` | `DateTime?` | Soft-delete timestamp |
| `mustChangePassword`, `invitedAt` | `Boolean @default(false)`, `DateTime?` | Onboarding flags |
| `createdAt`, `updatedAt` | `DateTime` | Timestamps |

- **Indexes**: `@@index([role, isActive])`, `@@index([department])`, `@@index([departmentId])`, `@@index([deletedAt])`, `@@index([createdAt])`.

### `EmployeeInvite`, `Account`, `Session`, `VerificationToken`
- **`EmployeeInvite`**: `id` PK, `userId` FK -> `User` (`Cascade`), `tokenHash @unique`, `expiresAt`, `acceptedAt?`, `createdAt`. Index: `@@index([userId])`.
- **`Account`**: Auth.js OAuth accounts (`id` PK, `userId` FK `Cascade`, `type`, `provider`, `providerAccountId`, tokens/scopes). Unique: `@@unique([provider, providerAccountId])`.
- **`Session`**: `id` PK, `sessionToken @unique`, `userId` FK `Cascade`, `expires` (present for `@auth/prisma-adapter` compatibility; runtime uses JWT strategy).
- **`VerificationToken`**: `identifier`, `token`, `expires`. Unique: `@@unique([identifier, token])`.

### `Customer` & `CustomerBranch`
- **`Customer`**:
  - Fields: `id` PK, `customerCode String @unique` (`CUS-XXX`), `issueKey String? @unique` (IssueFlow prefix e.g. `ACME`), `nextIssueNumber Int @default(1)`, `name`, `contactPerson?`, `email`, `phone?`, `industry?`, `address? @db.Text`, `website?`, `notes? @db.Text`, `status CustomerStatus @default(ACTIVE)`, `archivedAt?`, `createdAt`, `updatedAt`.
  - Indexes: `@@index([status])`, `@@index([name])`, `@@index([email])`, `@@index([createdAt])`.
- **`CustomerBranch`**:
  - Fields: `id` PK, `branchCode String @unique` (`BRN-XXX`), `customerId` FK -> `Customer` (`Cascade`), `parentBranchId?` self-FK -> `CustomerBranch` (`Cascade`), `name`, `address?`, `city?`, `state?`, `country?`, `contactPerson?`, `email?`, `phone?`, `status CustomerStatus @default(ACTIVE)`, `archivedAt?`, `story? @db.Text`, `createdAt`, `updatedAt`.
  - Indexes: `customerId`, `[customerId, status]`, `parentBranchId`, `city`, `state`, `country`, `status`.

---

## 5. Project & Task Delivery Models

- **`Project`**:
  - Fields: `id` PK, `name`, `description?`, `status ProjectStatus @default(PLANNING)`, `progress Int @default(0)`, `startDate?`, `deadline?`, `archivedAt?`, `customerId?` FK -> `Customer` (`SetNull`), `branchId?` FK -> `CustomerBranch` (`SetNull`), `createdById` FK -> `User` (`Restrict`), `createdAt`, `updatedAt`.
  - Indexes: `status`, `deadline`, `createdAt`, `createdById`, `customerId`, `branchId`.
- **`ProjectMember`**:
  - Fields: `id` PK, `projectId` FK -> `Project` (`Cascade`), `userId` FK -> `User` (`Cascade`), `assignedAt`.
  - Constraints: `@@unique([projectId, userId])`. Indexes: `userId`, `projectId`.
- **`TaskCounter`**:
  - Fields: `id String @id` (`"PF"`, `"TCK"`, `"BUG"`), `lastNumber Int @default(0)`.
- **`Task`**:
  - Fields: `id` PK, `issueKey String @unique` (`PF-001`), `title`, `description?`, `status TaskStatus @default(TODO)`, `priority TaskPriority @default(MEDIUM)`, `labels String[] @default([])`, `startDate?`, `dueDate?`, `progress Int @default(0)`, `syncProgressWithSubtasks Boolean @default(false)`, `submittedAt?`, `reviewedAt?`, `reviewNote?`, `completedAt?`, `projectId` FK -> `Project` (`Cascade`), `branchId?` FK -> `CustomerBranch` (`SetNull`), `assigneeId?` FK -> `User` (`SetNull`), `createdById` FK -> `User` (`Restrict`), `parentTaskId?` self-FK -> `Task` (`Cascade`), `createdAt`, `updatedAt`.
  - Indexes: `[projectId, status]`, `branchId`, `[assigneeId, status]`, `parentTaskId`, `priority`, `status`, `dueDate`, `createdAt`.
- **`TaskHistory`**:
  - Fields: `id` PK, `taskId` FK -> `Task` (`Cascade`), `actorId` FK -> `User` (`Cascade`), `field`, `action`, `oldValue?`, `newValue?`, `createdAt`. Index: `[taskId, createdAt]`, `actorId`.
- **`TaskComment`** & **`ProjectComment`**:
  - Both support threaded self-referential replies (`parentId` -> `id` with `Cascade`), `content @db.Text`, `authorId` FK -> `User` (`Cascade`), `editedAt?`, `createdAt`, `updatedAt`. Indexes on `[taskId, createdAt]` / `[projectId, createdAt]` and `parentId`.

---

## 6. Collaboration, Daily Follow-ups & Settings Models

- **`Attachment`**: `id` PK, `filename`, `storageKey @unique`, `mimeType`, `fileSize Int`, `uploaderId` FK -> `User` (`Restrict`), optional FKs (`projectId`, `taskId`, `dailyFollowupId`, `issueId` all `Cascade`), `createdAt`.
- **`Notification`**: `id` PK, `recipientId` FK -> `User` (`Cascade`), `title`, `message`, `type NotificationType`, `priority NotificationPriority @default(LOW)`, optional FKs (`projectId`, `taskId`, `dailyFollowupId`, `issueId`, `customerIssueId` all `Cascade`), `dedupeKey String? @unique`, `isRead Boolean @default(false)`, `createdAt`. Indexes: `[recipientId, isRead, createdAt]`, `[recipientId, createdAt]`, `issueId`, `customerIssueId`.
- **`WorkspaceSettings`**: Singleton `id String @id @default("default")`, `organizationName @default("ProjectFlow")`, `timezone @default("Asia/Kolkata")`, `allowBackdatedFollowups Boolean @default(false)`, `ticketNotifyAdmins @default(true)`, `ticketNotifyDepartment @default(true)`, `ticketNotifyProjectMembers @default(true)`, `bugNotifyAdmins @default(true)`, `bugNotifyProjectMembers @default(true)`, `bugNotifyDepartment @default(false)`, `updatedById?`, `createdAt`, `updatedAt`.
- **`DailyFollowUp`**: `id` PK, `entryDate DateTime @db.Date`, `employeeId` FK `Cascade`, `projectId` FK `Cascade`, `taskId?` FK `SetNull`, `reportedIssue? @db.VarChar(200)`, `workCompleted`, `workInProgress?`, `issuesFaced?`, `blockers?`, `followUpRequired?`, `tomorrowsPlan?`, `timeSpentMinutes Int?`, `additionalNotes?`, `status FollowUpStatus @default(SUBMITTED)`, `adminNote?`, `reviewedById?` FK `SetNull`, `reviewedAt?`, `createdAt`, `updatedAt`. Indexes: `[employeeId, entryDate]`, `[projectId, entryDate]`, `entryDate`, `[status, entryDate]`.
- **`Activity`**: Global audit trail (`id` PK, `category`, `action`, `oldValue?`, `newValue?`, `description?`, `actorId` FK `Cascade`, optional `customerId` (`SetNull`), `branchId` (`SetNull`), `projectId` (`Cascade`), `taskId` (`Cascade`), `issueId` (`Cascade`), `createdAt`).
- **`PersonalTodo`**: `id` PK, `title`, `description?`, `notes?`, `priority TaskPriority @default(MEDIUM)`, `status TodoStatus @default(PENDING)`, `isCompleted Boolean @default(false)`, `dueDate?`, `userId` FK `Cascade`, `createdAt`, `updatedAt`.

---

## 7. Internal Issues (Tickets & Bugs) Models

- **`Issue`**: Unified table for `IssueKind.TICKET` (`TCK-XXX`) and `IssueKind.BUG` (`BUG-XXX`).
  - Fields: `id` PK, `kind IssueKind @default(TICKET)`, `ticketKey String? @unique`, `title`, `description @db.Text`, `issueType IssueType @default(FOLLOW_UP)`, `priority IssuePriority @default(MEDIUM)`, `status IssueStatus @default(OPEN)`, `progress Int @default(0)`, `notes?`, `reproductionSteps?`, `expectedResult?`, `actualResult?`, `resolutionDetails?`, `departmentId?` (`SetNull`), `customerId?` (`SetNull`), `branchId?` (`SetNull`), `projectId?` (`SetNull`), `taskId?` (`SetNull`), `reportedById` (`Cascade`), `assignedToId?` (`SetNull`), `reviewerId?` (`SetNull`), `submittedById?` (`SetNull`), `submittedForReviewAt?`, `reviewedById?` (`SetNull`), `reviewedAt?`, `reviewComment?`, `reviewDecision?`, `resolvedAt?`, `closedAt?`, `createdAt`, `updatedAt`.
- **`IssueNote`**: Immutable comments (`id` PK, `issueId` FK `Cascade`, `authorId` FK `Cascade`, `content`, `createdAt`).
- **`IssueHistory`**: Immutable field history (`id` PK, `issueId` FK `Cascade`, `actorId` FK `Cascade`, `field`, `action`, `oldValue?`, `newValue?`, `createdAt`).

---

## 8. IssueFlow & Share Portal Models

- **`CustomerIssue`**:
  - Fields: `id` PK, `customerId` FK -> `Customer` (`Restrict`), `branchId?` FK -> `CustomerBranch` (`SetNull`), `number Int`, `title`, `description?`, `status CustomerIssueStatus @default(OPEN)`, `priority CustomerIssuePriority @default(P3)`, `assigneeId?` (`SetNull`), `reporterId?` (`SetNull`), `reporterName @default("")`, `escalatedToId?` (`SetNull`), `dueDate? @db.Date`, `closedAt?`, `archivedAt?`, `reportedAt @default(now())`, `createdAt`, `updatedAt`.
  - Unique: `@@unique([customerId, number])` (displays as `<customer.issueKey ?? customer.customerCode>-<4-digit-number>`).
  - Indexes: `[customerId, status]`, `[customerId, branchId]`, `[assigneeId, status]`, `escalatedToId`, `reporterId`, `dueDate`, `closedAt`, `updatedAt`, `archivedAt`, `reportedAt`.
- **`CustomerIssueComment`**: `id` PK, `customerIssueId` FK (`Cascade`), `authorId?` (`SetNull`), `authorName`, `body`, `internal Boolean @default(true)`, `shareLinkId?` (`SetNull`), `createdAt`, `updatedAt`.
- **`CustomerIssueActivity`**: `id` PK, `customerIssueId` FK (`Cascade`), `actorId?` (`SetNull`), `actorName`, `action`, `field?`, `oldValue?`, `newValue?`, `createdAt`.
- **`CustomerIssueAttachment`**: `id` PK, `customerIssueId` FK (`Cascade`), `fileName`, `storageKey @unique`, `mimeType`, `sizeBytes Int`, `uploadedById?` (`SetNull`), `uploadedByName`, `shareLinkId?` (`SetNull`), `shareable Boolean @default(false)`, `createdAt`.
- **`CustomerIssueAssignment`**: Audit log of `actorId`/`actorName`, `fromUserId`, `toUserId`, `createdAt`.
- **`CustomerIssueEscalation`**: Audit log of `actorId`/`actorName`, `fromUserId`, `toUserId`, `toName`, `reason`, `createdAt`.
- **`ShareLink`**: `id` PK, `customerId` FK (`Cascade`), `tokenHash String @unique`, `permission SharePermission @default(READ)`, `expiresAt?`, `revokedAt?`, `accessCodeHash?`, `createdById?` (`SetNull`), `createdAt`.
- **`ShareLinkRecipient`**: `id` PK, `shareLinkId` FK (`Cascade`), `email`, `createdAt`. Unique: `@@unique([shareLinkId, email])`.

---

## 9. Important Constraints & Cascading Behavior

- **Historical Audit Integrity**:
  - `Project.createdBy` and `Task.createdBy` and `Attachment.uploader` and `CustomerIssue.customer` use `onDelete: Restrict` so parent records with work artifacts cannot be silently dropped at the SQL layer.
  - Deleting an employee in `deleteEmployeeAction` (`src/app/actions/employees.ts`) checks for any related tasks, projects, comments, attachments, or follow-ups; if present, it performs a **soft delete** (`deletedAt = now()`, `isActive = false`) and unassigns open non-`DONE` tasks instead of hard deleting.
  - Completed (`DONE`) and submitted (`IN_REVIEW`) tasks cannot be deleted via `deleteTaskAction`.
  - Archiving customers (`CustomerStatus.INACTIVE`), branches (`CustomerStatus.INACTIVE`), and projects (`ProjectStatus.ARCHIVED`) sets `archivedAt` while retaining historical links (`CustomerBranch -> Customer` only cascades on unlinked branch cleanup; `deleteCustomerBranchAction` automatically archives instead of deleting if projects/tasks/issues/sub-branches exist).
- **Notification Deduplication**: `Notification.dedupeKey` has a `@unique` constraint paired with `createMany({ skipDuplicates: true })` in `src/lib/overdue-detector.ts` to guarantee idempotent overdue reminders and event notifications.
