# 01 — Project Overview

> **Navigation:** [README](../README.md) · **01 Project Overview** · [02 System Architecture](./02-system-architecture.md) · [03 Technology Stack](./03-technology-stack.md) · [04 Database Schema](./04-database-schema-and-relationships.md)

## Table of Contents

- [1. Introduction](#1-introduction)
- [2. Unified Platform Scope](#2-unified-platform-scope)
- [3. Key Implemented Capabilities](#3-key-implemented-capabilities)
- [4. Workspace Portals](#4-workspace-portals)
- [5. Explicitly Not Implemented Features](#5-explicitly-not-implemented-features)
- [6. Documentation Index](#6-documentation-index)

---

## 1. Introduction

**ProjectFlow** is a full-stack internal operations, project delivery, customer tracking, and issue-management platform built with Next.js App Router, React, TypeScript, Prisma ORM, and PostgreSQL.

Following the database and application unification (`prisma/migrations/20261230000000_unify_issueflow_and_projectflow`), ProjectFlow also integrates **IssueFlow**—a customer-facing issue and share-portal subsystem—directly inside the same Next.js application, authentication boundary, and PostgreSQL schema.

---

## 2. Unified Platform Scope

ProjectFlow combines two tightly connected operational domains under one unified codebase (`c:\Users\Admin\Desktop\pro`):

1. **Project & Workforce Delivery (Core ProjectFlow)**
   - Hierarchical customer and branch registry (`CUS-XXX` / `BRN-XXX`, nested sub-branches).
   - Project lifecycle management (`PLANNING`, `ACTIVE`, `IN_PROGRESS`, `ON_HOLD`, `COMPLETED`, `ARCHIVED`) with customer/branch scoping and employee team assignment.
   - Task & Subtask (Story) execution with unique keys (`PF-001`), review/approval workflows, manual or subtask-synced progress, threaded comments, and immutable audit logs.
   - Employee directory, role-based portals, onboarding via direct password, temporary password, or single-use invite token (`/invite/[token]`).
   - Daily work follow-ups, Personal To-Do lists, internal department Tickets (`TCK-XXX`), collaborative Project Bugs (`BUG-XXX`), centralized activity history, workload/CSV/PDF reports, and in-app notifications.

2. **Customer Issue Tracker & External Share Portal (IssueFlow Integration)**
   - Customer-scoped issue numbering using unique company prefixes (`<ISSUE_KEY>-0001`, e.g., `ACME-0001`).
   - Optimistic concurrency checks on updates, internal vs. shared comment visibility, `@Name` mention notifications, assignment history, and escalation tracking.
   - Excel (`.xlsx`) import/template/export and CSV/JSON export.
   - Tokenized public customer portals (`/share/[token]`) with `READ`, `COMMENT`, and `UPLOAD` permission tiers, optional access-code challenge, and optional recipient email allow-lists.

---

## 3. Key Implemented Capabilities

| Capability | Identifier Format | Primary Workspace Routes |
| --- | --- | --- |
| Customer & Branch Registry | `CUS-XXX` / `BRN-XXX` | `/admin/customers`, `/employee/customers` |
| Project & Team Delivery | Project `cuid` | `/admin/projects`, `/employee/projects` |
| Story / Task & Subtasks | `PF-001` (`TaskCounter`) | `/admin/tasks`, `/employee/tasks` |
| Internal Department Tickets | `TCK-XXX` (`IssueKind.TICKET`) | `/admin/issues`, `/employee/issues` |
| Collaborative Project Bugs | `BUG-XXX` (`IssueKind.BUG`) | `/admin/issues?view=bugs`, `/employee/issues?view=bugs` |
| IssueFlow Customer Issues | `<PREFIX>-0001` (`CustomerIssue`) | `/admin/issueflow`, `/employee/issueflow` |
| Customer Share Portals | Cryptographic SHA-256 token | `/share/[token]` |
| Daily Work Follow-ups | Date-scoped entries | `/admin/daily-followups`, `/employee/daily-followup` |
| Personal To-Do Lists | User-scoped `PersonalTodo` | `/admin/todo`, `/employee/todo` |
| Organization Reports & Exports | CSV / PDF | `/admin/reports`, `/employee/reports` |
| Authentication | Auth.js v5 (Credentials, Keycloak OIDC, Google OAuth) | `/login`, `/register`, `/invite/[token]` |

---

## 4. Workspace Portals

- **Public Marketing & Entry Portal (`/`)**: Landing showcase (`Hero`, `Features`, `ProductShowcase`, `HowItWorks`, `Benefits`, `CallToAction`) with automatic redirect to the user's dashboard when already authenticated.
- **Administrator Workspace (`/admin/*`)**: Organization-wide visibility across customers, branches, projects, tasks, employees, tickets, project bugs, IssueFlow, daily follow-ups, reports, global audit history, notifications, personal to-do items, and environment/notification settings.
- **Employee Workspace (`/employee/*`)**: Role-scoped workspace restricted to assigned projects, assigned or project-scoped tasks, customer/branch dashboards relevant to assigned work, Issues & Follow-ups (department tickets and assigned-project bugs), IssueFlow, daily follow-ups, personal workload reports, notifications, personal to-do list, and self-service profile editing.
- **External Customer Share Portal (`/share/[token]`)**: Read/comment/upload portal isolated from internal authentication, scoped strictly to a single customer's non-archived issues.

---

## 5. Explicitly Not Implemented Features

To keep documentation strictly aligned with the verified source code, the following items are **NOT IMPLEMENTED**:

- **Self-Service Password Reset via Email**: `/forgot-password` renders a static notice directing users to contact their administrator; no SMTP/email service or password reset token endpoint exists.
- **Drag-and-Drop Employee Kanban Board (`/employee/board`)**: Navigating to `/employee/board` immediately redirects (`redirect("/employee/tasks")`) to the task workspace; active status updates happen via quick checkboxes, task work panels, and status controls.
- **AWS S3 / Object Storage Upload Driver**: Although `.env.example` and `src/lib/storage.ts` inspect `STORAGE_S3_*` variables, `getStorageStatus()` reports `"S3 client SDK is not installed in this build"` and only `STORAGE_DRIVER=local` is functional.
- **Application `Dockerfile` & Full-Stack Compose**: Only `docker-compose.keycloak.yml` exists in the repository; no app `Dockerfile` or PostgreSQL Compose service is defined.
- **Automated Test Suite**: No Jest/Vitest/Playwright test runner or `test` script is configured in `package.json`.
- **Outbound Email / Webhook Dispatch**: Invitation links, share links, and notifications are generated and stored in PostgreSQL and displayed in-app; no outbound email (SMTP) or webhook sender exists.

---

## 6. Documentation Index

| # | Document | Focus Area |
| --- | --- | --- |
| 01 | [Project Overview](./01-project-overview.md) | Scope, portals, implemented vs. not-implemented matrix |
| 02 | [System Architecture](./02-system-architecture.md) | App Router, Auth, Proxy, API/Action flows, containers |
| 03 | [Technology Stack](./03-technology-stack.md) | Verified frameworks, packages, tooling, and versions |
| 04 | [Database Schema and Relationships](./04-database-schema-and-relationships.md) | Full Prisma models, fields, keys, enums, indexes |
| 05 | [Module and Feature Documentation](./05-module-and-feature-documentation.md) | End-to-end functional & code workflows per module |
| 06 | [Admin and Employee Roles and Permissions](./06-admin-and-employee-roles-and-permissions.md) | RBAC matrix across UI, Server Actions, and APIs |
| 07 | [API Documentation](./07-api-documentation.md) | Full REST route specs & Server Actions catalog |
| 08 | [Docker Architecture and Deployment](./08-docker-architecture-and-deployment.md) | Keycloak Compose, env vars, networking, gaps |
| 09 | [Installation and Local Setup Guide](./09-installation-and-local-setup-guide.md) | Local dev setup, DB migrations, Keycloak bootstrap |
| 10 | [Testing Documentation](./10-testing-documentation.md) | Verification status & comprehensive manual test suite |
| 11 | [Admin User Manual](./11-admin-user-manual.md) | Step-by-step Administrator operational workflows |
| 12 | [Employee User Manual](./12-employee-user-manual.md) | Step-by-step Employee operational workflows |
| 13 | [External API Integration Documentation](./13-external-api-integration-documentation.md) | Keycloak, Google OAuth, Share Portal, Cron, Excel |
