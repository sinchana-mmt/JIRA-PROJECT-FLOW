# 03 — Technology Stack

> **Navigation:** [01 Overview](./01-project-overview.md) · [02 Architecture](./02-system-architecture.md) · **03 Technology Stack** · [04 Database Schema](./04-database-schema-and-relationships.md)

## Table of Contents

- [1. Runtime & Core Framework](#1-runtime--core-framework)
- [2. Database & ORM](#2-database--orm)
- [3. Authentication & Security Libraries](#3-authentication--security-libraries)
- [4. UI, Styling & Data Visualization](#4-ui-styling--data-visualization)
- [5. Document, Spreadsheet & Export Tooling](#5-document-spreadsheet--export-tooling)
- [6. Developer & Build Tooling](#6-developer--build-tooling)
- [7. External & Infrastructure Services](#7-external--infrastructure-services)

---

## 1. Runtime & Core Framework

Exact versions verified from `package.json`:

| Component | Package / Technology | Version | Purpose |
| --- | --- | --- | --- |
| Full-stack Framework | `next` | `16.5.1` | App Router, Server Components, Server Actions, Route Handlers, Proxy |
| UI Library | `react` / `react-dom` | `19.3.1` | Component rendering & concurrent UI |
| Language | `typescript` | `^5` | Strict static typing (`tsconfig.json`) |
| Server Guard | `server-only` | `^0.0.1` | Compile-time guard preventing server modules from bundling in client code |
| Runtime | Node.js | `>=20` (`@types/node ^20`) | Server execution, `node:crypto`, `node:fs/promises` |

---

## 2. Database & ORM

| Component | Package / Technology | Version | Purpose |
| --- | --- | --- | --- |
| Primary Database | PostgreSQL | 14+ / 16 | Unified ACID relational database (`projectflow`) |
| ORM & Migrations | `prisma` / `@prisma/client` | `^6.19.3` | Schema definition (`prisma/schema.prisma`), typed queries, SQL migrations |
| Seed / CLI Runner | `tsx` | `^4.23.16` | Executes `prisma/seed.ts` and `prisma/check-overdue.ts` |

---

## 3. Authentication & Security Libraries

| Component | Package / Technology | Version | Purpose |
| --- | --- | --- | --- |
| Auth Framework | `next-auth` (Auth.js v5) | `^5.0.0-beta.32` | JWT session management, Credentials, Keycloak OIDC, Google OAuth |
| Prisma Auth Adapter | `@auth/prisma-adapter` | `^2.11.3` | Persists OAuth `Account` links to PostgreSQL |
| Password Hashing | `bcryptjs` | `^3.0.3` | Cost-12 bcrypt hashing for local passwords |
| Schema Validation | `zod` | `^4.6.7` | Server Action, API query/body, and form input validation (`src/lib/validations/*`) |
| Native Crypto | Node.js `node:crypto` | Built-in | `scrypt` share access codes, HMAC cookies, SHA-256 tokens, `timingSafeEqual` |

---

## 4. UI, Styling & Data Visualization

| Component | Package / Technology | Version | Purpose |
| --- | --- | --- | --- |
| Styling Engine | `tailwindcss` & `@tailwindcss/turbopack` | `4.3.3` | Utility-first styling compiled via Turbopack CSS rules |
| Icons | `lucide-react` | `^1.92.0` | UI icon system across sidebars, cards, tables, and forms |
| Charts | `recharts` | `^3.11.3` | Admin dashboard charts & workload/trend visualizations |
| Drag & Drop (Library) | `@dnd-kit/core`, `@dnd-kit/utilities` | `^6.3.1`, `^3.2.2` | Installed DnD primitives (note: `/employee/board` currently redirects to `/employee/tasks`) |

---

## 5. Document, Spreadsheet & Export Tooling

| Component | Package / Implementation | Purpose |
| --- | --- | --- |
| Excel (`.xlsx`) Import / Export | `exceljs` (`^4.4.0`) | Generates IssueFlow import templates, parses bulk `.xlsx` uploads, exports formatted IssueFlow `.xlsx` workbooks (`src/lib/issueflow.ts`) |
| CSV Exports | Custom UTF-8 CSV builders (`src/lib/report-export.ts`, `src/lib/issueflow.ts`) | Escaped report & IssueFlow CSV downloads with formula-injection protection |
| PDF Report Export | Custom pure-TS PDF 1.4 writer (`src/lib/report-export.ts`) | Generates multi-page Helvetica summary/detail PDFs for `/api/reports/export?format=pdf` without external PDF binaries |

---

## 6. Developer & Build Tooling

| Script / Tool | Command (`package.json`) | Purpose |
| --- | --- | --- |
| Development Server | `npm run dev` (`next dev -p 4000`) | Runs local Next.js dev server on port `4000` |
| Production Build | `npm run build` (`next build`) | Compiles Server/Client bundles and validates routes |
| Production Server | `npm run start` (`next start -p 4000`) | Serves production Next.js build on port `4000` |
| Linter | `npm run lint` (`eslint`, `eslint-config-next 16.5.1`) | Static lint analysis |
| Prisma Generate | `npm run prisma:generate` | Regenerates `@prisma/client` |
| Prisma Migrate | `npm run prisma:migrate` | Runs `prisma migrate dev` |
| Database Seed | `npm run prisma:seed` | Seeds initial `ADMIN` user (`prisma/seed.ts`) |
| Overdue Task Scan | `npm run cron:overdue` | Runs `tsx prisma/check-overdue.ts` |
| Automated Tests | *None configured* | Automated unit/E2E test runner is **NOT IMPLEMENTED** |

---

## 7. External & Infrastructure Services

| Service | Configuration | Purpose |
| --- | --- | --- |
| Keycloak Identity Provider | `quay.io/keycloak/keycloak:26.0` (`docker-compose.keycloak.yml`) + `scripts/keycloak_init.py` (Python 3 stdlib `urllib`) | Central OIDC login & realm role provisioning (`admin` / `employee`) |
| Google OAuth 2.0 | `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Optional enterprise Google sign-in |
| Local Disk File Storage | `STORAGE_DRIVER=local` + `STORAGE_LOCAL_DIR` | Private upload storage outside `public/` |
| S3 Object Storage | *Incomplete* | `getStorageStatus()` explicitly notes `@aws-sdk/client-s3` is **NOT IMPLEMENTED** |
