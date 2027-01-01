# 08 — Docker Architecture and Deployment

> **Navigation:** [07 API Docs](./07-api-documentation.md) · **08 Docker & Deployment** · [09 Local Setup](./09-installation-and-local-setup-guide.md) · [10 Testing](./10-testing-documentation.md)

## Table of Contents

- [1. Current Containerization Inventory](#1-current-containerization-inventory)
- [2. Implemented Docker Compose (`docker-compose.keycloak.yml`)](#2-implemented-docker-compose-docker-composekeycloakyml)
- [3. Container Networking & Volumes](#3-container-networking--volumes)
- [4. PostgreSQL Configuration](#4-postgresql-configuration)
- [5. Environment Variables Reference (Redacted)](#5-environment-variables-reference-redacted)
- [6. Build & Start Commands](#6-build--start-commands)
- [7. Troubleshooting](#7-troubleshooting)

---

## 1. Current Containerization Inventory

| Artifact | Repository Status | Notes |
| --- | --- | --- |
| `docker-compose.keycloak.yml` | **IMPLEMENTED** | Runs `quay.io/keycloak/keycloak:26.0` on port `8080` |
| Application `Dockerfile` | **NOT IMPLEMENTED** | Next.js app runs directly on host Node.js (`next build` / `next start -p 4000`) |
| Full-Stack `docker-compose.yml` (App + Postgres + Keycloak) | **NOT IMPLEMENTED** | PostgreSQL and Next.js are configured and run natively on the host or external managed services |

---

## 2. Implemented Docker Compose (`docker-compose.keycloak.yml`)

The file `docker-compose.keycloak.yml` at the repository root defines a single Keycloak development container:

```yaml
services:
  keycloak:
    image: quay.io/keycloak/keycloak:26.0
    container_name: projectflow-keycloak
    command: ["start-dev"]
    environment:
      KC_BOOTSTRAP_ADMIN_USERNAME: <your-keycloak-admin-username>
      KC_BOOTSTRAP_ADMIN_PASSWORD: <your-keycloak-admin-password>
      KC_HEALTH_ENABLED: "true"
    ports:
      - "8080:8080"
    volumes:
      - keycloak_data:/opt/keycloak/data
    restart: unless-stopped

volumes:
  keycloak_data:
```

> **Security Note:** Never commit production credentials into Compose files. Always override `KC_BOOTSTRAP_ADMIN_USERNAME` and `KC_BOOTSTRAP_ADMIN_PASSWORD` cleanly for shared or production environments, and configure Keycloak with `start` + TLS reverse proxy + dedicated external database rather than `start-dev`.

---

## 3. Container Networking & Volumes

```mermaid
flowchart TB
    Browser["Client Browser"]
    NextJS["Host Next.js Server (:4000)"]
    Postgres[("PostgreSQL Server (:5432)")]
    LocalDisk[("Host Private Storage (./storage/uploads)")]

    subgraph DockerHost["Docker Engine"]
        KC["Container: projectflow-keycloak (:8080)\nstart-dev · KC_HEALTH_ENABLED=true"]
        Vol["Named Volume: keycloak_data\n-> /opt/keycloak/data"]
        KC --- Vol
    end

    Browser -- "HTTP :4000" --> NextJS
    Browser -- "OIDC Login Redirect :8080" --> KC
    NextJS -- "TCP :5432 (DATABASE_URL)" --> Postgres
    NextJS -- "Server-to-Server Token Exchange :8080" --> KC
    NextJS -- "File R/W (outside public/)" --> LocalDisk
```

- **Port Mapping**: Host port `8080` maps to container port `8080` (`HTTP`). Next.js runs on port `4000` (configured in `package.json`: `"dev": "next dev -p 4000"`, `"start": "next start -p 4000"`).
- **Named Volume (`keycloak_data`)**: Mounted at `/opt/keycloak/data` inside `projectflow-keycloak`, persisting H2 dev database realms, clients, roles, and users across container restarts unless `docker compose ... down -v` is executed.
- **Persistent App Storage**: Attachments and avatars are stored on the host filesystem at `STORAGE_LOCAL_DIR` (outside `public/`). If containerizing the Next.js app in the future, mount a persistent volume to `STORAGE_LOCAL_DIR`.

---

## 4. PostgreSQL Configuration

PostgreSQL is external to `docker-compose.keycloak.yml` and connected via `DATABASE_URL` in `.env` (`prisma/schema.prisma`):
- Format: `postgresql://<db_user>:<db_password>@<host>:5432/projectflow?schema=public`
- Applied via Prisma migrations (`prisma/migrations/*`).
- Singleton connection pooling handled in `src/lib/prisma.ts`.

---

## 5. Environment Variables Reference (Redacted)

Verified from `.env.example` and runtime code (`src/auth.ts`, `src/lib/env.ts`, `src/lib/storage.ts`, `prisma/seed.ts`):

| Variable | Required | Purpose | Example Placeholder |
| --- | --- | --- | --- |
| `DATABASE_URL` | **Yes** | PostgreSQL connection URI | `postgresql://<user>:<password>@localhost:5432/projectflow?schema=public` |
| `AUTH_SECRET` | **Yes** | Signs Auth.js JWT & Share cookies | `<random-base64-32-byte-secret>` |
| `AUTH_URL` | Recommended | Canonical base URL (determines cookie `Secure` flag) | `http://localhost:4000` |
| `AUTH_KEYCLOAK_ID` | Optional | Keycloak OIDC client ID | `projectflow-web` |
| `AUTH_KEYCLOAK_SECRET` | Optional | Keycloak confidential client secret | `<keycloak-client-secret>` |
| `AUTH_KEYCLOAK_ISSUER` | Optional | Keycloak realm issuer URI | `http://localhost:8080/realms/projectflow` |
| `AUTH_GOOGLE_ID` | Optional | Google OAuth Client ID | `<google-client-id>` |
| `AUTH_GOOGLE_SECRET` | Optional | Google OAuth Client Secret | `<google-client-secret>` |
| `STORAGE_DRIVER` | For uploads | Set `local` (only working driver; `s3` SDK **NOT IMPLEMENTED**) | `local` |
| `STORAGE_LOCAL_DIR` | For uploads | Local folder outside `public/` | `./storage/uploads` |
| `MAX_UPLOAD_SIZE_MB` | Optional | Max attachment size in MB (default `10`) | `10` |
| `CRON_SECRET` | Optional | Bearer secret authorizing `POST /api/cron/overdue-tasks` | `<random-cron-secret>` |
| `SEED_ADMIN_EMAIL` | Optional | Override seeded admin email during `prisma db seed` | `admin@projectflow.app` |
| `SEED_ADMIN_PASSWORD` | Optional | Override seeded admin password (>= 8 chars) | `<initial-admin-password>` |
| `SEED_ADMIN_NAME` | Optional | Override seeded admin display name | `ProjectFlow Admin` |

---

## 6. Build & Start Commands

### Start Keycloak Container
```powershell
docker compose -f docker-compose.keycloak.yml up -d
```

### Bootstrap Realm & Roles (Keycloak Running)
```powershell
python scripts/keycloak_init.py
```

### Build & Start Next.js Application (Host)
```powershell
npm.cmd install
npm.cmd run prisma:generate
node .\node_modules\prisma\build\index.js migrate deploy
npm.cmd run build
npm.cmd run start
```

---

## 7. Troubleshooting

| Symptom | Root Cause | Resolution |
| --- | --- | --- |
| `503 Attachment storage is not configured` | Missing `STORAGE_DRIVER=local` or `STORAGE_LOCAL_DIR`, or path inside `public/` | Set `STORAGE_DRIVER=local` and `STORAGE_LOCAL_DIR=./storage/uploads` in `.env`, then restart app |
| Keycloak login button hidden on `/login` | `isKeycloakConfigured()` returns false because one of `AUTH_KEYCLOAK_ID`, `AUTH_KEYCLOAK_SECRET`, or `AUTH_KEYCLOAK_ISSUER` is empty | Populate all three variables cleanly and restart server |
| Keycloak redirects fail with `invalid_grant` or `redirect_uri` mismatch | Port mismatch (`3000` vs `4000`) in Keycloak Valid Redirect URIs | Add `http://localhost:4000/api/auth/callback/keycloak` and `http://127.0.0.1:4000/api/auth/callback/keycloak` to client URIs |
| Keycloak admin login fails during `keycloak_init.py` | Existing `keycloak_data` volume was initialized with different bootstrap credentials | Provide matching `KC_ADMIN_USERNAME` / `KC_ADMIN_PASSWORD` env vars to `keycloak_init.py`, or wipe dev volume with `down -v` |
| `npx` / `npm` blocked on Windows PowerShell | PowerShell ExecutionPolicy blocks `.ps1` wrappers | Invoke `npm.cmd` and `node .\node_modules\<pkg>\...` directly |
