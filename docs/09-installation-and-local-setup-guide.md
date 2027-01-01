# 09 — Installation and Local Setup Guide

> **Navigation:** [08 Docker Deployment](./08-docker-architecture-and-deployment.md) · **09 Local Setup** · [10 Testing](./10-testing-documentation.md) · [11 Admin Manual](./11-admin-user-manual.md)

## Table of Contents

- [1. Prerequisites](#1-prerequisites)
- [2. Step 1 — Clone & Install Dependencies](#2-step-1--clone--install-dependencies)
- [3. Step 2 — Configure PostgreSQL Database](#3-step-2--configure-postgresql-database)
- [4. Step 3 — Configure Environment Variables (`.env`)](#4-step-3--configure-environment-variables-env)
- [5. Step 4 — Generate Prisma Client, Migrate & Seed](#5-step-4--generate-prisma-client-migrate--seed)
- [6. Step 5 — Optional Keycloak Setup](#6-step-5--optional-keycloak-setup)
- [7. Step 6 — Run Development or Production Server](#7-step-6--run-development-or-production-server)
- [8. Scheduled Overdue Task Worker](#8-scheduled-overdue-task-worker)

---

## 1. Prerequisites

- **Node.js**: v20+ (`node -v`) and npm
- **PostgreSQL**: v14+ running locally or remotely (`psql` / PgAdmin)
- **Docker Desktop** *(optional, for containerized Keycloak)*: Compose v2
- **Python 3** *(optional, to run `scripts/keycloak_init.py`)* — uses Python standard library only (`urllib`, no `pip install` needed)

> **Windows PowerShell Note:** If script execution policy blocks `npm` / `npx` (`npm.ps1 cannot be loaded`), use `npm.cmd` and invoke local CLIs directly via `node .\node_modules\...`.

---

## 2. Step 1 — Clone & Install Dependencies

```powershell
cd c:\Users\Admin\Desktop\pro
npm.cmd install
```

Create the private local upload directory outside `public/`:

```powershell
New-Item -ItemType Directory -Force -Path ".\storage\uploads" | Out-Null
```

---

## 3. Step 2 — Configure PostgreSQL Database

Create a dedicated PostgreSQL database named `projectflow`:

```sql
CREATE DATABASE projectflow;
```

Verify PostgreSQL is listening (default `localhost:5432`).

---

## 4. Step 3 — Configure Environment Variables (`.env`)

Copy `.env.example` to `.env`:

```powershell
Copy-Item .env.example .env
```

Fill in `.env` with valid configuration values (never commit `.env` to version control):

```env
DATABASE_URL="postgresql://<db_user>:<db_password>@localhost:5432/projectflow?schema=public"

# Generate a secure random value via Node: node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
AUTH_SECRET="<generated-base64-secret>"
AUTH_URL="http://localhost:4000"

# Local private file storage
STORAGE_DRIVER="local"
STORAGE_LOCAL_DIR="./storage/uploads"
MAX_UPLOAD_SIZE_MB=10

# Optional: Scheduled Overdue Detection Bearer Secret
CRON_SECRET="<generated-cron-secret>"

# Optional: Keycloak OIDC (leave empty to use email+password login only)
AUTH_KEYCLOAK_ID="projectflow-web"
AUTH_KEYCLOAK_SECRET="<keycloak-client-secret>"
AUTH_KEYCLOAK_ISSUER="http://localhost:8080/realms/projectflow"

# Optional: Initial admin seed overrides
SEED_ADMIN_EMAIL="admin@projectflow.app"
SEED_ADMIN_PASSWORD="<choose-strong-admin-password>"
SEED_ADMIN_NAME="ProjectFlow Admin"
```

---

## 5. Step 4 — Generate Prisma Client, Migrate & Seed

Run Prisma client generation, apply all 16 schema migrations, and seed the initial `ADMIN` user:

```powershell
# Generate @prisma/client
node .\node_modules\prisma\build\index.js generate

# Apply all migrations
node .\node_modules\prisma\build\index.js migrate dev

# Seed initial ADMIN account (reads SEED_ADMIN_* env vars)
node .\node_modules\tsx\dist\cli.mjs prisma\seed.ts
```

To reset a corrupted or populated local database back to a clean initial seed state (destructive — deletes all local data):

```powershell
node .\node_modules\prisma\build\index.js migrate reset --force
node .\node_modules\tsx\dist\cli.mjs prisma\seed.ts
```

---

## 6. Step 5 — Optional Keycloak Setup

1. Start Keycloak on port `8080` via `docker-compose.keycloak.yml`:
   ```powershell
   docker compose -f docker-compose.keycloak.yml up -d
   ```
2. Run the zero-dependency bootstrap script (`scripts/keycloak_init.py`) to create the `projectflow` realm, `projectflow-web` confidential client (`redirectUris` matching ports `3000` & `4000`), `admin`/`employee` realm roles, and test admin user:
   ```powershell
   python scripts/keycloak_init.py
   ```
3. Copy the printed `AUTH_KEYCLOAK_ID`, `AUTH_KEYCLOAK_SECRET`, and `AUTH_KEYCLOAK_ISSUER` into `.env`.
   - Note: `scripts/keycloak_init.py` reads `KEYCLOAK_BASE_URL`, `KC_ADMIN_USERNAME`, `KC_ADMIN_PASSWORD`, `KC_REALM`, `KC_CLIENT_ID`, and `KC_APP_BASE_URL` from environment variables (check `.env` / script defaults).

---

## 7. Step 6 — Run Development or Production Server

### Development Mode (Port 4000)
```powershell
npm.cmd run dev
```
Open **http://localhost:4000** in your browser.

### Production Mode (Port 4000)
```powershell
npm.cmd run build
npm.cmd run start
```

Verify environment readiness by logging in as `ADMIN` and navigating to **Settings (`/admin/settings`)** to inspect live checks for PostgreSQL, `AUTH_SECRET`, OAuth providers, `STORAGE_DRIVER`, and `CRON_SECRET`.

---

## 8. Scheduled Overdue Task Worker

To detect overdue open tasks and create idempotent `TASK_OVERDUE` notifications outside the UI:
- **CLI runner**: `npm.cmd run cron:overdue` (executes `tsx prisma/check-overdue.ts`).
- **HTTP cron endpoint**: `POST http://localhost:4000/api/cron/overdue-tasks` with header `Authorization: Bearer <CRON_SECRET>`.
