# Logo Portal — инфраструктура и контекст для Codex

**Снимок: 20 декабря 2026 г. • TEST environment • приватная эксплуатационная документация**

> Источник: история настройки и результаты команд пользователя. Это не live-аудит VPS или AWS. Имена, пути и свойства, которые ещё не подтверждены, отмечены отдельно. Не хранить секреты, session cookie, подписанные URL, пароли или реальные данные пациентов в документации. GitHub-репозиторий был объявлен публичным: эту копию с IP и идентификаторами хранить локально, в приватной Library или закрытом репозитории; для публичного Git подготовить обезличенную версию.

## 1. Контекст для следующего агента

- Проект медицинского портала: Angular (frontend/) + NestJS (src/) + Prisma 7 + PostgreSQL 17.
- Репозиторий, указанный пользователем: `dofamine/nest`, ветка деплоя `proj-1`. Имя пакета GHCR отличается от имени репозитория. Сверить `git remote -v` и текущие workflow, если появились изменения.
- Среда пока тестовая; реальные медицинские данные не размещать. Мониторинг и расширенное администрирование ранее отложены.
- Цель: недорогой VPS, фронт и бэк на одном хосте, файлы и почта через AWS. Не возвращаться автоматически к EC2/RDS или S3/CloudFront для FE.
- Документ фиксирует **как устроено сейчас**; изменения вносить сначала в код/конфигурацию, затем в эту документацию.

## 2. Архитектура

```mermaid
flowchart TD
  DEV["Mac / WebStorm"] -->|push proj-1| GHA["GitHub Actions"]
  GHA -->|publish images| GHCR["GHCR"]
  GHA -->|SSH restricted deploy user| S["Deploy scripts / VPS"]
  GHCR -->|pull| S
  B["Browser"] -->|HTTPS :443| C["Caddy"]
  C -->|static SPA| FE["Angular browser build"]
  C -->|/api and /health| API["NestJS app:3000"]
  API -->|SQL| DB["PostgreSQL db:5432"]
  M["Prisma migrate deploy"] --> DB
  API -->|SDK: upload / delete| S3["S3 documents"]
  API -->|presigned GET URL| B
  B -->|signed GET + CORS| S3
  API -->|SES API| SES["AWS SES"]
  BK["Daily backup job"] -->|pg_dump| DB
  BK -->|upload| BS3["S3 DB backups"]
```

- Public entry: `https://139.99.100.63`. Caddy handles HTTP/HTTPS on ports 80/443, serves Angular static browser build and proxies API routes to app.
- Same-origin frontend/API: browser uses relative `/api/...`; local Angular proxy points to port 3000 (see `frontend/proxy.conf.json`).
- PostgreSQL and NestJS are intended to remain internal to Compose network, not published publicly. Recheck with `docker ps` and `ss -tulpn` before production.
- Caddy v2.11.9 was seen. TLS for IP was successfully issued by Let's Encrypt after adjustments (ACME shortlived profile, HTTP-01, default_sni for IP); recheck actual Caddyfile and certificate renewal. No domain currently.
- Health endpoint `/health`: HTTP 200 with DB up confirmed; implementation returns sanitized 503 on database failure per tests seen. Docker healthcheck previously TCP-based; latest healthcheck definition needs verification.

## 3. VPS inventory

| Item | Value |
|---|---|
| Provider | OVHcloud VPS |
| Public IPv4 | 139.99.100.63 |
| Host prompt | ubuntu@vps-d73b0d4c |
| Admin SSH | `ssh ovh` (local alias), or `ubuntu@139.99.100.63` with configured admin key |
| CI SSH user | deploy (restricted sudo to deployment scripts) |
| Project dir | /opt/portal |
| Compose project | logo-portal |
| Timezone | UTC; NTP synchronized at last check |
| OS | Ubuntu 24.04 observed via AWS CLI output; verify with /etc/os-release |
| VPS physical region | Confirm in OVHcloud panel; don't infer from IP |

### Files and ownership

| Path | Purpose |
|---|---|
| /opt/portal/compose.yaml | Base services, PostgreSQL volume, app config, migrate |
| /opt/portal/compose.prod.yaml | Production-style override used by test VPS, images/restarts/Caddy |
| /opt/portal/.env.compose.prod | Server-only runtime configuration incl. secrets |
| /opt/portal/Caddyfile | Reverse proxy, SPA routing and TLS |
| /usr/local/bin/deploy-portal | Backend deployment, migrations, app update |
| /usr/local/bin/deploy-frontend | Frontend image deployment |
| /run/lock/portal-deploy.lock | Shared deployment lock (reported configuration; verify script) |
| /root/.aws/ | Backup AWS CLI profile portal-backup (verify with root profile commands, never print credentials) |
| Local Mac ~/.ssh/ovh_deploy_ed25519 | Deploy private key used in previous test; never share/commit |
| Backup job script / scheduler / logs | Exact paths not established in available transcript; discover via runbook |

Physical Docker volume paths are managed by Docker. Never edit PostgreSQL files directly.

### Containers / storage

| Service | Container / resource |
|---|---|
| app | logo-portal-app-1, NestJS internal :3000 |
| db | logo-portal-db-1, postgres:17-bookworm, internal :5432 |
| migrate | one-shot Prisma migrate deploy, success exit code 0 expected |
| caddy / frontend | logo-portal-caddy-1; Caddy serves browser build from /srv/frontend in the image (verify actual mount/path) |
| DB volume | postgres-data (Compose logical name; inspect actual name) |
| TLS volume | caddy-data (preserve across deploys) |
| Caddy config volume | caddy-config (verify current compose mounts) |

DB name `portal`, DB user `portal_user`. Postgres container IP observed as 172.18.0.2; **not stable**. Use Compose DNS internally, query live IP for SSH tunnel.

## 4. CI/CD

- GitHub Actions on push/merge into `proj-1` (path filters differ for frontend and backend). Workflow names observed: `.github/workflows/backend-deploy.yml`, `.github/workflows/frontend-build.yml`. Old uploaded frontend workflow points to S3/CloudFront; treat it as historical, not current live deployment.
- Backend image `ghcr.io/dofamine/logo-portal:production`, frontend image reported `ghcr.io/dofamine/logo-portal-frontend:production`; verify via docker inspect and current workflow.
- GitHub Actions builds/publishes, then SSH invokes the respective root-owned deploy script via restricted sudo. Host key verification enabled in workflow shown. Backend switch observed `BACKEND_DEPLOY_ENABLED`; exact frontend switch verify from latest workflow. Secrets observed: VPS_HOST, VPS_USER, VPS_SSH_KEY, VPS_KNOWN_HOSTS.
- Backend deploy: pull image, Prisma migrations, start/recreate app, health check. Frontend deployment replaces frontend/Caddy image, serves same origin. Verify exact order using installed scripts; do not make manual concurrent changes.
- A push that only triggers FE does not necessarily update backend. Server env is independent of Git. Changing .env.compose.prod requires recreation via deploy script; docker restart alone does not reread it.
- Seed excluded from routine deployment. One-time admin seed previously executed `sudo docker exec -it logo-portal-app-1 node dist/core/configs/prisma/seed.js`. Seed creates admin only if absent, initially empty password; use reset email. Verify script and target DB before running again.

## 5. Runtime configuration

On VPS, edit `/opt/portal/.env.compose.prod` privately with sudo. These non-secret values were used:

```dotenv
API_DOMAIN=https://139.99.100.63
FRONTEND_URL=https://139.99.100.63
AWS_REGION=eu-north-1
S3_PATIENT_FILES_BUCKET=studio-portal-documents-094032935995-eu-north-1-an
S3_PATIENT_FILES_PREFIX=patient-files
MAIL_TRANSPORT=ses
SES_REGION=eu-north-1
```

Names to preserve: DB_PASSWORD, POSTGRESS_DB_URL (existing spelling, not POSTGRES_DB_URL), AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_SESSION_TOKEN if applicable, MAIL_FROM. NODE_ENV=production set by override; cookies httpOnly, secure in production, sameSite=lax. Verify actual values without displaying secrets. FRONTEND_URL must agree with public origin for generated links. Never commit actual env files.

## 6. AWS resources (eu-north-1 / Stockholm)

| Resource | Purpose / state |
|---|---|
| Account ID 094032935995 | Operational account identifier, not credentials |
| IAM logo-portal-backend-prod | Application SDK credentials; SES + document S3 policies |
| IAM logo-portal-backup-prod | Separate backup credentials; root AWS profile portal-backup |
| logo-portal-db-backups-prod | PostgreSQL backup bucket; separate from documents |
| studio-portal-documents-094032935995-eu-north-1-an | New VPS test documents bucket; active after env update |
| studio-portal-documents-dev-094032935995-eu-north-1-an | Old development bucket; leave untouched |
| portal-front-end-535232 / old CloudFront | Historical FE hosting, cleanup deferred; verify before deletion |

### Document bucket

New bucket was created; versioning intentionally disabled following refactor, SSE-S3 selected, Block Public Access expected, Standard storage. Verify properties before production. Lifecycle abort incomplete multipart uploads after 1 day was configured. Application uploads from disk (AWS SDK Upload, 8 MiB parts, concurrency 2 in prior code); downloads use presigned GET URL (60 s). Refactored away version IDs; confirm current schema/code. IAM policy `logo-portal-backend-s3-policy` allows PutObject/GetObject/DeleteObject/AbortMultipartUpload only on new bucket objects. CORS for Angular signed downloads was advised:

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedOrigins": ["https://139.99.100.63"],
    "ExposeHeaders": ["Content-Disposition", "Content-Length", "Content-Type", "ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

Confirm actual CORS configuration and full download/update/delete test. CORS does not make bucket public. Without versioning, overwrite/delete is permanent without independent backup. Document backup not yet implemented. Use only synthetic test files. Never share active presigned URLs.

### SES

- Region eu-north-1; sender verified Gmail (MAIL_FROM on VPS).
- Password recovery login tested successfully. IAM policy initially limited recipients to own verified email and sender; SendRawEmail required in addition to SendEmail.
- Invitations to arbitrary addresses fail with 403 under current constraints. SES console reports Sandbox (200/day, 1/s on screenshot) and domain verification required to request access via UI.
- CLI production access request instructions provided; **submission/approval not confirmed**. Verify status first. Before broader sending, establish bounce/complaint handling and only send to authorized recipients; once approved, adjust recipient restriction while keeping allowed sender identity.
- Domain-based sender and custom portal domain deferred. No need for separate VPS.

### DB backups

Reported daily 03:00 UTC, separate root AWS profile portal-backup, SSE-KMS, lifecycle 30 days. Successful backup log 2026-12-18_03-00-01 and restore test reported; failure notification tested. Exact installed script/cron path, actual KMS key, current retention and restoration steps need verification. Do not equate DB dumps with document backups.

## 7. Known incidents / troubleshooting

| Symptom | Cause / action |
|---|---|
| SES CredentialsProviderError | credentials missing in app container; configure private env |
| SES 403 SendRawEmail | missing IAM action/recipient limitation; inspect exact identity and policy |
| S3 403 Put/Delete | app had old dev bucket in env while IAM allowed new bucket; corrected by deploy |
| Presigned URL browser download failure | verify HTTP status and S3 CORS origin; fresh URL, no cookies to S3 |
| Care GET 404 for existing patient without optional data | API semantic issue; recommended 200 null, 404 only missing patient; Codex refactor status unknown |
| deploy-frontend illegal option pipefail | wrong shell for bash script; corrected in previous session |
| HTTPS TLS internal error on bare IP | certificate issued and default SNI issue resolved; recheck certificate expiry/renewal |
| WebStorm no app tables | connected to postgres instead of portal; use DB portal/public |
| GitHub job skipped | check deploy-enable variable, branch, path filters, job.if |
| env changes not applied | Docker restart insufficient; use deployment script after editing server env |

## 8. Priorities

- [ ] Verify SES production review and bounce/complaint handling; invitation resend and recovery tests.
- [ ] Confirm S3 upload/download/replace/delete and CORS; ensure no stale refs to old bucket.
- [ ] Verify exact current config, deployment scripts, backup scheduler, certificate renewal.
- [ ] Smoke test login/logout, user roles, optional Care, patient files. Synthetic data only.
- [ ] Before production: independent document backup + restore with DB, least-privilege review, TLS renewal, rollback, patching/log rotation, alerting, load test, data residency and GDPR review; verify actual OVH region.
- [ ] Domain and SES custom sender; update FRONTEND_URL, API_DOMAIN, CORS and sender policy.
- [ ] Optional later: Terraform/Ansible, staging separation, retire previously used FE S3/CloudFront.

## 9. Supporting documentation

See SERVER-RUNBOOK.md, SERVER-MAP.png, ARCHITECTURE.png, ADMIN-CHEATSHEET.png.

Primary references for future verification:
- Docker Compose up/recreate: https://docs.docker.com/reference/cli/docker/compose/up/
- Docker Compose restart: https://docs.docker.com/reference/cli/docker/compose/restart/
- S3 CORS: https://docs.aws.amazon.com/AmazonS3/latest/userguide/ManageCorsUsing.html
- SES production access: https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html
