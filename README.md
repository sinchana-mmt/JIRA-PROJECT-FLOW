# ProjectFlow

Unified **Project Delivery, Workforce Tracking, Ticketing & Bug Tracking, Daily Follow-ups, IssueFlow Customer Portal, and Keycloak Authentication** platform built with **Next.js 16 (App Router)**, **React 19**, **TypeScript 5**, **Prisma ORM 6**, **PostgreSQL**, and **Auth.js v5**.

---

## Table of Contents

- [Prerequisites](#prerequisites)
- [Environment Configuration (`.env`)](#environment-configuration-env)
- [How to Run (Step-by-Step)](#how-to-run-step-by-step)
- [Optional: Keycloak Single Sign-On Setup](#optional-keycloak-single-sign-on-setup)
- [Available Scripts & Maintenance Commands](#available-scripts--maintenance-commands)
- [Workspace Routes Overview](#workspace-routes-overview)
- [Important Notes & Troubleshooting](#important-notes--troubleshooting)
- [Complete Documentation (`docs/`)](#complete-documentation-docs)

---

## Prerequisites

Make sure the following are installed before running the project:

- **Node.js**: `v20+` (`npm` included)
- **PostgreSQL**: `14+` or `16+` running locally (default `localhost:5432`) or accessible over network
- **Docker Desktop** *(optional)*: required only if running Keycloak via `docker-compose.keycloak.yml`
- **Python 3** *(optional)*: required only if running `scripts/keycloak_init.py` (uses Python standard library only; no `pip install` required)

> **Windows PowerShell Note:** If Windows ExecutionPolicy blocks `npm` or `npx` (`npm.ps1 cannot be loaded`), run `npm.cmd` instead of `npm`, and run local tools with `node .\node_modules\...` as shown below.

---

## Environment Configuration (`.env`)

Copy the example environment file:

```powershell
Copy-Item .env.example .env
```

Configure `.env` with your environment values (never commit `.env` or real secrets):

| Variable | Required | Description / Example |
| --- | --- | --- |
| `DATABASE_URL` | **Yes** | PostgreSQL connection string: `postgresql://<user>:<password>@localhost:5432/projectflow?schema=public` |
| `AUTH_SECRET` | **Yes** | Auth.js session signing key (generate with `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`) |
| `AUTH_URL` | Recommended | Base URL of the app (`http://localhost:4000` for default dev/start port) |
| `STORAGE_DRIVER` | For uploads | Set to `local` (`s3` client SDK is not installed in this build) |
| `STORAGE_LOCAL_DIR` | For uploads | Directory **outside** `public/`, e.g. `./storage/uploads` |
| `MAX_UPLOAD_SIZE_MB` | Optional | Max file upload size in MB (defaults to `10`) |
| `AUTH_KEYCLOAK_ID` | Optional | Keycloak client ID (e.g. `projectflow-web`) |
| `AUTH_KEYCLOAK_SECRET` | Optional | Keycloak confidential client secret |
| `AUTH_KEYCLOAK_ISSUER` | Optional | Keycloak realm issuer URL (e.g. `http://localhost:8080/realms/projectflow`) |
| `AUTH_GOOGLE_ID` | Optional | Google OAuth Client ID |
| `AUTH_GOOGLE_SECRET` | Optional | Google OAuth Client Secret |
| `CRON_SECRET` | Optional | Bearer token authorizing `POST /api/cron/overdue-tasks` |
| `SEED_ADMIN_EMAIL` | Optional | Initial Admin email used by `prisma/seed.ts` (default `admin@projectflow.app`) |
| `SEED_ADMIN_PASSWORD` | Optional | Initial Admin password used by `prisma/seed.ts` (min 8 characters) |
| `SEED_ADMIN_NAME` | Optional | Initial Admin display name (default `ProjectFlow Admin`) |

---

## How to Run (Step-by-Step)

### 1. Install Dependencies & Create Upload Directory

```powershell
cd c:\Users\Admin\Desktop\pro
npm.cmd install
New-Item -ItemType Directory -Force -Path ".\storage\uploads" | Out-Null
```

### 2. Create PostgreSQL Database

Create an empty PostgreSQL database named `projectflow`:

```sql
CREATE DATABASE projectflow;
```

Update `DATABASE_URL` in `.env` to point to this database.

### 3. Generate Prisma Client, Apply Migrations & Seed Admin

```powershell
# Generate Prisma Client
node .\node_modules\prisma\build\index.js generate

# Apply all database migrations
node .\node_modules\prisma\build\index.js migrate dev

# Seed the initial ADMIN user (uses SEED_ADMIN_* env vars if set)
node .\node_modules\tsx\dist\cli.mjs prisma\seed.ts
```

### 4. Start the Application

- **Development server** (runs on **http://localhost:4000**):
  ```powershell
  npm.cmd run dev
  ```

- **Production build & start** (runs on **http://localhost:4000**):
  ```powershell
  npm.cmd run build
  npm.cmd run start
  ```

Open **http://localhost:4000** in your browser and log in at `/login`.

---

## Optional: Keycloak Single Sign-On Setup

Keycloak is optional—email + password authentication always works as a fallback. To enable Keycloak OIDC sign-in:

1. Start the Keycloak container on port `8080`:
   ```powershell
   docker compose -f docker-compose.keycloak.yml up -d
   ```
2. Run the bootstrap script to create the `projectflow` realm, `projectflow-web` confidential client, `admin` / `employee` realm roles, and update `.env`:
   ```powershell
   python scripts/keycloak_init.py
   ```
3. Restart the Next.js server (`npm.cmd run dev` or `npm.cmd run start`). The **Continue with Keycloak** button appears automatically on `/login` once all three `AUTH_KEYCLOAK_*` variables are set.

---

## Available Scripts & Maintenance Commands

| Command | Purpose |
| --- | --- |
| `npm.cmd run dev` | Start Next.js development server on port `4000` |
| `npm.cmd run build` | Build production Next.js application |
| `npm.cmd run start` | Start production Next.js server on port `4000` |
| `npm.cmd run lint` | Run ESLint static analysis |
| `node .\node_modules\typescript\bin\tsc --noEmit` | Run TypeScript typechecking |
| `npm.cmd run prisma:generate` | Regenerate Prisma Client after schema changes |
| `npm.cmd run prisma:migrate` | Run interactive Prisma development migrations |
| `npm.cmd run prisma:seed` | Run `prisma/seed.ts` to upsert the initial `ADMIN` account |
| `npm.cmd run cron:overdue` | Run `prisma/check-overdue.ts` to generate overdue task notifications |
| `node .\node_modules\prisma\build\index.js migrate reset --force` | Wipe & re-apply migrations cleanly (destructive on local DB) |

---

## Workspace Routes Overview

| Area | Entry URL | Who Can Access |
| --- | --- | --- |
| Public Landing & Login | `/`, `/login`, `/register`, `/invite/[token]` | Public |
| Admin Workspace | `/admin` (`/customers`, `/projects`, `/tasks`, `/employees`, `/issues`, `/issueflow`, `/daily-followups`, `/reports`, `/history`, `/notifications`, `/todo`, `/settings`) | `ADMIN` only |
| Employee Workspace | `/employee` (`/customers`, `/projects`, `/tasks`, `/issues`, `/issueflow`, `/daily-followup`, `/reports`, `/history`, `/notifications`, `/todo`, `/profile`) | `EMPLOYEE` only |
| External Customer Share Portal | `/share/[token]` | Public token visitors (verified via access code / allow-list if configured) |

---

## Important Notes & Troubleshooting

- **Port `4000`**: `package.json` configures both `dev` and `start` on `-p 4000`. Set `AUTH_URL=http://localhost:4000` and ensure OAuth redirect URIs point to `http://localhost:4000/api/auth/callback/...`.
- **File Uploads Return `503`**: Confirm `STORAGE_DRIVER=local` and `STORAGE_LOCAL_DIR=./storage/uploads` are set in `.env`. Paths inside `public/` are rejected by design.
- **Health Checks**: Log in as `ADMIN` and visit `/admin/settings` to view live readiness indicators for PostgreSQL connectivity, `AUTH_SECRET`, OAuth providers, private storage, and `CRON_SECRET`.
- **Known Unimplemented Items**: Self-service email password reset (`/forgot-password`), `STORAGE_DRIVER=s3`, automated test runner (`npm test`), app `Dockerfile`, and outbound email/SMTP sending are not implemented in this codebase.

---

## Complete Documentation (`docs/`)

Detailed technical, architectural, schema, API, deployment, testing, and user guides live in [`docs/`](./docs/):

- **PDF Bundle**: [`docs/ProjectFlow-Complete-Documentation.pdf`](./docs/ProjectFlow-Complete-Documentation.pdf)

| # | Document | Topic |
| --- | --- | --- |
| 01 | [Project Overview](./docs/01-project-overview.md) | Scope, portals, implemented vs. not-implemented features |
| 02 | [System Architecture](./docs/02-system-architecture.md) | App Router, Proxy, Server Actions, Auth flow, storage |
| 03 | [Technology Stack](./docs/03-technology-stack.md) | Packages, frameworks, and runtime versions |
| 04 | [Database Schema and Relationships](./docs/04-database-schema-and-relationships.md) | All 30 Prisma models, 11 enums, indexes, ER diagram |
| 05 | [Module and Feature Documentation](./docs/05-module-and-feature-documentation.md) | Detailed functional workflows across every module |
| 06 | [Admin and Employee Roles and Permissions](./docs/06-admin-and-employee-roles-and-permissions.md) | Role matrix, Keycloak sync, Share Portal tiers |
| 07 | [API Documentation](./docs/07-api-documentation.md) | All 17 HTTP Route Handlers & Server Actions |
| 08 | [Docker Architecture and Deployment](./docs/08-docker-architecture-and-deployment.md) | Keycloak Compose setup, volumes, networking |
| 09 | [Installation and Local Setup Guide](./docs/09-installation-and-local-setup-guide.md) | Detailed local setup walkthrough |
| 10 | [Testing Documentation](./docs/10-testing-documentation.md) | Build/lint checks and manual verification cases |
| 11 | [Admin User Manual](./docs/11-admin-user-manual.md) | Step-by-step Administrator guide |
| 12 | [Employee User Manual](./docs/12-employee-user-manual.md) | Step-by-step Employee guide |
| 13 | [External API Integration Documentation](./docs/13-external-api-integration-documentation.md) | Keycloak, Google OAuth, Share APIs, Cron, ExcelJS |
