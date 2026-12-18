# ProjectFlow

**Plan Better. Work Smarter. Deliver Faster.**

ProjectFlow is a full-stack SaaS project and task management platform built with Next.js App Router, TypeScript, Tailwind CSS, PostgreSQL, Prisma ORM, Auth.js (NextAuth v5), Recharts, and dnd-kit.

---

## Core Capabilities

- **Public SaaS Landing Page & Auth (`/`, `/login`, `/register`, `/invite/[token]`)**
  - Credential registration (`EMPLOYEE` role enforced server-side, `bcryptjs` cost 12 hashing) and login, one-time employee invite links, inactive account blocking, and optional Google OAuth (`AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`).
- **Admin Workspace (`/admin/*`)**
  - Real-time KPI dashboard & Recharts analytics (`/admin`)
  - Employee directory, invite / temporary-password creation, edit, activation & deactivation (`/admin/employees`)
  - Project CRUD, member assignment, lifecycle status & completion calculation (`/admin/projects`)
  - Task CRUD, concurrent-safe `PF-001` issue keys, workflow review (Approve / Request Changes), audit history (`/admin/tasks`)
  - Personal To-Do checklist (`/admin/todo`)
  - Notification center + overdue task checker (`/admin/notifications`)
  - Organization Workload & Performance Reports with Recharts, date presets/custom ranges, CSV & PDF exports (`/admin/reports`)
  - Workspace environment & readiness check (`/admin/settings`)
- **Employee Portal (`/employee/*`)**
  - Personal KPIs, deadlines, and activity (`/employee`)
  - Assigned projects (`/employee/projects`), assigned tasks (`/employee/tasks`)
  - Interactive dnd-kit Kanban board (`/employee/board`)
  - Personal To-Do list (`/employee/todo`)
  - Self-scoped workload & task charts (`/employee/reports`)
  - Scoped notifications (`/employee/notifications`) & profile (`/employee/profile`)
- **Collaboration, Search & Automation**
  - Threaded task and project comments with author/admin moderation rules
  - Private validated file attachments (magic-byte verification, size limits, safe filenames, authenticated downloads, local private disk or S3 credentials)
  - Role-scoped debounced Global Search (`/api/search`)
  - Idempotent notification generation & scheduled overdue scanner (`/api/cron/overdue-tasks`, `npm run cron:overdue`)

---

## Required Environment Variables

Copy `.env.example` to `.env` and set values before starting the application:

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string for Prisma ORM |
| `AUTH_SECRET` | Yes | Cryptographic secret for Auth.js JWT sessions (`openssl rand -base64 32` or `npx auth secret`) |
| `AUTH_URL` | Recommended in self-hosted HTTP/prod | Canonical site origin URL (e.g. `https://app.example.com`) |
| `AUTH_GOOGLE_ID` | Optional | Google OAuth 2.0 Client ID |
| `AUTH_GOOGLE_SECRET` | Optional | Google OAuth 2.0 Client Secret |
| `STORAGE_DRIVER` | Required for file uploads | `local` (private local disk outside `public/`) or `s3` |
| `STORAGE_LOCAL_DIR` | Required when `STORAGE_DRIVER=local` | Private upload directory (e.g. `./storage/uploads`) |
| `MAX_UPLOAD_SIZE_MB` | Optional (default `10`) | Maximum allowed attachment upload size in MB |
| `STORAGE_S3_*` | Required when `STORAGE_DRIVER=s3` | `STORAGE_S3_BUCKET`, `STORAGE_S3_REGION`, `STORAGE_S3_ENDPOINT`, `STORAGE_S3_ACCESS_KEY_ID`, `STORAGE_S3_SECRET_ACCESS_KEY` |
| `CRON_SECRET` | Recommended in production | Bearer token authorizing `POST /api/cron/overdue-tasks` |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` / `SEED_ADMIN_NAME` | For initial admin seed | Overrides default credentials when running `npx prisma db seed` |

---

## Local Setup & Database Commands

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure `.env`:**
   ```bash
   cp .env.example .env
   ```
   Fill in `DATABASE_URL`, `AUTH_SECRET`, and `STORAGE_DRIVER=local` + `STORAGE_LOCAL_DIR=./storage/uploads` (and `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`).

3. **Generate Prisma client and run PostgreSQL migrations:**
   ```bash
   npx prisma generate
   npx prisma migrate deploy
   ```

4. **Seed initial Administrator account:**
   ```bash
   npm run prisma:seed
   ```

5. **Run in development mode:**
   ```bash
   npm run dev
   ```

6. **Run in production mode locally:**
   ```bash
   npm run build
   npm run start
   ```

---

## Google OAuth Configuration

1. In [Google Cloud Console](https://console.cloud.google.com/), create OAuth 2.0 Web Application credentials.
2. Add authorized redirect URI:
   - Local: `http://localhost:3000/api/auth/callback/google`
   - Production: `https://your-domain.com/api/auth/callback/google`
3. Set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` in `.env`.

---

## Scheduled Overdue Task Detection

Trigger idempotent `TASK_OVERDUE` notifications cleanly without running duplicate scans during page loads:

- **HTTP Cron (Vercel Cron / GitHub Actions / External Scheduler):**
  ```bash
  curl -X POST https://your-domain.com/api/cron/overdue-tasks \
    -H "Authorization: Bearer $CRON_SECRET"
  ```
- **Host / Server CLI Cron:**
  ```bash
  npm run cron:overdue
  ```

---

## Production Deployment Steps

1. Provision a managed PostgreSQL database (Neon, Supabase, RDS, etc.) and configure `DATABASE_URL`.
2. Configure environment variables (`AUTH_SECRET`, `AUTH_URL`, optional `AUTH_GOOGLE_*`, `CRON_SECRET`, and private attachment storage settings) in your hosting platform.
3. Run `npx prisma generate && npx prisma migrate deploy` during CI/CD or release build.
4. Seed the initial Admin user once via `npm run prisma:seed` with strong credentials, then rotate or remove `SEED_ADMIN_PASSWORD` from runtime environment variables if desired.
5. Configure your scheduler to invoke `POST /api/cron/overdue-tasks` with `CRON_SECRET` on a regular cadence (e.g. hourly).
6. For multi-instance / serverless deployments (such as Vercel), use S3-compatible object storage instead of local ephemeral filesystem storage.
