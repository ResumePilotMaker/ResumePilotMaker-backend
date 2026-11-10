# ResumePilot Backend — Technical Documentation

> Companion documents: [API reference](API.md) · [Bruno collection guide](../bruno/README.md) · [Quick start](../README.md)

This document explains **how the backend is built and why**. For request/response details of every endpoint, see [API.md](API.md).

---

## Contents

1. [Overview](#1-overview)
2. [Tech stack](#2-tech-stack)
3. [Architecture](#3-architecture)
4. [Directory structure](#4-directory-structure)
5. [Modules](#5-modules)
6. [Database](#6-database)
7. [Security model](#7-security-model)
8. [CV analyzer engine](#8-cv-analyzer-engine)
9. [Background work](#9-background-work)
10. [Configuration](#10-configuration)
11. [Setup and scripts](#11-setup-and-scripts)
12. [Seed and demo data](#12-seed-and-demo-data)
13. [Testing](#13-testing)
14. [Error handling](#14-error-handling)
15. [Known limitations and recommendations](#15-known-limitations-and-recommendations)

---

## 1. Overview

ResumePilot's backend is a REST API that powers two clients, the **React web app** (Vite) and the **Electron desktop app**. It provides:

| Area | What it does |
| --- | --- |
| **Authentication** | Register, login, logout, JWT sessions |
| **Account** | Profile, password change, forgot/reset password, email change with confirmation |
| **Resumes** | Per-user CRUD for structured resumes (personal info and six repeatable sections) |
| **Templates** | Public catalogue of resume designs |
| **Career assistant** | Job circulars, domain skill benchmarks, and a **deterministic (non-AI) CV analyzer** that extracts skills from a CV, detects the career domain, and computes skill gaps and job matches |
| **Administration** | Role-based admin and super-admin APIs for templates, job circulars, domains and skills, and users |

It is a single Express process backed by MySQL. There is no ORM and no external AI service. All analysis is dictionary and rule based, so results are reproducible and explainable.

---

## 2. Tech stack

| Concern | Choice |
| --- | --- |
| Runtime | Node.js 20.19+ / 22.12+ (ES modules, `"type": "module"`) |
| HTTP | Express 5 |
| Database | MySQL 8 via `mysql2/promise` (connection pool, prepared statements) |
| Auth | `jsonwebtoken` (HS256), `bcrypt` (10 rounds), `cookie-parser` |
| Validation | `express-validator` |
| File parsing | `multer` (in-memory upload), `pdf-parse`, `mammoth` (DOCX) |
| Mail | `nodemailer` (SMTP), with a console fallback in development |
| Config | `dotenv` |
| Dev | `nodemon` |
| API testing | Bruno collection (generated), Node smoke and verify scripts |

> `helmet` and `morgan` are listed in `package.json` but are **not wired into the app** (see [§15](#15-known-limitations-and-recommendations)).

---

## 3. Architecture

### 3.1 Layered modules

Every feature module follows the same layering. Each layer has one job:

```mermaid
flowchart LR
  Client -->|HTTP| R[routes<br/>path + middleware chain]
  R --> V[validation<br/>express-validator rules]
  V --> C[controller<br/>HTTP in/out only]
  C --> S[service<br/>business rules]
  S --> Repo[repository<br/>parameterised SQL]
  Repo --> DB[(MySQL)]
  S -. uses .-> M[model<br/>row ⇄ document mapping]
  Repo -. uses .-> M
```

| Layer | Knows about | Never does |
| --- | --- | --- |
| `*.routes.js` | URL paths and the middleware order | Business logic |
| `*.validation.js` | Request shape | Database access |
| `*.controller.js` | `req` / `res`, status codes, response shape | SQL, hashing |
| `*.service.js` | Business rules, invariants, `AppError` | `req` / `res` |
| `*.repository.js` | Tables, columns, SQL | HTTP, hashing, tokens |
| `*.model.js` | Row ⇄ API document mapping, constants | I/O |

Because the services never touch `req`/`res`, the same logic is reused by CLI scripts. For example, `scripts/createSuperAdmin.js` calls the user repository directly.

### 3.2 Request lifecycle

```mermaid
sequenceDiagram
  participant C as Client
  participant E as Express
  participant A as authMiddleware
  participant G as requireRole
  participant V as validate
  participant H as controller/service
  participant X as errorHandler
  C->>E: request
  E->>E: cors → cookieParser → json/urlencoded → static
  E->>A: (protected routes) verify JWT, load user, check pwv
  A->>G: (admin routes) check role
  G->>V: run express-validator rules
  V->>H: handler (wrapped in asyncHandler)
  H-->>C: JSON response
  H--)X: thrown AppError / unexpected error
  X-->>C: { success:false, message }
```

### 3.3 Application bootstrap (`server.js`)

1. `assertConnection()`: pings MySQL. On failure the process exits with a helpful hint (bad credentials, missing DB, server down).
2. `runMigrations()`: applies `db/schema.sql` (idempotent `CREATE TABLE IF NOT EXISTS`), adds missing columns to old `resumes`/`users` tables, and seeds default job circulars and domain skills **only if those tables are empty**.
3. `createApp()` (`app.js`) builds the Express app. It is kept separate from `listen()` so tests can mount it on a random port.
4. Starts the midnight scheduler that purges expired job circulars.
5. `SIGINT`/`SIGTERM` handlers stop the scheduler, close the HTTP server, and drain the MySQL pool.

### 3.4 Mounted routers (`app.js`)

| Mount | Router | Access |
| --- | --- | --- |
| `GET /`, `/health`, `/ready` | inline | public |
| `/templates/*.png` | `express.static("public")` | public |
| `/api/auth` | `modules/auth/auth.routes.js` | mixed |
| `/api/users` | `modules/account/account.routes.js` | signed-in user (one public route) |
| `/api/resumes` | `modules/resume/resume.routes.js` | signed-in user |
| `/api/templates` | `modules/template/template.routes.js` | public read, admin write |
| `/api/career` | `modules/career/career.routes.js` | public read and analysis, admin write |
| `/api/admin` | `modules/admin/admin.routes.js` | admin / super admin |
| everything else | `notFoundHandler` → `errorHandler` | — |

CORS allows a single origin (`CORS_ORIGIN`) with credentials and the methods `GET, POST, PUT, PATCH, DELETE, OPTIONS`.

---

## 4. Directory structure

```text
ResumePilotMaker-backend/
├── server.js                 # process entry: DB check → migrations → listen → scheduler
├── app.js                    # Express app factory (routers, CORS, error handlers)
├── config/env.js             # validated configuration from .env
├── db/
│   ├── schema.sql            # all tables (idempotent DDL)
│   ├── migrate.js            # applies schema + forward column upgrades + boot seeding
│   ├── pool.js               # mysql2 pool, query(), withTransaction(), assertConnection()
│   └── setup.js              # one-time DB + scoped app user creation (needs MySQL root)
├── middleware/
│   ├── auth.js               # JWT verification, loads req.user, stale-token check
│   ├── requireRole.js        # requireAdmin / requireSuperAdmin guards
│   ├── validate.js           # express-validator → 400
│   └── errorHandler.js       # 404 handler + single error→response translator
├── shared/
│   ├── AppError.js           # operational error with HTTP status
│   ├── asyncHandler.js       # forwards async rejections to Express
│   └── mailer.js             # nodemailer wrapper with dev console fallback
├── modules/
│   ├── auth/                 # register/login/logout/me, user + token repositories
│   ├── account/              # profile, password change/reset, email change
│   ├── resume/               # resume CRUD (7 tables, transactional writes)
│   ├── template/             # template catalogue
│   ├── career/               # jobs, domain skills, CV analyzer engine, uploads, scheduler
│   └── admin/                # super-admin user management + admin content management
├── data/templatesData.js     # the 10 built-in templates
├── seed/                     # seedTemplates / seedJobs / seedDemo + demoData (single source)
├── scripts/                  # createSuperAdmin, smoke tests, verifyApi, Bruno generator, previews
├── public/templates/         # template preview PNGs (served statically)
├── bruno/                    # generated Bruno API collection (do not hand-edit)
└── docs/                     # this documentation
```

---

## 5. Modules

### 5.1 `auth`: identity and sessions

- **Register** hashes the password with bcrypt (10 rounds). Emails are trimmed and lower-cased before storage and lookup, which makes uniqueness case-insensitive. A `UNIQUE` index backs this up against races.
- **Login** returns the same `Invalid credentials` message for an unknown email and for a wrong password, so callers can't use it to find registered emails.
- On success the API returns a JWT in the body **and** sets it as an `httpOnly` cookie named `token`.
- `user.repository.js` is the only module that touches the `users` table. `userToken.repository.js` owns `user_tokens`.

### 5.2 `account`: self-service

| Feature | Flow |
| --- | --- |
| Profile | Read or update `name`, `phone`, `location`, `bio`. `email` and `role` are rejected with 400 (no privilege escalation). |
| Password change | Requires the current password. The new one must differ. Stamps `password_changed_at`, returns a **new token**, revokes all older tokens and any pending reset links, and mails a notice. |
| Forgot / reset | `forgot` always answers 200 with the same message. If the account exists, a 32-byte random token is issued (stored as a **SHA-256 hash**, 30-minute TTL, single use, newest-only) and mailed. `reset` consumes it, sets the password and revokes all sessions. |
| Email change | Requires the password. The new address must be free. A token (60-minute TTL) is mailed to the **new** address. `confirm` is public (the token is the proof). It re-checks uniqueness, swaps the email, and notifies the **old** address. |

In development without SMTP, the raw token is also returned as `dev_token` so the flows can be tested. This never happens in production (see [§7.6](#76-mail-and-dev-tokens)).

### 5.3 `resume`: structured resumes

- A resume is stored relationally: one `resumes` row plus six child tables (`resume_experiences`, `resume_education`, `resume_projects`, `resume_certifications`, `resume_languages`, `resume_custom_sections`). Each child row has an explicit `position`, so drag-and-drop order is durable.
- The API exposes it as **one nested JSON document** (`personalInfo` plus six arrays). `resume.model.js` assembles and decomposes it in both directions.
- Writes run in a **transaction** across all seven tables.
- **Partial update semantics:** omitted top-level fields keep their stored value. A section key that is **present** replaces that whole section (delete-then-insert). An **absent** key leaves it untouched.
- Ownership: the owner id always comes from `req.user`. Client-supplied `user`, `_id`, `id`, `user_id` and timestamps are stripped. Another user's resume answers 404, not 403, so its existence isn't revealed.

### 5.4 `template`: catalogue

- `GET` endpoints are public and only return **active** templates. A template can be looked up by its slug (`id`, e.g. `china-tech-002`) or surrogate key (`_id`).
- `POST /api/templates/seed` (admin) **replaces the whole catalogue** in one transaction. Admin-created templates are removed by it.
- Individual create/update lives under `/api/admin/templates` (see `admin`).

### 5.5 `career`: jobs, domain skills, CV analysis

| File | Role |
| --- | --- |
| `career.data.js` | Default job circulars and `domain_skill` rows (35 domains, ~359 rows) |
| `skillsDictionary.json` | Master skill vocabulary per domain, ~390 aliases, and role/title keywords per domain |
| `career.engine.js` | Pure functions: extraction, implication expansion, domain ranking, gap analysis, job matching |
| `career.service.js` | Orchestrates analysis: loads jobs and skills, runs the engine, builds the response |
| `career.provider.js` | Job source: MySQL, or an external JSON feed when `JOB_FEED_URL` is set |
| `career.repository.js` | SQL for jobs, domain skills, admin updates, plus SQL versions of the two workflows |
| `career.upload.js` | `multer` config (memory storage, 1 file, 10 MB, PDF/DOCX only) and magic-byte checks |
| `career.scheduler.js` | Midnight purge of expired circulars |

The engine is described in [§8](#8-cv-analyzer-engine).

### 5.6 `admin`: privileged operations

Every route is behind `authMiddleware`, then a role guard:

- **Super admin only:** list, get, delete users; change a user's role (`user` ⇄ `admin`).
- **Admin or super admin:** templates (list all, create, update); job circulars (list including expired, get, create, update); domains (list, get, create with skills, add skills, rename) and domain skills (update).

Invariants live in `admin.service.js`, not only in the routes:

- A `super_admin` can never be deleted, and its role can never be changed, through the API.
- The `super_admin` role can never be granted through the API. Only `npm run create:super-admin` grants it.
- A job's `domain` must already exist in `domain_skill`. It is resolved case-insensitively to the stored spelling.
- Renaming a domain updates `domain_skill` and `job_circular` together in one transaction.
- Changing a skill's `proficiency_level` re-derives its weight (High 3 / Medium 2 / Low 1) unless an explicit `weight` is sent.

---

## 6. Database

### 6.1 Entity relationships

```mermaid
erDiagram
  users ||--o{ resumes : owns
  users ||--o{ user_tokens : has
  resumes ||--o{ resume_experiences : contains
  resumes ||--o{ resume_education : contains
  resumes ||--o{ resume_projects : contains
  resumes ||--o{ resume_certifications : contains
  resumes ||--o{ resume_languages : contains
  resumes ||--o{ resume_custom_sections : contains
  templates ||..o{ resumes : "styled by (slug, no FK)"
  domain_skill ||..o{ job_circular : "domain name (no FK)"
```

All foreign keys use `ON DELETE CASCADE`. Deleting a user removes their resumes, all section rows and their tokens.

### 6.2 Tables

| Table | Key columns | Notes |
| --- | --- | --- |
| `users` | `id` CHAR(36) PK, `email` UNIQUE, `password` (bcrypt), `role` ENUM(`user`,`admin`,`super_admin`), `phone`, `location`, `bio`, `password_changed_at`, timestamps | `idx_users_role` |
| `user_tokens` | `id`, `user_id` FK, `type` ENUM(`password_reset`,`email_change`), `token_hash` CHAR(64) UNIQUE, `new_email`, `expires_at`, `used_at` | Only the hash is stored |
| `resumes` | `id` PK, `user_id` FK, `template_id` (slug), `title`, `summary`, `skills` (comma separated), `pi_*` personal info, timestamps | `idx_resumes_user_updated` |
| `resume_*` (6) | `resume_id` FK, `position`, section fields | `UNIQUE(resume_id, position)` |
| `templates` | `id` PK, `slug` UNIQUE, `name`, `category` ENUM(Corporate, Executive, Tech, Creative), `tags` JSON, `styling` JSON, `preview_image`, `is_active`, `version`, `popularity` | |
| `job_circular` | `id` PK, `company_name`, `domain`, `job_title`, `description`, `required_skills` JSON, `location`, `work_mode` ENUM(Remote, Hybrid, On-site), `application_deadline` | indexes on domain+deadline, deadline |
| `domain_skill` | `id` PK, `domain_name`, `skill_name`, `proficiency_level` ENUM(High, Medium, Low), `weight`, `is_core` | `UNIQUE(domain_name, skill_name)` |

**Conventions:**
- All primary keys are application-generated UUIDs (`crypto.randomUUID()`) and exposed as `_id` or `id`.
- Timestamps are `DATETIME(3)` (millisecond precision).
- Charset is `utf8mb4_unicode_ci`.

### 6.3 Migrations

`db/migrate.js` runs on every boot and from every script. It:

1. Executes each statement in `schema.sql` (comments stripped first).
2. Adds missing columns to existing tables (`RESUMES_COLUMNS_TO_ADD`, `USERS_COLUMNS_TO_ADD`) and the `idx_users_role` index. Existing data is never dropped.
3. Seeds default job circulars and domain skills **only when the table is empty**, so admin edits and renames survive restarts.

### 6.4 Data access rules

- All SQL goes through `query()` (prepared statements) or `withTransaction()`. User input is always a bound `?` parameter.
- The only interpolated SQL fragments are internal constants (table/column names, validated integers for `LIMIT`/`OFFSET`).
- `LIKE` searches escape `%`, `_` and `\` so user input can't act as a wildcard.

---

## 7. Security model

### 7.1 Authentication

- **Token:** a JWT signed with `JWT_SECRET`. Payload `{ id, pwv, iat, exp }`. Lifetime `JWT_EXPIRES_IN` (default `1h`).
- **Transport:** `Authorization: Bearer <token>` (what the web and desktop apps send) or the `token` cookie (`httpOnly`, `sameSite=lax`, `secure` in production). **An explicit Bearer header wins over the cookie**, so a leftover cookie from another login can never override the account a client named.
- **Per-request user load:** the middleware reads the user from the DB on every request. A deleted user's token stops working immediately, and **role changes take effect on the next request**, with no re-login.
- **Session revocation (`pwv`):** each token carries the password version (the `password_changed_at` timestamp in ms, or `0`). After a password change or reset the version no longer matches, so every older token gets `401 Session expired after a password change`.
- Invalid, expired or malformed tokens get `401` and the cookie is cleared. Other failures, such as a DB outage, go to the error handler instead of being misreported as auth errors.

### 7.2 Authorization: roles

| Capability | `user` | `admin` | `super_admin` |
| --- | :---: | :---: | :---: |
| Own profile, password, email, resumes | ✅ | ✅ | ✅ |
| Public reads and CV analysis | ✅ | ✅ | ✅ |
| Templates: create / update / seed | — | ✅ | ✅ |
| Job circulars: create / update / list all / cleanup | — | ✅ | ✅ |
| Domains and domain skills: create / update / rename | — | ✅ | ✅ |
| Users: list / get / delete / change role | — | — | ✅ |
| Be deleted or have role changed via API | ✅ | ✅ | **never** |
| Grant `super_admin` | — | — | **never via API** (script only) |

Guards (`middleware/requireRole.js`):
- `requireAdmin` passes `admin` and `super_admin`.
- `requireSuperAdmin` passes only `super_admin`.
- `super_admin` passes every guard.
- Unauthenticated callers get **401**, wrong role gets **403**.

### 7.3 Super admin provisioning

`npm run create:super-admin` reads `SUPER_ADMIN_EMAIL` (required), `SUPER_ADMIN_PASSWORD` (min 8 chars, required only for a new account) and `SUPER_ADMIN_NAME`:

- **No account exists:** creates it with role `super_admin`.
- **Account exists:** promotes it and keeps its password. With `-- --reset-password`, it sets `SUPER_ADMIN_PASSWORD` instead.
- **Run again:** no changes.
- **Other super admins exist:** it warns but does not demote them.

### 7.4 Passwords and secrets

- bcrypt with 10 salt rounds. Hashes are never selected except for verification, and the public user projection has no hash field.
- Password policy: at least 6 characters for users (128 max), at least 8 for the super admin script.
- Reset and email-change tokens: 256-bit random, stored as SHA-256, single use, expiring, and only the newest one per user and type is valid.

### 7.5 Input handling

- `express-validator` rules on all account, admin and career inputs. Unknown fields are **rejected** on profile and admin bodies, which closes mass-assignment holes such as `role` or `id`.
- The resume payload is sanitised (ownership and identity fields stripped). Section rows are normalised to their declared fields.
- Uploads: memory storage, 1 file, 10 MB max, MIME type or extension allow-list, and **magic-byte checks** (`%PDF-`, `PK` zip header) before parsing.

### 7.6 Mail and dev tokens

`shared/mailer.js`:

| Setup | What happens to mail | Tokens in API responses |
| --- | --- | --- |
| `SMTP_HOST` set | Sent through nodemailer | Never |
| No SMTP, development | Printed to the console (`MAIL_LOG=silent` mutes it) | Returned as `dev_token` |
| No SMTP, production | A warning is logged and the mail is **not** sent | Never |

---

## 8. CV analyzer engine

`modules/career/career.engine.js` is a pure, deterministic pipeline. `career.service.js#analyseResume` runs it like this:

```mermaid
flowchart TD
  T[CV text<br/>PDF / DOCX / JSON resume] --> X[1. Skill extraction]
  X --> I[2. Implication expansion]
  X --> D[3. Domain ranking]
  D --> E{score ≥ 3.5?}
  E -- no --> N[detected_domain = null<br/>no gaps, ask user to pick]
  E -- yes --> G[4. Domain gap analysis]
  I --> G
  G --> J[5. Job matching + prioritised gaps]
  J --> R[response: skills, domain, confidence,<br/>ranking, gaps, matched jobs, next steps]
```

1. **Text assembly.** PDF via `pdf-parse`, DOCX via `mammoth`. JSON resumes are flattened with the **headline first** (`personalInfo.role`, title, summary), then skills, experience, projects, education, certifications and custom sections.
2. **Skill extraction:**
   - Every dictionary skill, alias, `domain_skill` row and job-required skill is matched as a whole token. The matching handles `C#`, `C++`, `.NET`, `Node.js` and `CI/CD`, and blocks false matches such as `Java` inside `JavaScript`.
   - **Context guards** stop English words from being read as skills. For example, `Express` needs Node/JS context, `React` must be capitalised and not "react to…", `Excel` not "excel in…", `Swift` needs iOS context, `Testing` needs software context, and `Go`/`R` need explicit forms.
3. **Implication expansion.** A more specific skill implies broader ones (PostgreSQL ⇒ SQL, Django ⇒ Python, Next.js ⇒ React ⇒ JavaScript, PyTorch ⇒ Deep Learning ⇒ Machine Learning, …). Implied skills count as **covered** for matching and gaps, and are reported separately as `inferred_skills`.
4. **Domain ranking:**
   - **Skill score:** proficiency weight × core boost (1.35) × specificity. Specificity is 1.8 for a skill found in only one domain, otherwise 1 ÷ the number of domains that share it.
   - **Keyword score:** 4 points for each role or title keyword present, +8 if it appears in the CV **headline** (first lines), and +1 for each repeat (up to 3).
   - **Job bonus:** the best single circular match ratio in the domain × 4.
   - **Confidence:** High / Medium / Low, from the top score and its margin over the runner-up.
   - **Threshold:** below **3.5** the domain is `null`. The engine never falls back to a default domain.
5. **Gap analysis:**
   - **Benchmark:** compares the expanded skill set against the domain's `domain_skill` rows. Output: matched and missing skills per proficiency level, and a weighted readiness percentage.
   - **Prioritised gaps:** benchmark importance plus how many of the **domain's own** active circulars demand the skill, top 10. Circulars from other domains are never mixed in.
6. **Job matching** (set theory): `match = |required ∩ candidate| / |required| × 100`. Missing skills = `required − candidate`. Jobs are sorted by score.

The two workflows also exist as SQL (`detectDomainViaSql`, `analyzeDomainSkillGapViaSql` in the repository), which `verifyApi.js` exercises.

---

## 9. Background work

| Job | When | What |
| --- | --- | --- |
| Expired circular purge | Daily at local midnight (`career.scheduler.js`) | `DELETE FROM job_circular WHERE application_deadline < CURRENT_DATE` |
| Purge on read | **Every** public job listing (`findActiveJobs`) and `DELETE /api/career/jobs/expired` | Same delete |
| Owned job feed | Each job load, when `JOB_FEED_URL` is set | Fetches external JSON (timeout `JOB_FEED_TIMEOUT_MS`). If the feed fails, the API answers **503**. It does not fall back to the DB. |

> Expired circulars are **hard-deleted**, not archived. The admin `include_expired` listing only shows them until the next purge.

---

## 10. Configuration

Configured through `.env` (template: `.env.example`). `config/env.js` validates it at boot and fails fast if something required is missing.

| Variable | Required | Default | Purpose |
| --- | :---: | --- | --- |
| `PORT` | | `3000` | HTTP port |
| `NODE_ENV` | | `development` | `production` enables secure cookies, hides debug info and dev tokens |
| `CORS_ORIGIN` | | `http://localhost:5173` | Allowed browser origin |
| `JWT_SECRET` | ✅ | — | Signing key (32+ random characters) |
| `JWT_EXPIRES_IN` | | `1h` | Token lifetime |
| `JWT_COOKIE_MAX_AGE` | | `3600000` | Cookie lifetime (ms) |
| `DB_HOST` / `DB_PORT` | | `127.0.0.1` / `3306` | MySQL |
| `DB_USER` | ✅ | — | Scoped app user |
| `DB_PASSWORD` | | `""` | |
| `DB_NAME` | | `resume_builder` | |
| `DB_POOL_SIZE` | | `10` | Pool connections |
| `JOB_FEED_URL` | | `""` | Optional external job feed (replaces DB jobs for reads) |
| `JOB_FEED_TIMEOUT_MS` | | `5000` | |
| `APP_URL` | | `http://localhost:5173` | Base for links in mails (`/reset-password`, `/confirm-email`) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASSWORD` | | empty / `587` / `false` | Outgoing mail |
| `MAIL_FROM` | | `ResumePilot <no-reply@resumepilot.local>` | Sender |
| `PASSWORD_RESET_TTL_MINUTES` | | `30` | |
| `EMAIL_CHANGE_TTL_MINUTES` | | `60` | |
| `SUPER_ADMIN_EMAIL` | for the script | — | Super admin account |
| `SUPER_ADMIN_PASSWORD` | for a new account | — | Min 8 characters |
| `SUPER_ADMIN_NAME` | | `Super Admin` | |
| `MAIL_LOG` | | — | `silent` mutes dev mail console output |
| `MYSQL_ROOT_USER` / `MYSQL_ROOT_PASSWORD` | | `root` / prompt | Used only by `npm run db:setup` |

---

## 11. Setup and scripts

```bash
npm ci
cp .env.example .env          # set JWT_SECRET, DB_PASSWORD, SUPER_ADMIN_*
npm run db:setup              # create DB + scoped app user (asks for MySQL root password)
npm run seed:demo             # templates, jobs, domain skills, demo user/admin/resume
npm run create:super-admin    # super admin from .env
npm run dev                   # http://localhost:3000
```

| Script | Purpose |
| --- | --- |
| `npm run dev` / `npm start` | Run the API (with or without nodemon) |
| `npm run db:setup` | Create the database and a least-privilege app user (`SELECT, INSERT, UPDATE, DELETE, CREATE, INDEX, ALTER, REFERENCES`) |
| `npm run seed` | Replace the template catalogue with `data/templatesData.js` |
| `npm run seed:jobs` | Insert default job circulars (if the table is empty) and missing default domain skills |
| `npm run seed:demo` | All of the above plus the demo user, demo admin and demo resume (idempotent; resets their passwords and roles) |
| `npm run create:super-admin` | Create or promote the super admin (`-- --reset-password` to set the password) |
| `npm run bruno:generate` | Regenerate `bruno/` from `seed/demoData.js` (and `SUPER_ADMIN_EMAIL`) |
| `npm run verify` | End-to-end regression over HTTP (creates and cleans its own data) |
| `npm run smoke:api` | Strict smoke test of the account, admin and super-admin APIs |
| `npm run smoke:cv` | Strict smoke test of the CV analyzer (`-- --no-db` for engine-only) |
| `npm run previews` | Regenerate template preview images |

---

## 12. Seed and demo data

`seed/demoData.js` is the single source for both `seed:demo` and the Bruno collection:

| Account | Email | Password | Role |
| --- | --- | --- | --- |
| Demo user | `demo@resumepilot.dev` | `Demo@12345` | `user` |
| Demo admin | `demo-admin@resumepilot.dev` | `Admin@12345` | `admin` |
| Super admin | from `SUPER_ADMIN_EMAIL` | from `SUPER_ADMIN_PASSWORD` | `super_admin` (never seeded) |

The demo resume has the fixed id `de300000-0000-4000-8000-000000000001`. `seed:demo` refuses to reset an account that is the super admin.

> ⚠️ `seed`, `seed:demo` and `POST /api/templates/seed` **replace the entire template catalogue**. Templates created through the admin API are deleted.

---

## 13. Testing

All suites run against a real MySQL database and clean up after themselves. Run them on a **development** database.

| Suite | Command | Covers |
| --- | --- | --- |
| API verify | `npm run verify` | Auth, resumes (ownership isolation, payload tampering, cascade), templates, career, SQL workflows (50 checks) |
| Account/admin smoke | `npm run smoke:api` | Super admin script, profile, password change/reset, email change, RBAC lockout of every admin route, user management, templates, domains, jobs, seeding persistence (76 checks) |
| CV analyzer smoke | `npm run smoke:cv` | 25 realistic CVs across 25 domains: domain, required skills, banned false positives, gap invariants, PDF and DOCX parsing (119 checks) |
| Bruno | see [bruno/README.md](../bruno/README.md) | 91 requests with assertions, folders 00–07 |

`smoke:api` needs development mode **without** `SMTP_HOST` (it reads `dev_token`).

---

## 14. Error handling

- Services throw `AppError(status, message, details?)`. Its helpers are `badRequest` 400, `unauthorized` 401, `forbidden` 403, `notFound` 404, `conflict` 409 and `serviceUnavailable` 503.
- `asyncHandler` forwards async rejections. `errorHandler` is the **only** place an error becomes a response:

| Source | Response |
| --- | --- |
| `AppError` | its status, `{ success:false, message, errors? }` |
| Validation failure | 400 with the express-validator `errors` array (first message promoted to `message`) |
| MySQL `ER_DUP_ENTRY` | 409 `Already exists` |
| Upload too large | 413 |
| DB unreachable (`ECONNREFUSED`, lost connection, too many connections) | 503 |
| Anything else | 500 `Server error` (logged in full; `debug` field only outside production) |

The auth middleware writes its own `401` bodies (`{ message }`, without `success`).

---

## 15. Known limitations and recommendations

| # | Observation | Impact | Recommendation |
| --- | --- | --- | --- |
| 1 | `helmet` and `morgan` are installed but not used | No security headers; no access log | `app.use(helmet())` and `app.use(morgan("combined"))` in `app.js` |
| 2 | No rate limiting on `/login`, `/password/forgot`, `/register`, `/analyse-file` | Brute force, mail flooding, CPU-heavy uploads | Add `express-rate-limit` per IP and route |
| 3 | `/api/career/analyse` and `/analyse-file` are public | Anyone can upload 10 MB files for parsing | Require auth or rate-limit |
| 4 | Expired job circulars are hard-deleted on every public listing | History is lost; admin "expired" view is short-lived | Archive (soft delete) or only purge in the scheduler |
| 5 | Template seeding replaces the whole catalogue | Admin-created templates are lost on re-seed | Upsert by slug instead of delete-all |
| 6 | Auth `401` bodies lack `success:false`; login returns `201`; duplicate register returns `400` (not `409`) | Inconsistent client handling | Kept for frontend compatibility. Align in a versioned API. |
| 7 | When `JOB_FEED_URL` is set, admin-created DB jobs are not shown publicly, and feed jobs without a `domain` default to "Software Engineering" | Confusing mix of sources | Merge feed and DB, or require a domain in the feed |
| 8 | Domains created via the admin API have no role/title keywords in `skillsDictionary.json` | Auto-detection for them relies on skills only | Move domain keywords into a DB table editable by admins |
| 9 | JWTs can't be revoked individually (only via password change, user deletion or `JWT_SECRET` rotation) | Logout only clears the cookie | Add a token deny-list or refresh tokens if needed |
| 10 | No HTTPS termination in-app | — | Run behind a TLS reverse proxy in production; set `NODE_ENV=production` |
