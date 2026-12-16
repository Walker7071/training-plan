> 🇬🇧 English · 🇵🇱 [Wersja polska](PRODUCTION.pl.md)

# Production and scaling – what is ready and what needs your accounts

This document is deliberately honest: it separates what is **implemented and tested in the repository** from what
needs **external accounts, keys or legal decisions** that cannot be “done in code”.

## 1. Status

| Area | Status | How it was verified |
|---|---|---|
| Password reset, e-mail verification, account lock, password change | ✅ code + tests | integration tests (one-time tokens, session revocation, lock after 5 attempts) |
| Rate limiting | ✅ code + tests, **per instance** | test with real 429 responses and `Retry-After` |
| E-mail delivery | ✅ code; locally via Mailpit | production needs an **SMTP account** (Postmark/SES/Resend…) |
| E-mail / API / export localization (EN + PL) | ✅ code + tests | integration tests (`Accept-Language`, stored user locale, localized exports) |
| GDPR: export, deletion, access log, consent | ✅ code + tests | integration tests |
| Privacy policy / terms | ⚠️ **template** | needs controller details filled in and a **legal review** |
| JSON logs, Prometheus metrics, Grafana dashboard | ✅ | metrics checked in an integration test and in a running stack |
| Sentry | ✅ code, disabled by default | needs a **Sentry account** (`SENTRY_DSN`); the frontend does not report errors to Sentry |
| Cache (Caffeine) | ✅ | eviction test |
| Export in a separate thread pool | ✅ | PDF/DOCX/TXT export test through the async path |
| Per-set saving + offline queue | ✅ | integration tests + unit tests of the queue |
| Exercise photos (disk / S3 / MinIO / R2) | ✅ disk tested; ⚠️ the S3 path is **not tested against a live bucket** | needs an S3/R2 account or the `storage` profile (MinIO) |
| PWA (install, offline) | ✅ build + manifest + service worker | offline use needs one online visit to fill the cache |
| Web Push | ✅ code | needs **VAPID keys** (`npx web-push generate-vapid-keys`); delivery to real devices not verified |
| Stripe (trainer PRO plan) | ✅ limit logic and webhook signature verification tested | Checkout/Portal need a **Stripe account** and test keys; the payment flow was not run live |
| Production Docker Compose, Caddy, backups | ✅ files; CI checks the syntax | **not deployed** to any server – needs your server and domain |
| CI/CD (release → GHCR, deploy over SSH) | ✅ files | needs the repo on GitHub and secrets (`DEPLOY_*`) |
| k6 load tests | ✅ scripts, run locally | results depend on hardware; this is not a production benchmark |

## 2. What you need to do to go live

1. **Server + domain** – any VPS (2 vCPU / 4 GB is enough to start) or a container platform. DNS A record → server.
2. **Secrets** – copy `deploy/.env.prod.example` to `deploy/.env.prod` and fill it in (`openssl rand -base64 48`).
   The `prod` profile **refuses to start** if `JWT_SECRET`/`ADMIN_PASSWORD` are defaults or `SEED_DEMO=true`.
3. **SMTP** – an account with a transactional-mail provider + SPF/DKIM/DMARC records for the sender domain (without them e-mails land in spam).
4. **Database** – the `db` + `backup` containers are enough to start, but **copy backups off the server**. Eventually use a managed database
   (RDS/Cloud SQL/Neon/Supabase…) with automatic backups and PITR – just change `DB_URL`.
5. **Deploy** – `docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env.prod up -d`. Caddy obtains the certificate by itself.
6. **Test a backup restore** ([deploy/backup/README.md](../deploy/backup/README.md)) before you need it.
7. **Legal documents** – fill in `VITE_OPERATOR_NAME`/`VITE_CONTACT_EMAIL` (frontend image build args) and have the text reviewed by a lawyer.
   Body weight and body-fat data may be *health data* (GDPR art. 9) – that requires a conscious decision.

## 3. Scaling – what works with many instances and what does not

The backend is stateless (JWT), so you can run several copies behind a load balancer. **Before you do**, mind the in-memory state:

| Element | Behavior with N instances | How to fix it when needed |
|---|---|---|
| Rate limiting | the limit is counted **per instance** (effective limit × N) | Redis (Bucket4j + Redis) or a limit at the gateway (Caddy/Cloudflare/API gateway) |
| Account lock after failed sign-ins | ✅ global (state in the database) | – |
| Caffeine cache | each instance has its own; after a catalog change other instances serve stale data for up to 5 min | Redis (`@Cacheable` unchanged) or a shorter TTL |
| Photos with `STORAGE_TYPE=local` | ❌ the file exists on one instance only | use `s3` |
| Access log (deduplication) | in-memory deduplication → with N instances up to one extra entry per instance | acceptable |
| PDF/DOCX export | a thread pool per instance; overload → 503 | under heavy traffic: a job queue (e.g. Redis/RabbitMQ) + worker |

Next bottlenecks, roughly in order: the database connection pool (`hikaricp_connections_pending` in Grafana) → queries
without an index (`pg_stat_statements`) → the database itself (read replicas, only when actually needed).
**Microservices and Kubernetes are not needed** at this stage – a monolith + a managed database will serve thousands of active users.

## 4. Observability in practice

- **Logs**: `SPRING_PROFILES_ACTIVE=prod,json` → one JSON line per event with a `requestId` field (the same as the `X-Request-Id`
  response header – a user can quote it in a bug report). Collect with Loki/ELK/CloudWatch.
- **Metrics**: `/actuator/prometheus` (not reachable from the internet: Caddy returns 404; on the internal network optionally protected by `METRICS_TOKEN`).
  The `monitoring` profile starts Prometheus and Grafana with a ready-made dashboard.
- **Alerts**: example rules in `deploy/monitoring/prometheus.yml` (need Alertmanager or Grafana alerting).
- **Sentry**: set `SENTRY_DSN`; PII is not sent (`send-default-pii: false`).

## 5. Security – conscious trade-offs

- JWT tokens are kept in `localStorage` (typical for SPAs; relies on having no XSS holes – there is no `dangerouslySetInnerHTML`, and a CSP is worth adding at the gateway).
  The alternative is `HttpOnly` cookies + CSRF protection.
- The access token lives 15 min, the refresh token 7 days, is rotated and stored as a hash.
- Demo accounts and default passwords are **development only**.
- A public S3 URL for photos means anyone who knows the URL can download them (exercise photos are not personal data).
