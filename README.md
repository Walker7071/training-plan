# 🏋️ Training Plan

🇬🇧 English · 🇵🇱 [Wersja polska](README.pl.md)

A full-stack app for **building workout plans** around an interactive human body model, with a training log, a trainer mode and an admin panel. The UI is **English by default, with Polish one click away** (EN | PL switch in the header).

[![CI](https://github.com/Walker7071/training-plan/actions/workflows/ci.yml/badge.svg)](https://github.com/Walker7071/training-plan/actions/workflows/ci.yml)
![Java 21](https://img.shields.io/badge/Java-21-orange) ![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.3-6DB33F) ![React](https://img.shields.io/badge/React-18-61DAFB) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791) ![License](https://img.shields.io/badge/license-MIT-blue)

**Java 21 · Spring Boot 3 · PostgreSQL · React 18 · TypeScript · Docker**

> A portfolio project built the way a real product is built: security model, GDPR, observability, tests, CI/CD and a deployment guide. An honest list of what is verified and what needs external accounts (SMTP, Stripe, S3…) lives in [docs/PRODUCTION.md](docs/PRODUCTION.md).

## ⚡ Quick start

```bash
git clone https://github.com/Walker7071/training-plan.git
cd training-plan
docker compose up --build
```

App: **http://localhost:3000** · sign in with a demo account (see [Running](#-running)) or create your own. E-mails (password reset, verification, invitations) land in the local Mailpit inbox: http://localhost:8025.

## 🧱 Tech stack

| Layer | Technologies |
|---|---|
| Backend | Java 21, Spring Boot 3.3, Spring Security (JWT), Spring Data JPA, Flyway, Caffeine, Micrometer, OpenPDF, Apache POI |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS v4, TanStack Query, React Hook Form + Zod, Recharts, dnd-kit, PWA (Workbox) |
| Data | PostgreSQL 16 (Flyway migrations), optional S3 / MinIO / Cloudflare R2 for files |
| Quality | JUnit 5 + integration tests on a real PostgreSQL, Vitest, k6, GitHub Actions |
| Ops | Docker Compose, Caddy (HTTPS), Prometheus + Grafana, JSON logs, Sentry (optional) |

![Sign in](docs/screenshots/login.jpg)

![Plan editor](docs/screenshots/plan-editor.jpg)

## ✨ Features

### A human model with highlighted muscles
- A custom **SVG** figure (front and back, 22 muscle groups) – [`docs/human-body.svg`](docs/human-body.svg), [version with sample highlighting](docs/human-body-demo.svg).
- Hovering / selecting an exercise highlights its **primary** and **secondary** muscles (different colors).
- Clicking a muscle on the figure **filters the exercise library**.
- **Volume heat map** – the same figure shows muscle load for a day, for the whole plan and for the last 30 days of training.
- When adding an exercise to the library, muscles are assigned by clicking the figure (none → primary → secondary → none).

![Exercise library with muscle highlighting](docs/screenshots/exercises-bodymap.jpg)

### Exercise tutorials
- Every exercise (library, plan editor, log) has a **“How to perform?”** button.
- An admin (or the author of a suggestion) can attach a **video link** – YouTube videos play in an in-app dialog (`youtube-nocookie`), other URLs open in a new tab.
- Without a link the button opens a **tutorial search** for the exercise name. The app never invents “guessed” videos.
- The URL is validated on the server (`http(s)://` only) and the player accepts YouTube domains only.

### Training plans
- Any number of days, each edited separately (sets, rep range, rest, load, RPE, **supersets**, notes).
- **Drag & drop** reordering of days and exercises (`dnd-kit`), duplicating days and plans, ready-made **templates** (PPL, Full Body, Upper/Lower).
- **Plan analysis** flags imbalances (push vs pull, legs vs upper body, missed muscle groups, excessive volume).
- **Share by link** (read-only public view + cloning into your own plans).
- **Export to PDF, DOCX and TXT** (including Polish characters; exports follow the UI language).

### Log and progress
- Start a workout from a plan day (sets pre-filled with the **last used weight**), per-set saving, RPE, rest timer, autosave.
- Charts: weekly volume, per-exercise progression (estimated **1RM, Epley**), records, workout streak.
- Body measurements (weight, body fat, circumferences) with charts.

![Dashboard](docs/screenshots/dashboard.jpg)

### Roles: user / trainer / administrator
| Role | Capabilities |
|---|---|
| **USER** | own plans, log, measurements; can *suggest* a new exercise |
| **TRAINER** | invites clients (after acceptance), builds plans for them, sees their log, stats and measurements |
| **ADMIN** | CRUD on the exercise library, **moderation of suggestions** (approve / reject with a reason), user management |

A suggested exercise has status `PENDING` and is visible only to its author until an admin approves it.

**Trainer–client flow:** the trainer invites a user by e-mail (e-mail + push notification), the client accepts, and the trainer gets access to their plans, log, stats and measurements. Every such access is written to an **access log** that the client can see in their account settings.

Sample plan exports: [PDF](docs/sample-plan.pdf) · [DOCX](docs/sample-plan.docx) · [TXT](docs/sample-plan.txt).

### 🌍 Internationalization
- English is the default everywhere; Polish is switched on with the **EN | PL** button (stored in the browser; for signed-in users also on the account, so e-mails and push notifications arrive in their language).
- Frontend: a tiny dependency-free i18n layer – the English text *is* the key (`t('Save')`), Polish lives in `frontend/src/i18n/pl.ts`, missing keys fall back to English, plurals follow Polish rules (one / few / many).
- Backend: the same idea (`I18n.t("…")`, `backend/src/main/resources/i18n/pl.json`), driven by `Accept-Language` for responses and by the stored user locale for e-mails and push. API errors, validation messages, e-mails, plan analysis and PDF/DOCX/TXT exports are all localized.
- Exercises keep English as the canonical text with optional Polish translations (`name_pl`, `description_pl`, `instructions_pl`); search matches both.

### Ready for real-world scale

The app has what a typical portfolio project lacks before a real deployment. Details and an honest list of limitations: [docs/PRODUCTION.md](docs/PRODUCTION.md).

| Area | What is implemented |
|---|---|
| **Trust / security** | password reset and e-mail verification (one-time tokens, only a SHA-256 hash stored), account lock after 5 failed sign-ins, **rate limiting** (token bucket per IP / user), constant-time sign-in (no account enumeration), session revocation after a password change, security headers (HSTS, nosniff, X-Frame-Options), `ProductionGuard` – the `prod` profile **refuses to start** with default secrets |
| **GDPR** | consent to terms and privacy policy (with date and version), **export of all data (JSON)**, **account deletion** (cascading), **access log**: users see when a trainer viewed their data |
| **Observability** | JSON logs with a request id (`X-Request-Id`), Prometheus metrics (HTTP, JVM, connection pool, cache, business metrics), a ready-made Grafana dashboard, optional Sentry (backend), `/actuator/health/{liveness,readiness}` probes |
| **Performance** | Caffeine cache (muscles, exercise catalog – evicted on write), **PDF/DOCX export in a separate bounded thread pool** (overload = 503, not a whole-app outage), per-set saving instead of whole-session saves, indexes for real queries, k6 tests |
| **Files** | exercise photos behind a `StorageService` abstraction – local disk (dev) or **S3 / MinIO / Cloudflare R2**; file-signature validation, not just `Content-Type` |
| **Product** | **PWA** (install, offline shell, read plans offline, **offline queue** for sets with sync when back online), **Web Push** (VAPID), **Stripe** (PRO plan for trainers, signature-verified webhook) |
| **Deployment** | `deploy/docker-compose.prod.yml` (Caddy + automatic HTTPS, no exposed DB port, rotating backups), images in GHCR, release/deploy workflows, reverse-proxy ready |

## 🏗️ Architecture

```
┌────────────┐   /api (JSON, JWT)   ┌───────────────────┐        ┌────────────┐
│ React SPA  │ ───────────────────▶ │ Spring Boot (REST) │ ─JPA─▶ │ PostgreSQL │
│ (nginx)    │ ◀─────────────────── │  Security · Flyway │        │            │
└────────────┘                      └───────────────────┘        └────────────┘
```

**Backend** (`backend/`) – packages `config · security · domain · repo · dto · service · web · i18n`
- Spring Security + **JWT** (15-min access token) and **rotating refresh tokens** stored as SHA-256 hashes.
- Authorization on two levels: role-based paths (`SecurityConfig`) and ownership rules in services (`AccessService` – myself or my active trainer). Accessing someone else's resource returns `404`, not `403` (no existence leak).
- **Flyway** (schema + seed data: 22 muscles, 61 exercises), `ddl-auto=validate`.
- Exercise search with **JPA Specifications** (filters + an `EXISTS` subquery on muscles, no duplicates when paginating).
- **Strategy pattern** for exports: `PlanExporter` → `PdfPlanExporter` (OpenPDF), `DocxPlanExporter` (Apache POI), `TxtPlanExporter`. A new format = a new bean.
- Global error handling (`@RestControllerAdvice`), Bean Validation, OpenAPI/Swagger.

**Frontend** (`frontend/`) – React + TypeScript + Vite
- TanStack Query (cache/mutations), React Hook Form + Zod, Tailwind CSS v4, Recharts, dnd-kit, dark mode.
- A custom design system, “Obsidian & Champagne”: dark by default (light available), graphite + champagne gold, Fraunces headings / Inter text (self-hosted fonts), Lucide icons, fully responsive.
- Automatic token refresh (single-flight Axios interceptor), lazy-loaded routes.
- The `BodyMap` component – one definition of the right half of the body geometry, the left half is mirrored; muscle codes are a shared vocabulary with the database.

### Data model

```mermaid
erDiagram
    USERS ||--o{ TRAINING_PLANS : owns
    USERS ||--o{ TRAINER_CLIENTS : "trainer / client"
    USERS ||--o{ WORKOUT_SESSIONS : logs
    USERS ||--o{ BODY_MEASUREMENTS : has
    USERS ||--o{ EXERCISES : suggests
    TRAINING_PLANS ||--o{ TRAINING_DAYS : has
    TRAINING_DAYS ||--o{ DAY_EXERCISES : has
    EXERCISES ||--o{ DAY_EXERCISES : used_in
    EXERCISES ||--o{ EXERCISE_MUSCLES : targets
    MUSCLES ||--o{ EXERCISE_MUSCLES : worked_by
    WORKOUT_SESSIONS ||--o{ WORKOUT_SETS : contains
    EXERCISES ||--o{ WORKOUT_SETS : performed
    TRAINING_PLANS ||--o{ WORKOUT_SESSIONS : "from plan"
```

## 🚀 Running

### Docker (easiest)
```bash
docker compose up --build
```
- App: http://localhost:3000
- Swagger UI: http://localhost:8080/swagger-ui.html
- **Mailpit** (inbox for all e-mails: password reset, verification, invitations): http://localhost:8025
- Optional: `docker compose --profile storage up` (MinIO/S3, console :9001) · `docker compose --profile monitoring up` (Prometheus :9090, Grafana :3001, login `admin`/`admin`)

Demo accounts (created when `SEED_DEMO=true`):

| Role | E-mail | Password |
|---|---|---|
| User | `user@trainingplan.local` | `User1234!` |
| Trainer | `trainer@trainingplan.local` | `Trainer123!` |
| Admin | `admin@trainingplan.local` | `Admin123!` |

> ⚠️ This is a **development** setup (public demo passwords). For production see [`deploy/docker-compose.prod.yml`](deploy/docker-compose.prod.yml) and [docs/PRODUCTION.md](docs/PRODUCTION.md) – the `prod` profile will not start with default secrets.

### Development mode
```bash
# 1. database
docker compose up -d db          # (add `ports: ["5432:5432"]` to db in the compose file if you connect from the host)

# 2. backend (JDK 21, Maven)
cd backend && mvn spring-boot:run

# 3. frontend (Node 20+)
cd frontend && npm install && npm run dev      # http://localhost:5173, /api proxied to :8080
```

## 🧪 Tests
```bash
cd backend  && mvn verify        # unit + integration tests (Testcontainers / PostgreSQL)
cd frontend && npm test          # Vitest + Testing Library
```
The integration tests start a real PostgreSQL and run full scenarios over HTTP: registration and token rotation, exercise moderation, plan lifecycle, PDF/DOCX/TXT export, log + statistics, the trainer–client flow with data isolation between users, and English/Polish localization.
If Testcontainers cannot see Docker, set `TEST_DB_URL` (e.g. `jdbc:postgresql://localhost:5432/trainingplan`) to use an external database.

Additional scenarios (39 backend tests, 28 frontend): password reset and e-mail verification (token one-time use), account lock, rate limiting, account export and deletion, trainer access log, photo-upload validation (file signature), cache eviction, per-set saving, Stripe webhook signature verification, the offline queue, i18n (plural rules, placeholder consistency, localized e-mails/exports/validation).

Load tests: [load-tests/](load-tests/README.md) (k6).

CI: [`.github/workflows/ci.yml`](.github/workflows/ci.yml) – backend and frontend build + tests, image builds, production compose validation and a k6 smoke test. Release: [`release.yml`](.github/workflows/release.yml) (images to GHCR on a `v*` tag), [`deploy.yml`](.github/workflows/deploy.yml) (SSH deployment template).

## 🔌 API overview

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/{register,login,refresh,logout,verify-email,resend-verification,forgot-password,reset-password,change-password}`, `GET /api/auth/me` |
| Account (GDPR) | `GET /api/account/export`, `POST /api/account/delete`, `GET /api/account/access-log`, `PUT /api/account/locale` |
| Billing / push | `GET /api/billing`, `POST /api/billing/{checkout,portal,webhook}`, `POST /api/push/{subscribe,unsubscribe}`, `GET /api/config` |
| Exercises | `GET /api/muscles`, `GET/POST /api/exercises`, `PUT/DELETE /api/exercises/{id}` (`videoUrl` – tutorial), `PUT/DELETE /api/exercises/{id}/image` (photo) |
| Plans | `/api/plans`, `/api/plans/{id}/days`, `…/days-order`, `…/duplicate`, `…/muscle-volume`, `…/export?format=pdf\|docx\|txt`, `…/share`, `/api/templates` |
| Public | `GET /api/public/plans/{token}`, `…/export` |
| Log | `/api/workouts` (+ `PUT …/{id}/sets` single-set save, `POST …/{id}/finish`), `/api/stats/{overview,records,exercises/{id}}`, `/api/measurements` |
| Trainer | `/api/trainer/clients[/{id}/plans\|workouts]`, `/api/relations/*` |
| Admin | `/api/admin/{stats,users,exercises/pending}`, `POST …/exercises/{id}/approve\|reject` |

Send `Accept-Language: pl` to get Polish messages; anything else returns English. Full documentation: Swagger UI.

## 🧭 Ideas for the future
- Body silhouette thumbnail and exercise photos in the exported PDF.
- Periodization (mesocycles, deload week) with automatic load progression.
- More languages (the i18n layer only needs a new dictionary file per side).
- Rate limiting shared between instances (Redis) and a job queue for exports under very heavy traffic (see [docs/PRODUCTION.md](docs/PRODUCTION.md)).
- Starting a workout offline (today offline set saving works inside an already opened workout).

## License
[MIT](LICENSE)
