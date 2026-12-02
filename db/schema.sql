
CREATE TABLE IF NOT EXISTS users (
  id         CHAR(36)     NOT NULL,
  name       VARCHAR(255) NOT NULL,
  email      VARCHAR(255) NOT NULL,
  password   VARCHAR(255) NOT NULL,
  role       ENUM('user','admin','super_admin') NOT NULL DEFAULT 'user',
  phone      VARCHAR(50)  NOT NULL DEFAULT '',
  location   VARCHAR(255) NOT NULL DEFAULT '',
  bio        TEXT         NULL,
  avatar_url MEDIUMTEXT   NULL,
  password_changed_at DATETIME(3) NULL,
  created_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_users_role (role),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS resumes (
  id             CHAR(36)     NOT NULL,
  user_id        CHAR(36)     NOT NULL,
  template_id    VARCHAR(191) NOT NULL DEFAULT 'china-executive-001',
  title          VARCHAR(255) NOT NULL DEFAULT 'Untitled Resume',
  summary        LONGTEXT     NULL,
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
  CONSTRAINT fk_resumes_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE,
  KEY idx_resumes_user_updated (user_id, updated_at DESC),
  KEY idx_resumes_template_id (template_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
  slug          VARCHAR(191) NOT NULL,
  name          VARCHAR(255) NOT NULL,
  layout_style  VARCHAR(100) NOT NULL DEFAULT 'modern',
  category      ENUM('Corporate','Executive','Tech','Creative') NOT NULL,
  description   VARCHAR(500) NULL,
  tags          JSON         NULL,
  styling       JSON         NULL,
  design        JSON         NULL,
  preview_image VARCHAR(500) NULL,
  is_active     TINYINT(1)   NOT NULL DEFAULT 1,
  version       INT          NOT NULL DEFAULT 1,
  popularity    INT          NOT NULL DEFAULT 0,
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_templates_slug (slug),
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
