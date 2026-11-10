# ResumePilot API Reference

> Companion documents: [Backend documentation](BACKEND.md) · [Bruno collection](../bruno/README.md)

Base URL (local): `http://localhost:3000`. Every API path starts with `/api` except the system routes.

All example responses below were captured from the running API. Long arrays are shortened with `…`.

---

## Contents

- [Conventions](#conventions)
- [Endpoint summary](#endpoint-summary)
- [System](#system)
- [Auth](#auth)
- [Account (current user)](#account-current-user)
- [Resumes](#resumes)
- [Templates](#templates)
- [Career](#career)
- [Admin: templates](#admin-templates)
- [Admin: domains and skills](#admin-domains-and-skills)
- [Admin: job circulars](#admin-job-circulars)
- [Super admin: users](#super-admin-users)
- [Data objects](#data-objects)

---

## Conventions

### Authentication

Protected routes accept the JWT from login or register in either of two ways:

```http
Authorization: Bearer <token>
```

or the `token` cookie (set automatically by login/register; `httpOnly`). If both are present, **the `Authorization` header wins**.

Tokens expire after `JWT_EXPIRES_IN` (default 1 hour) and become invalid immediately after a password change or reset.

**Access levels used in this document:**

| Badge | Meaning |
| --- | --- |
| 🌐 Public | No token needed |
| 🔒 User | Any signed-in account |
| 🛡️ Admin | Role `admin` or `super_admin` |
| 👑 Super admin | Role `super_admin` only |

### Request format

- JSON bodies need `Content-Type: application/json`.
- File upload (`/api/career/analyse-file`) uses `multipart/form-data`.
- Emails are case-insensitive. They are trimmed and lower-cased by the server.
- Admin and profile bodies **reject unknown fields** with 400.

### Response envelope

Successful responses:

```json
{ "success": true, "...": "resource fields", "message": "Human readable status" }
```

Errors:

```json
{ "success": false, "message": "What went wrong", "errors": [ /* only for validation errors */ ] }
```

Validation errors (400) include the express-validator list. `message` is the first item's `msg`:

```json
{
  "success": false,
  "message": "Name is required",
  "errors": [
    { "type": "field", "value": "", "msg": "Name is required", "path": "name", "location": "body" }
  ]
}
```

> Exception: 401s from the auth middleware return only `{ "message": "..." }`.

### Status codes

| Code | Meaning |
| --- | --- |
| 200 | OK |
| 201 | Created (also returned by **login**, for frontend compatibility) |
| 202 | Accepted: email change requested, waiting for confirmation |
| 400 | Validation error or business-rule violation |
| 401 | Missing, invalid or expired token; token revoked by a password change; deleted user |
| 403 | Signed in but the role is not allowed, or a protected-account rule applies |
| 404 | Resource not found (also returned for another user's resume) |
| 409 | Conflict: duplicate email, template id, domain or skill |
| 413 | Uploaded file larger than 10 MB |
| 500 | Unexpected server error |
| 503 | Database or job feed unavailable |

### Development tokens

Password reset and email change normally send a token by email. In **development without `SMTP_HOST`**, the response also contains `dev_token` so you can test without a mail server. It is never returned in production or when SMTP is configured.

---

## Endpoint summary

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/` | 🌐 | Hello text |
| GET | `/health` | 🌐 | Liveness |
| GET | `/ready` | 🌐 | Readiness |
| GET | `/templates/{slug}.png` | 🌐 | Template preview image |
| POST | `/api/auth/register` | 🌐 | Create account |
| POST | `/api/auth/login` | 🌐 | Log in |
| POST | `/api/auth/logout` | 🔒 | Clear auth cookie |
| GET | `/api/auth/me` | 🔒 | Current user |
| POST | `/api/auth/password/forgot` | 🌐 | Start password reset |
| POST | `/api/auth/password/reset` | 🌐 | Finish password reset |
| GET | `/api/users/me` | 🔒 | Get profile |
| PUT | `/api/users/me` | 🔒 | Update profile |
| PUT | `/api/users/me/password` | 🔒 | Change password |
| POST | `/api/users/me/email` | 🔒 | Request email change |
| POST | `/api/users/email/confirm` | 🌐 | Confirm email change |
| GET | `/api/resumes` | 🔒 | List my resumes |
| POST | `/api/resumes` | 🔒 | Create resume |
| GET | `/api/resumes/{id}` | 🔒 | Get resume |
| PUT | `/api/resumes/{id}` | 🔒 | Update resume (partial) |
| DELETE | `/api/resumes/{id}` | 🔒 | Delete resume |
| GET | `/api/templates` | 🌐 | List active templates |
| GET | `/api/templates/{idOrSlug}` | 🌐 | Get active template |
| POST | `/api/templates/seed` | 🛡️ | Replace the whole catalogue |
| GET | `/api/career/jobs` | 🌐 | Search active job circulars, optional match scoring |
| POST | `/api/career/jobs` | 🛡️ | Create job circular (legacy route) |
| DELETE | `/api/career/jobs/expired` | 🛡️ | Purge expired circulars |
| GET | `/api/career/domain-skills` | 🌐 | Domain skill benchmarks |
| POST | `/api/career/domain-skills` | 🛡️ | Upsert one domain skill (legacy route) |
| POST | `/api/career/analyse` | 🌐 | Analyse a JSON resume |
| POST | `/api/career/analyse-file` | 🌐 | Analyse a PDF/DOCX CV |
| GET | `/api/admin/templates` | 🛡️ | All templates, including inactive |
| POST | `/api/admin/templates` | 🛡️ | Create template |
| PUT | `/api/admin/templates/{idOrSlug}` | 🛡️ | Update template |
| GET | `/api/admin/domains` | 🛡️ | Domains with skill counts |
| POST | `/api/admin/domains` | 🛡️ | Create domain with skills |
| GET | `/api/admin/domains/{domain}` | 🛡️ | Domain with its skills |
| PUT | `/api/admin/domains/{domain}` | 🛡️ | Rename domain |
| POST | `/api/admin/domains/{domain}/skills` | 🛡️ | Add skills to a domain |
| PUT | `/api/admin/domain-skills/{id}` | 🛡️ | Update one domain skill |
| GET | `/api/admin/jobs` | 🛡️ | All circulars, including expired |
| POST | `/api/admin/jobs` | 🛡️ | Create job circular |
| GET | `/api/admin/jobs/{id}` | 🛡️ | Get job circular |
| PUT | `/api/admin/jobs/{id}` | 🛡️ | Update job circular (partial) |
| GET | `/api/admin/users` | 👑 | List users |
| GET | `/api/admin/users/{id}` | 👑 | Get user |
| PATCH | `/api/admin/users/{id}/role` | 👑 | Set role `user` / `admin` |
| DELETE | `/api/admin/users/{id}` | 👑 | Delete user |

---

## System

### `GET /` 🌐
Returns the plain text `Hello World!`.

### `GET /health` · `GET /ready` 🌐
```json
{ "status": "ok", "uptime": 12.34 }
```
`/ready` returns `"status": "ready"`.

### `GET /templates/{slug}.png` 🌐
Static preview image (`image/png`), e.g. `/templates/china-tech-002.png`.

### Unknown routes
```json
{ "success": false, "message": "Route not found: GET /api/nope" }
```
Status `404`.

---

## Auth

### `POST /api/auth/register` 🌐

| Field | Type | Rules |
| --- | --- | --- |
| `name` | string | required |
| `email` | string | valid email, unique |
| `password` | string | min 6 characters |

**201**: also sets the `token` cookie.
```json
{
  "message": "User registered successfully",
  "success": true,
  "user": {
    "_id": "a676dfdf-7839-44bd-863b-2b60d241d0c7",
    "name": "Doc User",
    "email": "doc_user@example.com",
    "role": "user",
    "phone": "",
    "location": "",
    "bio": "",
    "createdAt": "2026-11-10T06:26:23.695Z",
    "updatedAt": "2026-11-10T06:26:23.695Z"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```
**Errors:** `400` validation, `400 "User already exists"`.

### `POST /api/auth/login` 🌐

| Field | Type | Rules |
| --- | --- | --- |
| `email` | string | valid email |
| `password` | string | required |

**201** (not 200, kept for frontend compatibility): same shape as register, message `"User logged in successfully"`. Sets the cookie.

**Errors:** `400 "Invalid credentials"` (same message for unknown email and wrong password).

### `POST /api/auth/logout` 🔒
Clears the cookie. **200** `{ "message": "User logged out successfully", "success": true }`.
> JWTs are stateless: a Bearer token keeps working until it expires. Changing the password revokes all of them.

### `GET /api/auth/me` 🔒
**200** `{ "user": User }`

**401 examples:**
```json
{ "message": "No token, authorization denied" }
{ "message": "Invalid or expired token, authorization denied" }
{ "message": "User not found, authorization denied" }
{ "message": "Session expired after a password change, please log in again" }
```

### `POST /api/auth/password/forgot` 🌐

| Field | Type | Rules |
| --- | --- | --- |
| `email` | string | valid email |

Always **200** with the same message, whether or not the account exists. A newer request invalidates the previous link. The link `${APP_URL}/reset-password?token=…` is mailed and is valid for `PASSWORD_RESET_TTL_MINUTES` (30).
```json
{
  "success": true,
  "dev_token": "b1758cba7458788b7869c6b89b9949fec187287bf61ab3de3dab5e161d271ab8",
  "message": "If an account exists for that email, a password reset link has been sent."
}
```
`dev_token` appears only in development without SMTP, and only when the account exists.

### `POST /api/auth/password/reset` 🌐

| Field | Type | Rules |
| --- | --- | --- |
| `token` | string | from the email (64 hex chars) |
| `new_password` | string | 6–128 characters |

**200**: `{ "success": true, "message": "Password has been reset. Please log in with your new password." }`

All existing tokens for the account are revoked and the cookie is cleared.

**Errors:** `400 "Reset token is invalid or has expired"` (unknown, expired, already used, or superseded).

---

## Account (current user)

All routes act on the **signed-in user only**. No user id is ever taken from the request.

### `GET /api/users/me` 🔒
**200** `{ "success": true, "user": User, "message": "Profile fetched successfully" }`

### `PUT /api/users/me` 🔒
Partial update. Send at least one field. Any other field (including `email` and `role`) gives **400**.

| Field | Type | Rules |
| --- | --- | --- |
| `name` | string | non-empty, ≤ 255 |
| `phone` | string | ≤ 50 |
| `location` | string | ≤ 255 |
| `bio` | string | ≤ 2000 |

```json
// request
{ "phone": "+8801700000000", "location": "Dhaka" }
// 200
{
  "success": true,
  "user": { "_id": "…", "name": "Doc User", "email": "…", "role": "user",
            "phone": "+8801700000000", "location": "Dhaka", "bio": "", "createdAt": "…", "updatedAt": "…" },
  "message": "Profile updated successfully"
}
```

### `PUT /api/users/me/password` 🔒

| Field | Type | Rules |
| --- | --- | --- |
| `current_password` | string | required |
| `new_password` | string | 6–128, must differ from the current one |

**200**: returns a **new token** (also set as the cookie). Every previously issued token now gets 401. A notice is emailed.
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "message": "Password changed successfully. Other sessions have been signed out."
}
```
**Errors:** `400 "Current password is incorrect"`, `400 "New password must be different from the current password"`, `400` validation.

### `POST /api/users/me/email` 🔒
Starts an email change. The email is **not** changed until it is confirmed. The confirmation link `${APP_URL}/confirm-email?token=…` goes to the **new** address and is valid for `EMAIL_CHANGE_TTL_MINUTES` (60).

| Field | Type | Rules |
| --- | --- | --- |
| `new_email` | string | valid email, different from the current one, not used by another account |
| `password` | string | current password |

**202**
```json
{
  "success": true,
  "pending_email": "doc_new@example.com",
  "expires_at": "2026-11-10T07:26:24.092Z",
  "dev_token": "d8bab4e0dc8a18e28a52dbd815767ca8753233fabe285b388b472b0cc7df1bcb",
  "message": "A confirmation link has been sent to the new email address."
}
```
**Errors:** `400 "Password is incorrect"`, `400 "New email must be different from the current email"`, `409 "Email is already in use"`.

### `POST /api/users/email/confirm` 🌐
Public: the token is the proof (the user may be signed out on that device).

| Field | Type |
| --- | --- |
| `token` | string (64 hex chars) |

**200**: `{ "success": true, "user": User, "message": "Email changed successfully" }`. The old address receives a notification.

**Errors:** `400 "Email confirmation token is invalid or has expired"`, `409 "Email is already in use"` (taken since the request).

---

## Resumes

Private to the owner. Another user's resume answers **404**.

### `GET /api/resumes` 🔒
**200** `{ "success": true, "resumes": [Resume, …], "message": "Resumes fetched successfully" }`. Sorted by `updatedAt` descending.

### `POST /api/resumes` 🔒
Body: any subset of the [Resume](#resume) fields. Missing fields default to `""`, `templateId` defaults to `china-executive-001`, `title` to `Untitled Resume`, and all sections to `[]`. `_id`, `user`, `user_id` and timestamps are ignored.

```json
// request
{
  "title": "Doc CV",
  "personalInfo": { "fullname": "Doc", "role": "Backend Engineer" },
  "skills": "Node.js, MySQL",
  "experiences": [{ "company": "Acme", "role": "Dev", "duration": "2022-2024", "summary": "APIs" }]
}
```
**201** `{ "success": true, "resume": Resume, "message": "Resume created successfully" }`

### `GET /api/resumes/{id}` 🔒
**200** `{ "success": true, "resume": Resume }` · **404** `"Resume not found"`

### `PUT /api/resumes/{id}` 🔒
**Partial update.** Top-level fields you omit keep their value. A section array you **send** replaces that whole section in the given order. A section you **omit** is left unchanged. Send `[]` to clear it.

**200** `{ "success": true, "resume": Resume, "message": "Resume updated successfully" }` · **404**

### `DELETE /api/resumes/{id}` 🔒
**200** `{ "success": true, "message": "Resume deleted successfully" }` · **404**

---

## Templates

### `GET /api/templates` 🌐
Active templates only. **200** `{ "success": true, "templates": [Template, …], "message": "Templates fetched successfully" }`

### `GET /api/templates/{idOrSlug}` 🌐
Look up by slug (`china-tech-002`) or `_id`. Inactive templates give 404.

**200**
```json
{
  "success": true,
  "template": {
    "_id": "17bc51e3-3fc0-4fb8-be37-d6521c5881ba",
    "id": "china-tech-002",
    "name": "China Tech Innovator",
    "layoutStyle": "modern",
    "category": "Tech",
    "tags": ["tech", "…"],
    "description": "Dynamic template with gradient accents…",
    "styling": { "canvas": "bg-gradient-to-br from-blue-50 to-purple-50 shadow-xl", "header": "…", "…": "…" },
    "previewImage": "/templates/china-tech-002.png",
    "isActive": true,
    "version": 1,
    "popularity": 92,
    "createdAt": "…",
    "updatedAt": "…"
  },
  "message": "Template fetched successfully"
}
```

### `POST /api/templates/seed` 🛡️
⚠️ **Replaces the entire catalogue** in one transaction. Admin-created templates are removed.

| Field | Type |
| --- | --- |
| `templates` | array of template objects (`id`, `name`, `category` required; same fields as [Create template](#post-apiadmintemplates-)) |

**200** `{ "success": true, "message": "Templates seeded successfully", "count": 10 }`

**Errors:** `400` for a missing array, missing id or name, invalid category, or duplicate id.

---

## Career

### `GET /api/career/jobs` 🌐
Active circulars, optionally scored against the candidate's skills.

> Listing jobs also deletes circulars whose deadline has passed.

| Query | Values | Description |
| --- | --- | --- |
| `q` | text ≤ 100 | Search title, company, domain, description, location, skills |
| `domain` | text ≤ 100, or `All` | Exact domain (case-insensitive) |
| `location` | `All` · `Dhaka` · `Remote` | |
| `mode` | `All` · `Remote` · `Hybrid` · `On-site` | Work mode |
| `skill` | text ≤ 60 | Jobs requiring this skill (substring) |
| `skills` | comma list ≤ 500 | Candidate skills: fills in `match_*`, `matching_skills`, `missing_skills` |

**200**: jobs sorted by `match_score` descending.
```json
{
  "success": true,
  "jobs": [
    {
      "id": "11111111-1111-4111-8111-111111111103",
      "company_name": "Vertex Digital",
      "domain": "Software Engineering",
      "job_title": "Full-Stack Developer",
      "required_skills": ["Node.js", "Express", "React", "MySQL", "Docker"],
      "location": "Dhaka · On-site",
      "work_mode": "On-site",
      "application_deadline": "2027-01-03T23:59:59.000Z",
      "posted": "Apply by 2027-01-03",
      "match": 40,
      "match_score": 40,
      "match_percentage": 40,
      "matching_skills": ["Node.js", "MySQL"],
      "missing_skills": ["Express", "React", "Docker"],
      "…": "see JobCircular"
    }
  ],
  "domains": ["Software Engineering", "…"],
  "source": "database",
  "message": "Career opportunities fetched successfully"
}
```
`source` is `database`, or `owned-feed` when `JOB_FEED_URL` is configured. **Errors:** `400` invalid filter (e.g. `location=Paris` → `"Location filter is invalid"`), `503` feed unavailable.

### `POST /api/career/jobs` 🛡️
Legacy create route (kept for compatibility). Prefer [`POST /api/admin/jobs`](#post-apiadminjobs-), which also checks that the domain exists.

| Field | Type | Rules |
| --- | --- | --- |
| `company_name`, `domain`, `job_title` | string | required |
| `description` | string | optional |
| `required_skills` | string[] | non-empty |
| `application_deadline` | ISO date | required |
| `location`, `work_mode` | string | optional (`Dhaka`, `On-site` defaults) |

**201** `{ "success": true, "job": JobCircular, "message": "Job circular created successfully" }`

### `DELETE /api/career/jobs/expired` 🛡️
**200** `{ "success": true, "deletedCount": 0, "message": "Expired job circulars removed successfully" }`

### `GET /api/career/domain-skills` 🌐

| Query | Description |
| --- | --- |
| `domain` | Optional, limit to one domain |

**200** `{ "success": true, "domain_skills": [DomainSkill, …], "domains": [string, …], "message": "…" }`. Ordered High → Medium → Low.

### `POST /api/career/domain-skills` 🛡️
Legacy upsert on `(domain_name, skill_name)`.

| Field | Type | Rules |
| --- | --- | --- |
| `domain_name`, `skill_name` | string | required, ≤ 191 |
| `proficiency_level` | `High` · `Medium` · `Low` | required |
| `is_core` | boolean | optional |

**201** `{ "success": true, "domain_skill": DomainSkill, "message": "…" }`

### `POST /api/career/analyse` 🌐
Analyses a resume JSON (for example a saved resume from `/api/resumes`).

| Field | Type | Rules |
| --- | --- | --- |
| `resume` | object | required, ≤ 100 KB serialised. Any [Resume](#resume) fields; `text`/`summary` may hold raw CV text. |
| `domain` | string | optional. Forces the target domain (`All` or omitted = auto-detect). |

**200**
```json
{
  "success": true,
  "extracted_skills": ["Recruitment", "Payroll Management", "HRIS"],
  "detected_domain": "Human Resources (HR)",
  "domain_confidence": { "level": "High", "score": 100, "margin": 1 },
  "inferred_skills": ["Talent Acquisition"],
  "selected_domain": "Human Resources (HR)",
  "domain_ranking": [
    {
      "domain_name": "Human Resources (HR)",
      "score": 78.61,
      "skill_score": 17.28,
      "keyword_score": 60,
      "matched_skill_count": 3,
      "weighted_proficiency_score": 6,
      "high_proficiency_matches": 2,
      "domain_coverage_pct": 30,
      "matched_skills": [{ "skill_name": "HRIS", "proficiency_level": "High", "weight": 3 }, "…"],
      "matched_keywords": ["hris", "…"]
    }
  ],
  "domain_skill_analysis": {
    "domain_name": "Human Resources (HR)",
    "total_required_skills": 9,
    "matched_count": 3,
    "missing_count": 6,
    "domain_readiness_score": 45,
    "matched_domain_skills": [{ "skill_name": "HRIS", "proficiency_level": "High", "weight": 3, "is_core": true, "status": "Matched", "inferred": false }, "…"],
    "missing_domain_skills": [{ "skill_name": "Employee Relations", "proficiency_level": "High", "priority": "High", "status": "Missing", "recommendation": "Critical gap — …" }, "…"],
    "proficiency_breakdown": {
      "High":   { "total": 4, "matched": 3, "missing": 1, "matched_skills": ["HRIS", "…"], "missing_skills": ["Employee Relations"] },
      "Medium": { "…": "…" },
      "Low":    { "…": "…" }
    }
  },
  "jobs": [JobCircular],
  "analysis": { "…": "full analysis object, see below" },
  "source": "deterministic",
  "message": "Resume analysis completed successfully"
}
```

The `analysis` object repeats the fields above (snake_case and camelCase) and adds:

| Field | Description |
| --- | --- |
| `score` | Top job match (rounded), or domain readiness if there is no job |
| `match_score` | Exact top match percentage |
| `domain_readiness_score` | Weighted % of the domain's benchmark skills covered |
| `skill_gaps` | Up to 10 prioritised gaps `{ skill, proficiency_level, priority, weight, is_core, demandCount, progress, reason }` |
| `matched_jobs` / `domain_jobs` | Ranked circulars (domain-scoped first) |
| `strengths` | The extracted skills |
| `summary` | One-paragraph explanation |
| `nextSteps` | Three actionable suggestions |

**When no domain can be detected** (too little evidence) and none was requested: `detected_domain` and `selected_domain` are `null`, `domain_confidence.level` is `"None"`, `skill_gaps` is `[]`, and `nextSteps` asks the user to choose a domain.

**Errors:** `400 "Resume payload must be an object"`, `400 "Resume payload is too large"`.

### `POST /api/career/analyse-file` 🌐
`multipart/form-data`:

| Part | Type | Rules |
| --- | --- | --- |
| `resume` | file | **required**, `.pdf` or `.docx`, ≤ 10 MB, real PDF/DOCX content (magic bytes checked) |
| `domain` | text | optional target domain (also accepted as `?domain=`) |

**200**: same shape as `/analyse` (without the top-level `source`), plus `analysis.source` (`"pdf"` or `"docx"`) and, for PDFs, `analysis.pages`. Message: `"Resume document analysis completed successfully"`.

**Errors:**

| Status | Message |
| --- | --- |
| 400 | `Please upload a PDF or DOCX resume file` |
| 400 | `Only PDF and DOCX resumes are supported` |
| 400 | `The uploaded file is not a valid PDF` / `DOCX` |
| 400 | `The PDF does not contain readable text` (scanned image) |
| 400 | `The PDF could not be read` |
| 413 | File larger than 10 MB |

---

## Admin: templates

All 🛡️ (admin or super admin). Templates are written **directly to the database** and show up immediately in the public `/api/templates` endpoints when active.

### `GET /api/admin/templates` 🛡️
All templates, **including inactive**, newest first. **200** `{ "success": true, "templates": [Template, …], "count": 11 }`

### `POST /api/admin/templates` 🛡️

| Field | Type | Rules |
| --- | --- | --- |
| `id` | string | **required**, slug `^[a-z0-9]+(-[a-z0-9]+)*$`, unique, ≤ 191 |
| `name` | string | **required**, ≤ 255 |
| `category` | string | **required**: `Corporate` · `Executive` · `Tech` · `Creative` |
| `layoutStyle` | string | ≤ 100, default `modern` |
| `description` | string \| null | ≤ 500 |
| `tags` | string[] | ≤ 30 items, each 1–50 chars |
| `styling` | object | values must be strings (Tailwind class strings), e.g. `canvas`, `header`, `name`, `role`, `heading`, `skillContainer`, `skillBadge` |
| `previewImage` | string \| null | path or URL ≤ 500 |
| `isActive` | boolean | default `true` |
| `version` | integer ≥ 1 | default 1 |
| `popularity` | integer ≥ 0 | default 0 |

```json
// request
{ "id": "doc-template-01", "name": "Doc Template", "category": "Tech", "tags": ["doc"], "styling": { "canvas": "bg-white" } }
// 201
{
  "success": true,
  "template": {
    "_id": "b6b418fa-b275-41e2-9fcb-e7760e09d5cd", "id": "doc-template-01", "name": "Doc Template",
    "layoutStyle": "modern", "category": "Tech", "tags": ["doc"], "description": "",
    "styling": { "canvas": "bg-white" }, "previewImage": null, "isActive": true,
    "version": 1, "popularity": 0, "createdAt": "…", "updatedAt": "…"
  },
  "message": "Template created successfully"
}
```
**Errors:** `400` validation or unknown field, `409 "Template id \"…\" already exists"`.

### `PUT /api/admin/templates/{idOrSlug}` 🛡️
Partial update. Accepts every create field **except `id`** (the slug can't change, because resumes reference it). Send at least one field. Set `isActive: false` to hide a template from the public list.

**200** `{ "success": true, "template": Template, "message": "Template updated successfully" }`

**Errors:** `400` (empty body, `id` sent, invalid values), `404 "Template not found"`.

---

## Admin: domains and skills

A **domain** is the set of `domain_skill` rows that share a `domain_name`. Each skill has a proficiency level that drives CV analysis and gap scoring:

| `proficiency_level` | Default `weight` | Default `is_core` |
| --- | --- | --- |
| `High` | 3 | `true` |
| `Medium` | 2 | `false` |
| `Low` | 1 | `false` |

Domain names in paths are case-insensitive and must be URL-encoded (`Human%20Resources%20(HR)`).

### `GET /api/admin/domains` 🛡️
```json
{
  "success": true,
  "domains": [
    { "domain_name": "Bioinformatics & Computational Biology", "skill_count": 9, "high_count": 4, "medium_count": 3, "low_count": 2 },
    "…"
  ],
  "count": 35
}
```

### `POST /api/admin/domains` 🛡️
Creates a new domain together with its skills (atomic: all or nothing).

| Field | Type | Rules |
| --- | --- | --- |
| `domain_name` | string | **required**, ≤ 191, must not exist (case-insensitive) |
| `skills` | array | **required**, 1–100 items |
| `skills[].skill_name` | string | **required**, ≤ 191, unique within the request |
| `skills[].proficiency_level` | `High` · `Medium` · `Low` | default `Medium` |
| `skills[].weight` | integer 1–10 | default from level |
| `skills[].is_core` | boolean | default `true` for High |

```json
// request
{
  "domain_name": "Aviation Engineering",
  "skills": [
    { "skill_name": "Aircraft Maintenance", "proficiency_level": "High" },
    { "skill_name": "EASA Part-66", "proficiency_level": "Medium" }
  ]
}
// 201
{
  "success": true,
  "domain_name": "Aviation Engineering",
  "skills": [
    { "id": "d34161a9-…", "domain_name": "Aviation Engineering", "skill_name": "Aircraft Maintenance",
      "proficiency_level": "High", "weight": 3, "is_core": true, "created_at": "…", "updated_at": "…", "…": "…" },
    "…"
  ],
  "message": "Domain created with skills"
}
```
**Errors:** `400` validation or duplicate skill in the body, `409` domain already exists.

### `GET /api/admin/domains/{domain}` 🛡️
**200** `{ "success": true, "domain_name": "…", "skills": [DomainSkill, …] }` · **404 "Domain not found"**

### `POST /api/admin/domains/{domain}/skills` 🛡️
Adds skills to an existing domain. Body: `{ "skills": [ …same item shape as above… ] }`.

**201**: `{ "success": true, "domain_name": "…", "skills": [all skills of the domain], "message": "Skills added to domain" }`

**Errors:** `404` unknown domain, `409` a skill already exists in the domain (use the update route).

### `PUT /api/admin/domains/{domain}` 🛡️
Renames a domain. Every `domain_skill` row **and every `job_circular`** with that domain is updated in one transaction.

| Field | Type |
| --- | --- |
| `domain_name` | string, new name, ≤ 191 |

**200**: `{ "success": true, "domain_name": "<new>", "skills": [...], "message": "Domain renamed (skills and job circulars updated)" }`

**Errors:** `404` unknown domain, `409` the new name belongs to another domain.

### `PUT /api/admin/domain-skills/{id}` 🛡️
Partial update of one skill row (the `id` comes from any domain listing). At least one field.

| Field | Type | Notes |
| --- | --- | --- |
| `skill_name` | string ≤ 191 | must stay unique within the domain |
| `proficiency_level` | `High` · `Medium` · `Low` | also resets `weight` to 3/2/1 unless `weight` is sent |
| `weight` | integer 1–10 | |
| `is_core` | boolean | |

```json
// request
{ "proficiency_level": "Low" }
// 200
{
  "success": true,
  "domain_skill": { "id": "d34161a9-…", "domain_name": "…", "skill_name": "Doc Skill",
                    "proficiency_level": "Low", "weight": 1, "is_core": true, "…": "…" },
  "message": "Domain skill updated successfully"
}
```
**Errors:** `400` (empty body, unknown field such as `domain_name`, weight out of range), `404`, `409` name clash.

> Edits to the built-in default skills are kept across server restarts. Boot-time seeding only fills an empty table.

---

## Admin: job circulars

### `GET /api/admin/jobs` 🛡️

| Query | Description |
| --- | --- |
| `domain` | Optional domain filter |
| `include_expired` | `true` (default) or `false` |

**200** `{ "success": true, "jobs": [JobCircular, …], "count": n }`, newest first.

> Expired circulars are hard-deleted by the next public job listing or the midnight purge.

### `POST /api/admin/jobs` 🛡️

| Field | Type | Rules |
| --- | --- | --- |
| `company_name` | string | **required**, ≤ 255 |
| `domain` | string | **required**, must be an **existing** domain (stored spelling is used) |
| `job_title` | string | **required**, ≤ 255 |
| `description` | string | ≤ 20 000 |
| `required_skills` | string[] | **required**, 1–30 non-empty strings (duplicates removed) |
| `location` | string | default `Dhaka` |
| `work_mode` | `Remote` · `Hybrid` · `On-site` | default `On-site` |
| `application_deadline` | ISO 8601 date | **required** |

```json
// request
{
  "company_name": "Doc Corp",
  "domain": "Software Engineering",
  "job_title": "Doc Engineer",
  "required_skills": ["Node.js", "MySQL"],
  "work_mode": "Hybrid",
  "application_deadline": "2030-01-01"
}
```
**201** `{ "success": true, "job": JobCircular, "message": "Job circular created successfully" }`

**Errors:** `400` validation or unknown field, `400 "Unknown domain \"Atlantis\". Create it first with POST /api/admin/domains."`

### `GET /api/admin/jobs/{id}` 🛡️
**200** `{ "success": true, "job": JobCircular }` · `400` invalid id · `404`

### `PUT /api/admin/jobs/{id}` 🛡️
Partial update: any create field, at least one. Fields you don't send keep their value. A new `domain` must exist.

**200** `{ "success": true, "job": JobCircular, "message": "Job circular updated successfully" }`

**Errors:** `400` (empty body, unknown domain, invalid values), `404`.

---

## Super admin: users

All 👑. Admins get **403**.

### `GET /api/admin/users` 👑

| Query | Values |
| --- | --- |
| `role` | `user` · `admin` · `super_admin` |
| `search` | substring of name or email (≤ 100; `%` and `_` are literal) |
| `limit` | 1–200 (default 50) |
| `offset` | ≥ 0 (default 0) |

```json
{
  "success": true,
  "users": [User, "…"],
  "total": 5,
  "limit": 2,
  "offset": 0,
  "message": "Users fetched successfully"
}
```

### `GET /api/admin/users/{id}` 👑
**200** `{ "success": true, "user": User }` · `400` invalid id · `404`

### `PATCH /api/admin/users/{id}/role` 👑

| Field | Values |
| --- | --- |
| `role` | `user` or `admin` (**`super_admin` can't be granted via the API**) |

**200**
```json
{
  "success": true,
  "user": { "_id": "…", "role": "admin", "…": "…" },
  "changed": true,
  "message": "User role changed to admin"
}
```
If the user already has that role: `"changed": false`. The new role applies from the user's **next request**, with no re-login.

**Errors:** `400` invalid role, `403 "The super admin's role cannot be changed"`, `404`.

### `DELETE /api/admin/users/{id}` 👑
Deletes the account. Its resumes, resume sections and pending tokens are removed (cascade), and its token stops working immediately.

**200** `{ "success": true, "deleted_user_id": "…", "message": "User deleted successfully" }`

**Errors:** `403 "The super admin account cannot be deleted"`, `403 "You cannot delete your own account here"`, `404`.

---

## Data objects

### User
```json
{
  "_id": "uuid",
  "name": "string",
  "email": "string (lower-case)",
  "role": "user | admin | super_admin",
  "phone": "string",
  "location": "string",
  "bio": "string",
  "createdAt": "ISO date",
  "updatedAt": "ISO date"
}
```
The password hash is never returned.

### Resume
```json
{
  "_id": "uuid",
  "user": "owner uuid",
  "templateId": "template slug",
  "title": "string",
  "personalInfo": { "fullname": "", "email": "", "phone": "", "location": "", "website": "", "about": "", "role": "" },
  "summary": "string",
  "skills": "comma separated string",
  "experiences":    [{ "company": "", "role": "", "duration": "", "summary": "" }],
  "education":      [{ "school": "", "degree": "", "duration": "" }],
  "projects":       [{ "title": "", "tech": "", "details": "" }],
  "certifications": [{ "name": "", "issuer": "", "year": "" }],
  "languages":      [{ "name": "", "level": "" }],
  "customSections": [{ "title": "", "details": "" }],
  "createdAt": "ISO date",
  "updatedAt": "ISO date"
}
```

### Template
```json
{
  "_id": "uuid (primary key)",
  "id": "slug (used by resumes.templateId)",
  "name": "string",
  "layoutStyle": "string",
  "category": "Corporate | Executive | Tech | Creative",
  "tags": ["string"],
  "description": "string",
  "styling": { "<slot>": "tailwind classes" },
  "previewImage": "string | null",
  "isActive": true,
  "version": 1,
  "popularity": 0,
  "createdAt": "ISO date",
  "updatedAt": "ISO date"
}
```

### JobCircular
Most fields appear in both snake_case and camelCase so both clients work.
```json
{
  "id": "uuid",
  "company_name": "string",         "company": "string",
  "domain": "string",
  "job_title": "string",            "title": "string",
  "description": "string",
  "required_skills": ["string"],    "skills": ["string"],
  "location": "Dhaka · Hybrid",     "city": "Dhaka",
  "work_mode": "Remote | Hybrid | On-site", "workMode": "…",
  "application_deadline": "ISO date", "applicationDeadline": "ISO date",
  "created_at": "ISO date",         "createdAt": "ISO date",
  "posted": "Apply by YYYY-MM-DD",
  "source": "ResumePilot DB",
  "match": 0, "match_score": 0, "match_percentage": 0,
  "matching_skills": [], "missing_skills": ["…"], "skill_gap": ["…"]
}
```
The match fields are filled in only when candidate skills are supplied (`?skills=` or analysis).

### DomainSkill
```json
{
  "id": "uuid",
  "domain_name": "string",          "domain": "string",
  "skill_name": "string",           "skill": "string",
  "proficiency_level": "High | Medium | Low", "proficiencyLevel": "…",
  "weight": 3,
  "is_core": true,                  "isCore": true,
  "created_at": "ISO date",
  "updated_at": "ISO date"
}
```
