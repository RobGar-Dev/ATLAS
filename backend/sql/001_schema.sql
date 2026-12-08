CREATE DATABASE IF NOT EXISTS atlas CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE atlas;

-- Usuario de la app con privilegios mínimos (sin DROP, ALTER ni GRANT).
-- Cambia la contraseña por una larga y guárdala solo en el gestor de secretos.
-- CREATE USER 'atlas_app'@'localhost' IDENTIFIED BY '<contraseña-larga>';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON atlas.* TO 'atlas_app'@'localhost';

-- IDs UUID: no son secuenciales, no se pueden adivinar ni enumerar.
CREATE TABLE users (
    id             CHAR(36)     PRIMARY KEY,
    email          VARCHAR(254) NOT NULL,
    name           VARCHAR(100) NOT NULL,
    password_hash  VARCHAR(255) NOT NULL,
    role           ENUM('admin','supervisor','user') NOT NULL DEFAULT 'user',
    is_active      TINYINT(1)   NOT NULL DEFAULT 1,
    failed_logins  INT UNSIGNED NOT NULL DEFAULT 0,
    locked_until   DATETIME     NULL,
    created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

-- Solo se guarda el HASH del refresh token, nunca el token.
CREATE TABLE refresh_tokens (
    id          CHAR(36)    PRIMARY KEY,
    user_id     CHAR(36)    NOT NULL,
    family_id   CHAR(36)    NOT NULL,
    token_hash  CHAR(64)    NOT NULL,
    expires_at  DATETIME    NOT NULL,
    used_at     DATETIME    NULL,
    revoked_at  DATETIME    NULL,
    user_agent  VARCHAR(255) NULL,
    ip          VARCHAR(45)  NULL,
    created_at  DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_rt_hash (token_hash),
    KEY ix_rt_user (user_id),
    KEY ix_rt_family (family_id),
    CONSTRAINT fk_rt_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE folio_counters (
    year        SMALLINT UNSIGNED PRIMARY KEY,
    last_value  INT UNSIGNED NOT NULL
) ENGINE=InnoDB;

CREATE TABLE reminders (
    id             CHAR(36)     PRIMARY KEY,
    folio          VARCHAR(20)  NOT NULL,
    user_id        CHAR(36)     NOT NULL,
    titulo         VARCHAR(120) NOT NULL,
    descripcion    TEXT         NOT NULL,
    fecha_inicio   DATE         NOT NULL,
    fecha_termino  DATE         NOT NULL,
    hora           TIME         NOT NULL,
    estado         ENUM('incompleto','proceso','completado','externo') NOT NULL DEFAULT 'incompleto',
    alarma_enviada TINYINT(1)   NOT NULL DEFAULT 0,
    created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_reminders_folio (folio),
    KEY ix_reminders_user_term (user_id, fecha_termino),
    CONSTRAINT fk_rem_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT ck_rem_fechas CHECK (fecha_termino >= fecha_inicio)
) ENGINE=InnoDB;

-- Quién hizo qué (también intentos de login fallidos).
CREATE TABLE audit_log (
    id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id      CHAR(36)    NULL,
    action       VARCHAR(40) NOT NULL,
    resource     VARCHAR(40) NOT NULL,
    resource_id  VARCHAR(64) NULL,
    ip           VARCHAR(45) NULL,
    created_at   DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY ix_audit_user (user_id, created_at)
) ENGINE=InnoDB;