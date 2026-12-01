-- Schema for the resume builder. Applied idempotently by db/migrate.js.
--
-- Primary keys are CHAR(36) UUIDs rather than AUTO_INCREMENT integers. The
-- existing API already exposes opaque string ids (`_id`) to the client, so
-- UUIDs keep that contract intact and avoid leaking row counts.

CREATE TABLE IF NOT EXISTS users (
  id         CHAR(36)     NOT NULL,
  name       VARCHAR(255) NOT NULL,
  email      VARCHAR(255) NOT NULL,
  password   VARCHAR(255) NOT NULL,
  -- Access level. Exactly one account should be super_admin; it is created
  -- from SUPER_ADMIN_EMAIL by `npm run create:super-admin`, never via the API.
  role       ENUM('user','admin','super_admin') NOT NULL DEFAULT 'user',
  phone      VARCHAR(50)  NOT NULL DEFAULT '',
  location   VARCHAR(255) NOT NULL DEFAULT '',
  bio        TEXT         NULL,
  avatar_url MEDIUMTEXT   NULL,
  -- Tokens issued before this instant are rejected (password change/reset
  -- signs out every other session).
  password_changed_at DATETIME(3) NULL,
  created_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_users_role (role),
  -- Enforces the old Mongoose `unique: true`. Emails are lower-cased by the
  -- service before they reach here, so this also acts as the case-insensitive
  -- guard the application relies on.
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS resumes (
  id             CHAR(36)     NOT NULL,
  user_id        CHAR(36)     NOT NULL,
  template_id    VARCHAR(191) NOT NULL DEFAULT 'china-executive-001',
  title          VARCHAR(255) NOT NULL DEFAULT 'Untitled Resume',
  summary        LONGTEXT     NULL,
  -- Comma separated, exactly as before: the editor stores one string and the
  -- UI splits it into chips. Normalising it into a table would change the
  -- payload shape the frontend expects.
  skills         LONGTEXT     NULL,
  pi_fullname    VARCHAR(255) NOT NULL DEFAULT '',
  pi_email       VARCHAR(255) NOT NULL DEFAULT '',
  pi_phone       VARCHAR(100) NOT NULL DEFAULT '',
  pi_location    VARCHAR(255) NOT NULL DEFAULT '',
  pi_website     VARCHAR(255) NOT NULL DEFAULT '',
  pi_about       LONGTEXT     NULL,
  pi_role        VARCHAR(255) NOT NULL DEFAULT '',
  created_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  -- ON DELETE CASCADE gives us referential integrity that Mongo could not:
  -- removing a user cannot leave orphaned resumes behind.
  CONSTRAINT fk_resumes_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE,
  -- Covers the list query, which always filters by owner and orders by
  -- updated_at DESC. Without this the resume list degrades to a full scan.
  KEY idx_resumes_user_updated (user_id, updated_at DESC),
  -- Covers admin template usage counts (`GROUP BY template_id`).
  KEY idx_resumes_template_id (template_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The six repeatable sections each get their own child table.
--
-- `position` is what makes drag-and-drop reordering durable: SQL result order
-- is not guaranteed without an ORDER BY, so the row index must be stored
-- explicitly rather than inferred from insertion order.
--
-- (id, position) is unique so a bad write cannot silently produce two rows
-- claiming the same slot.

CREATE TABLE IF NOT EXISTS resume_experiences (
  id        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  resume_id CHAR(36)        NOT NULL,
  position  INT UNSIGNED    NOT NULL,
  company   VARCHAR(255)    NOT NULL DEFAULT '',
  role      VARCHAR(255)    NOT NULL DEFAULT '',
  duration  VARCHAR(255)    NOT NULL DEFAULT '',
  summary   LONGTEXT        NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_experiences_slot (resume_id, position),
  CONSTRAINT fk_experiences_resume FOREIGN KEY (resume_id)
    REFERENCES resumes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS resume_education (
  id        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  resume_id CHAR(36)        NOT NULL,
  position  INT UNSIGNED    NOT NULL,
  school    VARCHAR(255)    NOT NULL DEFAULT '',
  degree    VARCHAR(255)    NOT NULL DEFAULT '',
  duration  VARCHAR(255)    NOT NULL DEFAULT '',
  PRIMARY KEY (id),
  UNIQUE KEY uq_education_slot (resume_id, position),
  CONSTRAINT fk_education_resume FOREIGN KEY (resume_id)
    REFERENCES resumes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS resume_projects (
  id        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  resume_id CHAR(36)        NOT NULL,
  position  INT UNSIGNED    NOT NULL,
  title     VARCHAR(255)    NOT NULL DEFAULT '',
  tech      VARCHAR(255)    NOT NULL DEFAULT '',
  details   LONGTEXT        NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_projects_slot (resume_id, position),
  CONSTRAINT fk_projects_resume FOREIGN KEY (resume_id)
    REFERENCES resumes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS resume_certifications (
  id        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  resume_id CHAR(36)        NOT NULL,
  position  INT UNSIGNED    NOT NULL,
  name      VARCHAR(255)    NOT NULL DEFAULT '',
  issuer    VARCHAR(255)    NOT NULL DEFAULT '',
  year      VARCHAR(50)     NOT NULL DEFAULT '',
  PRIMARY KEY (id),
  UNIQUE KEY uq_certifications_slot (resume_id, position),
  CONSTRAINT fk_certifications_resume FOREIGN KEY (resume_id)
    REFERENCES resumes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS resume_languages (
  id        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  resume_id CHAR(36)        NOT NULL,
  position  INT UNSIGNED    NOT NULL,
  name      VARCHAR(255)    NOT NULL DEFAULT '',
  level     VARCHAR(255)    NOT NULL DEFAULT '',
  PRIMARY KEY (id),
  UNIQUE KEY uq_languages_slot (resume_id, position),
  CONSTRAINT fk_languages_resume FOREIGN KEY (resume_id)
    REFERENCES resumes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS resume_custom_sections (
  id        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  resume_id CHAR(36)        NOT NULL,
  position  INT UNSIGNED    NOT NULL,
  title     VARCHAR(255)    NOT NULL DEFAULT '',
  details   LONGTEXT        NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_custom_sections_slot (resume_id, position),
  CONSTRAINT fk_custom_sections_resume FOREIGN KEY (resume_id)
    REFERENCES resumes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS templates (
  id            CHAR(36)     NOT NULL,
  -- The human-readable slug ("china-executive-001"). The frontend matches
  -- templates on this, while `id` remains the surrogate key exposed as `_id`.
  slug          VARCHAR(191) NOT NULL,
  name          VARCHAR(255) NOT NULL,
  layout_style  VARCHAR(100) NOT NULL DEFAULT 'modern',
  -- ENUM mirrors the old Mongoose enum so invalid categories are rejected by
  -- the database, not just by application code.
  category      ENUM('Corporate','Executive','Tech','Creative') NOT NULL,
  description   VARCHAR(500) NULL,
  -- JSON columns for the two free-form structures. `tags` is a string array and
  -- `styling` a flat map of class strings; both are read whole and never
  -- queried by element, so normalising them would add joins for no benefit.
  tags          JSON         NULL,
  styling       JSON         NULL,
  -- Structured layout archetype + design tokens (layout, colors, fonts,
  -- skillStyle, density, sectionOrder) that never break Tailwind v4 JIT.
  design        JSON         NULL,
  preview_image VARCHAR(500) NULL,
  is_active     TINYINT(1)   NOT NULL DEFAULT 1,
  version       INT          NOT NULL DEFAULT 1,
  popularity    INT          NOT NULL DEFAULT 0,
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_templates_slug (slug),
  -- Mirrors the old compound index { category, isActive, popularity }.
  KEY idx_templates_category_active_pop (category, is_active, popularity DESC),
  KEY idx_templates_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS job_circular (
  id                   CHAR(36)     NOT NULL,
  company_name         VARCHAR(255) NOT NULL,
  domain               VARCHAR(191) NOT NULL,
  job_title            VARCHAR(255) NOT NULL,
  description          LONGTEXT     NOT NULL,
  required_skills      JSON         NOT NULL,
  location             VARCHAR(255) NOT NULL DEFAULT 'Dhaka',
  work_mode            ENUM('Remote','Hybrid','On-site') NOT NULL DEFAULT 'On-site',
  application_deadline DATETIME(3)  NOT NULL,
  created_at           DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_job_circular_domain_deadline (domain, application_deadline),
  KEY idx_job_circular_deadline (application_deadline)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS domain_skill (
  id                CHAR(36)                    NOT NULL,
  domain_name       VARCHAR(191)                NOT NULL,
  skill_name        VARCHAR(191)                NOT NULL,
  proficiency_level ENUM('High','Medium','Low') NOT NULL DEFAULT 'Medium',
  weight            TINYINT UNSIGNED            NOT NULL DEFAULT 2,
  is_core           TINYINT(1)                  NOT NULL DEFAULT 1,
  created_at        DATETIME(3)                 NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at        DATETIME(3)                 NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_domain_skill (domain_name, skill_name),
  KEY idx_domain_skill_domain_level (domain_name, proficiency_level),
  KEY idx_domain_skill_skill (skill_name, domain_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Single-use tokens for password reset and email change. Only a SHA-256 hash
-- of the token is stored, so a database leak cannot be used to take over
-- accounts.
CREATE TABLE IF NOT EXISTS user_tokens (
  id          CHAR(36)     NOT NULL,
  user_id     CHAR(36)     NOT NULL,
  type        ENUM('password_reset','email_change') NOT NULL,
  token_hash  CHAR(64)     NOT NULL,
  new_email   VARCHAR(255) NULL,
  expires_at  DATETIME(3)  NOT NULL,
  used_at     DATETIME(3)  NULL,
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_user_tokens_hash (token_hash),
  KEY idx_user_tokens_user_type (user_id, type),
  CONSTRAINT fk_user_tokens_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Saved resume analysis snapshots per signed-in user so Dashboard and Resume Analyzer
-- display real readiness scores, detected domains and skill gaps across reloads.
CREATE TABLE IF NOT EXISTS resume_analyses (
  id                CHAR(36)     NOT NULL,
  user_id           CHAR(36)     NOT NULL,
  resume_id         CHAR(36)     NULL,
  source            VARCHAR(32)  NOT NULL DEFAULT 'resume',
  file_name         VARCHAR(255) NULL,
  detected_domain   VARCHAR(191) NULL,
  selected_domain   VARCHAR(191) NULL,
  domain_confidence VARCHAR(32)  NULL,
  readiness_score   DECIMAL(5,2) NOT NULL DEFAULT 0,
  top_match_score   DECIMAL(5,2) NOT NULL DEFAULT 0,
  extracted_skills  JSON         NOT NULL,
  inferred_skills   JSON         NOT NULL,
  skill_gaps        JSON         NOT NULL,
  summary           TEXT         NULL,
  top_job_title     VARCHAR(255) NULL,
  top_job_company   VARCHAR(255) NULL,
  created_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_resume_analyses_user_created (user_id, created_at DESC),
  CONSTRAINT fk_resume_analyses_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_resume_analyses_resume FOREIGN KEY (resume_id)
    REFERENCES resumes (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
