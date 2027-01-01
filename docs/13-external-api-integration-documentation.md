# 13 — External API Integration Documentation

> **Navigation:** [11 Admin Manual](./11-admin-user-manual.md) · [12 Employee Manual](./12-employee-user-manual.md) · **13 External API Integrations** · [README](../README.md)

## Table of Contents

- [1. Keycloak OIDC & Admin REST Bootstrap](#1-keycloak-oidc--admin-rest-bootstrap)
- [2. Google OAuth 2.0 Integration](#2-google-oauth-20-integration)
- [3. External Customer Share Portal HTTP APIs](#3-external-customer-share-portal-http-apis)
- [4. Scheduled Overdue Task Webhook (`CRON_SECRET`)](#4-scheduled-overdue-task-webhook-cron_secret)
- [5. Excel (`.xlsx`) Import & Export Contract](#5-excel-xlsx-import--export-contract)
- [6. S3-Compatible Object Storage Status (`NOT IMPLEMENTED`)](#6-s3-compatible-object-storage-status-not-implemented)

---

## 1. Keycloak OIDC & Admin REST Bootstrap

### 1.1 Runtime OIDC Flow (`next-auth/providers/keycloak`)

Configured conditionally in `src/auth.ts` whenever `isKeycloakConfigured()` (`src/lib/env.ts`) confirms all three environment variables exist:
- `AUTH_KEYCLOAK_ID`
- `AUTH_KEYCLOAK_SECRET`
- `AUTH_KEYCLOAK_ISSUER` (e.g., `http://localhost:8080/realms/projectflow`)

**Discovery & Token Handling**:
- NextAuth discovers endpoints from `${AUTH_KEYCLOAK_ISSUER}/.well-known/openid-configuration`.
- Callback URI: `${AUTH_URL}/api/auth/callback/keycloak`.
- `allowDangerousEmailAccountLinking: true` allows Keycloak logins to attach cleanly to pre-provisioned PostgreSQL `User` records matching the same lowercased email address (`Account` table).
- `realm_access.roles` (and fallback `roles`) are mapped via `extractKeycloakRole()`: `"admin"` -> `Role.ADMIN`, `"employee"` -> `Role.EMPLOYEE`.

### 1.2 Automated Realm Bootstrap Script (`scripts/keycloak_init.py`)

A zero-dependency Python 3 script (`urllib.request`, `urllib.parse`, `json`, `os`) provisions a ready-to-use Keycloak realm via Keycloak's Admin REST API:

1. Polls `${KEYCLOAK_BASE_URL}/realms/master/.well-known/openid-configuration` until ready.
2. Exchanges `KC_ADMIN_USERNAME` + `KC_ADMIN_PASSWORD` against `/realms/master/protocol/openid-connect/token` (`client_id=admin-cli`, `grant_type=password`).
3. Creates/verifies realm (`KC_REALM`, default `projectflow`).
4. Creates/verifies confidential OIDC client (`KC_CLIENT_ID`, default `projectflow-web`) with `standardFlowEnabled=true`, `publicClient=false`, configured `redirectUris` (`/api/auth/callback/keycloak` on ports `3000` and `4000`) and `webOrigins`.
5. Fetches client secret from `/admin/realms/{realm}/clients/{uuid}/client-secret`.
6. Creates realm roles `admin` and `employee`, creates/updates an initial bootstrap user, assigns the `admin` role, and prints `.env` lines (`AUTH_KEYCLOAK_ID`, `AUTH_KEYCLOAK_SECRET`, `AUTH_KEYCLOAK_ISSUER`).

---

## 2. Google OAuth 2.0 Integration

Configured conditionally in `src/auth.ts` via `isGoogleOAuthConfigured()`:
- **Required Env Vars**: `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`.
- **Redirect URI**: `${AUTH_URL}/api/auth/callback/google`.
- **Sign-In Rules**: Requires `profile.email_verified === true` (returns `?error=OAuthUnverifiedEmail` otherwise), auto-creates active `EMPLOYEE` accounts if email is unrecognized, and links `Account` records safely on verified emails.

---

## 3. External Customer Share Portal HTTP APIs

Designed for external customer integrations or browser-based customer portals under `/share/[token]` (`src/lib/issueflow-share.ts`):

| Endpoint | Method | Purpose | Verification & Rate Limit |
| --- | --- | --- | --- |
| `/api/share/[token]/verify` | `POST` | Validate `email` allow-list & `accessCode`; set HMAC-SHA256 `httpOnly` cookie | 10 req / 15 min per `tokenPrefix + IP` |
| `/api/share/[token]/issues/[issueId]/comments` | `POST` | Submit public (`internal=false`) comment | Requires `COMMENT` or `UPLOAD` tier; 30 req / 15 min |
| `/api/share/[token]/issues/[issueId]/attachments` | `POST` | Upload customer attachment (`shareable=true`) | Requires `UPLOAD` tier; validated via `validateAttachmentFile`; 20 req / 15 min |
| `/api/share/[token]/attachments/[id]` | `GET` | Download/preview attachment marked `shareable=true` | Requires active `ShareLink` + cookie if gated |

### Token & Cookie Security Model
- Raw URL tokens are never persisted; PostgreSQL stores `SHA-256(token)` in `ShareLink.tokenHash`.
- Access codes are hashed with random 16-byte salt + `crypto.scryptSync(..., 64)` and verified via `crypto.timingSafeEqual`.
- Verification cookies (`if_share_<linkIdPrefix>`) are signed with HMAC-SHA256 using `AUTH_SECRET` (fallback ephemeral process secret if unset), `httpOnly: true`, `sameSite: "lax"`, `maxAge: 7 days`.

---

## 4. Scheduled Overdue Task Webhook (`CRON_SECRET`)

External schedulers (GitHub Actions, cron containers, Azure/AWS/Vercel schedulers, systemd timers) can invoke overdue task notifications over HTTP:

- **Endpoint**: `POST /api/cron/overdue-tasks`
- **Authentication Header**:
  ```http
  Authorization: Bearer <CRON_SECRET>
  ```
- **Security**: Uses `crypto.timingSafeEqual` against `process.env.CRON_SECRET`. Fails with `401` if missing/invalid and no `ADMIN` session cookie is present.
- **Success Response (`200 OK`)**:
  ```json
  {
    "ok": true,
    "checkedAt": "2026-12-30T10:00:00.000Z",
    "overdueTaskCount": 2,
    "notificationsCreated": 4
  }
  ```

---

## 5. Excel (`.xlsx`) Import & Export Contract

Handled via `exceljs` (`src/lib/issueflow.ts`):
- **Template Download**: `GET /api/issueflow/import-template` returns `issueflow-import-template.xlsx` (`ADMIN` only).
- **Bulk Import**: `POST /api/issueflow/import` (`multipart/form-data`: `customerId`, `.xlsx` `file` <= 5 MB, optional `dryRun="true"`). Maps columns for Title, Description, Status (`OPEN`, `PENDING`, `IN_PROGRESS`, `CLOSED`), Priority (`P1`–`P4`), Branch (by code or name), Assignee (by email or name), Due Date, Reported Date.
- **Bulk Export**: `GET /api/issueflow/export?format=xlsx|csv|json` (`ADMIN` only). All CSV/XLSX cells neutralize spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).

---

## 6. S3-Compatible Object Storage Status (`NOT IMPLEMENTED`)

Although `.env.example` includes commented variables `STORAGE_S3_BUCKET`, `STORAGE_S3_REGION`, `STORAGE_S3_ENDPOINT`, `STORAGE_S3_ACCESS_KEY_ID`, and `STORAGE_S3_SECRET_ACCESS_KEY`, inspecting `src/lib/storage.ts` confirms:
- `@aws-sdk/client-s3` is **not installed** in `package.json`.
- Setting `STORAGE_DRIVER=s3` returns `configured: false` with `"S3 client SDK is not installed in this build"`.
- Full S3 upload/download integration is **NOT IMPLEMENTED**. Use `STORAGE_DRIVER=local` with `STORAGE_LOCAL_DIR=./storage/uploads`.
