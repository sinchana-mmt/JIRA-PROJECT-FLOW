# 02 — System Architecture

> **Navigation:** [01 Overview](./01-project-overview.md) · **02 System Architecture** · [03 Tech Stack](./03-technology-stack.md) · [04 Database Schema](./04-database-schema-and-relationships.md)

## Table of Contents

- [1. Architectural Overview](#1-architectural-overview)
- [2. Frontend Architecture](#2-frontend-architecture)
- [3. Backend Architecture](#3-backend-architecture)
- [4. Database Connection & Prisma ORM](#4-database-connection--prisma-orm)
- [5. Authentication & Session Flow](#5-authentication--session-flow)
- [6. API Request & Server Action Flow](#6-api-request--server-action-flow)
- [7. Private File Storage & Security](#7-private-file-storage--security)
- [8. Container Architecture](#8-container-architecture)

---

## 1. Architectural Overview

ProjectFlow uses a monolithic Next.js 16 (App Router) architecture running on Node.js with server-side React rendering, Next.js Server Actions for mutations, REST Route Handlers for file/binary/cron/search/external-share traffic, Auth.js v5 for authentication, and Prisma ORM connected to PostgreSQL.

```mermaid
flowchart TB
    Browser["Browser (Admin / Employee / External Visitor)"]
    Proxy["Next.js Request Proxy (src/proxy.ts)"]
    RSC["Server Components & Layouts (src/app/**)"]
    Actions["Server Actions (src/app/actions/**)"]
    API["REST Route Handlers (src/app/api/**)"]
    Auth["Auth.js v5 (src/auth.ts & src/auth.config.ts)"]
    Domain["Domain Services & Zod Validators (src/lib/**)"]
    Prisma["Prisma Client Singleton (src/lib/prisma.ts)"]
    PG[("PostgreSQL Database")]
    LocalFS[("Local Private Disk Storage (STORAGE_LOCAL_DIR)")]
    KC["Keycloak 26.0 OIDC (Docker: projectflow-keycloak)"]
    Google["Google OAuth 2.0 (Optional)"]

    Browser --> Proxy
    Proxy --> RSC
    Proxy --> Actions
    Proxy --> API
    RSC --> Domain
    Actions --> Domain
    API --> Domain
    API --> Auth
    Actions --> Auth
    Auth --> KC
    Auth --> Google
    Auth --> Prisma
    Domain --> Prisma
    Prisma --> PG
    API --> LocalFS
```

---

## 2. Frontend Architecture

### 2.1 Rendering Model & Layout Composition

- **Next.js App Router (`src/app/`)**: Pages and layouts default to React Server Components (`RSC`). Client interactivity is isolated into `'use client'` modules inside `src/components/**`.
- **Next.js 16 Features (`next.config.ts`)**:
  - `cacheComponents: true` and `partialPrefetching: true` are enabled. Dynamic user-authenticated code calls `await connection()` inside `getCurrentUser()` (`src/lib/auth.ts`) and wraps asynchronous dynamic content in `<Suspense>` boundaries.
  - Security headers are injected globally via `headers()` in `next.config.ts`:
    - `X-Frame-Options: DENY`
    - `X-Content-Type-Options: nosniff`
    - `Referrer-Policy: strict-origin-when-cross-origin`
    - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- **Styling & UI**:
  - Tailwind CSS v4 configured via `@tailwindcss/turbopack` rule in `next.config.ts` and `src/app/globals.css`.
  - Charts powered by `recharts` (`ReportCharts.tsx`, `EmployeeWorkloadChart.tsx`, `ProjectProgressChart.tsx`, `TaskStatusChart.tsx`).
  - Icons provided by `lucide-react`.
  - Drag-and-drop dependency (`@dnd-kit/core`, `@dnd-kit/utilities`) is installed in `package.json`; `EmployeeKanbanBoard.tsx` exists under `src/components/employee/`, while `/employee/board` currently redirects to `/employee/tasks`.

### 2.2 Portal Shells

- **Admin Shell (`src/components/admin/AdminShell.tsx`, `AdminSidebar.tsx`, `AdminHeader.tsx`)**: Wraps all `/admin/**` pages with collapsible navigation (13 sidebar items), global `Ctrl+K` search (`GlobalSearch.tsx`), notification bell (`NotificationBell.tsx`), and user profile menu.
- **Employee Shell (`src/components/employee/EmployeeShell.tsx`, `EmployeeSidebar.tsx`, `EmployeeHeader.tsx`)**: Wraps all `/employee/**` pages with collapsible navigation (12 sidebar items), global search, notification bell, and profile menu.
- **Auth Shell (`src/components/auth/AuthShell.tsx`)**: Shared layout for `/login`, `/register`, `/forgot-password`, and `/invite/[token]`.

---

## 3. Backend Architecture

The backend splits responsibilities cleanly between three layers:

1. **Authorization & Guards (`src/lib/auth.ts`)**
   - `getCurrentUser()`: Calls `await connection()`, reads `await auth()`, queries `prisma.user` by `id`, and returns `null` if the user is missing, `isActive === false`, or `deletedAt !== null`.
   - `requireAuth()`: Calls `getCurrentUser()`, redirecting unauthenticated requests to `/login`.
   - `requireRole(expectedRole)`: Calls `requireAuth()`, redirecting mismatched roles to their home portal (`/admin` or `/employee`).
2. **Server Actions (`src/app/actions/*.ts`)**
   - Primary mutation transport for authenticated portal forms and buttons (creating/updating customers, branches, projects, tasks, subtasks, employees, tickets, bugs, comments, daily follow-ups, IssueFlow records, share links, todos, and notifications).
   - Every Server Action validates input using Zod schemas under `src/lib/validations/*.ts`, executes mutations inside `prisma.$transaction(...)` alongside `Activity` / `*History` / `Notification` writes, and calls `revalidatePath(...)`.
3. **REST API Route Handlers (`src/app/api/**/route.ts`)**
   - Used where multipart `FormData` binary uploads, binary file/PDF/CSV/XLSX downloads, Auth.js OAuth callbacks, cron POST triggers, debounced global search JSON, or cookie-based external share verification are required.
4. **Domain Service Layer (`src/lib/*.ts`)**
   - Pure server-only modules (`import "server-only"`) encapsulate DB queries, permission predicates, key generation (`PF-XXX`, `TCK-XXX`, `BUG-XXX`, `CUS-XXX`, `BRN-XXX`, `<PREFIX>-0001`), notification fan-out, and aggregation logic.

---

## 4. Database Connection & Prisma ORM

- **Driver & Engine**: PostgreSQL connected via `@prisma/client` (`6.19.3`) using `DATABASE_URL`.
- **Singleton Management (`src/lib/prisma.ts`)**:
  - Uses `globalThis.prisma` caching in non-production environments to avoid exhausting PostgreSQL connection pools during Next.js hot reloads.
  - Performs runtime schema-delegate health check (`customer`, `customerBranch`, `customerIssue`, `shareLink` delegates) before reusing a cached client instance, forcing clean reinstantiation if the generated Prisma client changed.
  - Logging level is `["error", "warn"]` in development and `["error"]` in production.
- **Counters & Transactions**:
  - `TaskCounter` (`PF`, `TCK`, `BUG` rows) paired with transactional `INSERT ... ON CONFLICT DO UPDATE` raw SQL queries guarantees collision-free sequential keys even under concurrent creation.
  - `Customer.nextIssueNumber` is incremented inside `prisma.$transaction` when creating or bulk-importing IssueFlow `CustomerIssue` records.

---

## 5. Authentication & Session Flow

ProjectFlow implements a dual-layer boundary: **Edge/Proxy JWT inspection (`src/proxy.ts`)** and **Node.js database verification (`src/auth.ts` + `src/lib/auth.ts`)**.

```mermaid
sequenceDiagram
    actor User
    participant Proxy as "src/proxy.ts (NextAuth edge)"
    participant Auth as "src/auth.ts (Node Providers)"
    participant KC as "Keycloak / Google OAuth"
    participant DB as "PostgreSQL (User / Account)"

    User->>Proxy: Request /admin or /employee or /login
    alt Public / Share route (/share/*, /api/share/*, /api/auth/*)
        Proxy-->>User: Allow through
    else Unauthenticated on /admin* or /employee*
        Proxy-->>User: 307 Redirect to /login
    else Unauthenticated on /login
        User->>Auth: Submit Credentials OR Click Keycloak/Google
        alt Keycloak / Google OAuth
            Auth->>KC: Authorization Code + PKCE Flow
            KC-->>Auth: ID Token + UserInfo + realm_access.roles
            Auth->>DB: signIn() verifies email, active status, creates/links Account & User
        else Email + Password
            Auth->>DB: Query User by email (isActive=true, deletedAt=null)
            Auth->>Auth: bcrypt.compare(password, passwordHash)
        end
        Auth->>Auth: jwt() attaches id, role, isActive (24h maxAge)
        Auth-->>User: Set signed session cookie -> /auth/redirect
        User->>Proxy: GET /auth/redirect
        Proxy->>DB: getCurrentUser() resolves Role
        Proxy-->>User: Redirect to /admin or /employee
    end
```

Key design behaviors from `src/auth.ts` and `src/auth.config.ts`:
- **Session Strategy**: `jwt` with `maxAge: 60 * 60 * 24` (24 hours) combined with `PrismaAdapter(prisma)` for OAuth `Account` linking.
- **Role Resolution for Keycloak**: Inspects `realm_access.roles` (plus top-level `roles` claim); case-insensitively maps `"admin"` to `Role.ADMIN` and `"employee"` to `Role.EMPLOYEE` for brand-new users (preserving existing database roles if already provisioned, unless `realm_access.roles` explicitly updates).
- **Email Verification Guard for OAuth**: `signIn` blocks unverified Google emails; for Keycloak it checks `email_verified` only if Keycloak explicitly returns `email_verified === false` (allowing local dev Keycloak users whose claim is omitted).
- **Soft-Delete / Deactivation Enforcement**: Every Server Component and API handler calls `getCurrentUser()`, which re-validates `isActive === true` and `deletedAt === null` in PostgreSQL on each request so deactivated users lose access immediately without waiting for JWT expiration.

---

## 6. API Request & Server Action Flow

### 6.1 Authenticated API Request Flow

1. Client invokes `/api/*` with HTTP session cookie (or `Authorization: Bearer <CRON_SECRET>` for `/api/cron/overdue-tasks`).
2. Route handler calls `getCurrentUser()` -> returns `401` JSON `{ error }` if missing/inactive.
3. Role/ownership check -> returns `403` JSON `{ error }` on unauthorized role or record access.
4. Input validation (`FormData` or Zod `safeParse`) -> returns `400` JSON `{ error }` on malformed payloads or invalid files.
5. Domain service / Prisma execution -> returns `200`/`201` JSON or streamed binary (`Response` with `X-Content-Type-Options: nosniff`).

### 6.2 Public Share Portal Request Flow (`/share/[token]`)

1. Requests matching `/share/*` and `/api/share/*` bypass standard login in `src/proxy.ts`.
2. `src/lib/issueflow-share.ts` hashes the URL `token` with SHA-256 and looks up `ShareLink` where `revokedAt IS NULL` and (`expiresAt IS NULL` or `expiresAt > NOW()`).
3. If `accessCodeHash` or `ShareLinkRecipient` rows exist, `verifyShareAccess()` validates an HTTP-only HMAC-SHA256 signed cookie (`if_share_<linkIdPrefix>`). Until verified, the visitor sees the verification form calling `POST /api/share/[token]/verify`.
4. Rate limiting (`in-memory Map` per key prefix + IP in 15-minute windows) throttles `/verify` (10 req), `/comments` (30 req), and `/attachments` (20 req).

---

## 7. Private File Storage & Security

Implemented in `src/lib/storage.ts`, `src/lib/file-validation.ts`, and `src/lib/issueflow.ts`:
- Files are **never stored in `public/`**. `resolveLocalBaseDir()` explicitly throws/rejects any `STORAGE_LOCAL_DIR` pointing inside `public/`.
- Uploaded buffers are validated by **filename sanitization**, **size cap** (`MAX_UPLOAD_SIZE_MB`, default `10`), **extension allow-list** (blocking `.svg`, `.html`, `.js`, executables, etc.), **magic-byte inspection** (PNG, JPEG, PDF, WebP, GIF), and **ZIP header inspection** for Office OpenXML (`.docx`, `.xlsx`, `.pptx`) to guard against dangerous extensions inside archives.
- Files are stored using random UUID keys (`attachments/<targetType>/<targetId>/<uuid>.<ext>` or `issueflow/<customerId>/<issueId>/<uuid>.<ext>` or `avatars/<uuid>.jpg`) with `wx` exclusive creation flags.
- Downloads check per-record access permissions and stream with `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`, and `Content-Security-Policy: sandbox` on inline previews (`?preview=1`).

---

## 8. Container Architecture

In the current repository, **only Keycloak** has a container definition (`docker-compose.keycloak.yml`):

```mermaid
flowchart LR
    HostApp["Host Process: Next.js Server\n(localhost:4000 / 3000)"]
    HostPG[("Host Process: PostgreSQL 16+\n(localhost:5432/projectflow)")]
    DockerKC["Docker Container: projectflow-keycloak\nquay.io/keycloak/keycloak:26.0\nstart-dev (0.0.0.0:8080)"]
    VolKC[("Docker Volume:\nkeycloak_data -> /opt/keycloak/data")]

    HostApp -- "DATABASE_URL (TCP 5432)" --> HostPG
    HostApp -- "AUTH_KEYCLOAK_ISSUER (HTTP 8080)" --> DockerKC
    DockerKC -- "Persists realm & users" --> VolKC
```

> **Note (`NOT IMPLEMENTED`):** A production application `Dockerfile` and a multi-container `docker-compose.yml` for bundling Next.js + PostgreSQL + Keycloak together are **NOT IMPLEMENTED** in this repository. See [08 — Docker Architecture and Deployment](./08-docker-architecture-and-deployment.md).
