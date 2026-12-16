-- Bezpieczeństwo konta, prywatność (RODO) i indeksy wydajnościowe

ALTER TABLE users ADD COLUMN email_verified      BOOLEAN     NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN failed_logins       INT         NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN locked_until        TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN privacy_accepted_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN privacy_version     VARCHAR(20);
-- konta utworzone przed tą migracją (administrator, demo) uznajemy za zweryfikowane
UPDATE users SET email_verified = TRUE;

-- jednorazowe tokeny: potwierdzenie e-mail, reset hasła (w bazie tylko skrót SHA-256)
CREATE TABLE one_time_tokens (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    type       VARCHAR(30) NOT NULL,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at    TIMESTAMPTZ
);
CREATE INDEX idx_ott_user ON one_time_tokens (user_id, type);
CREATE INDEX idx_ott_expires ON one_time_tokens (expires_at);

-- dziennik dostępu do danych: kto (trener/admin) i kiedy przeglądał dane użytkownika
CREATE TABLE audit_log (
    id         BIGSERIAL PRIMARY KEY,
    at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    actor_id   BIGINT       REFERENCES users (id) ON DELETE SET NULL,
    subject_id BIGINT       REFERENCES users (id) ON DELETE CASCADE,
    action     VARCHAR(40)  NOT NULL,
    detail     VARCHAR(300)
);
CREATE INDEX idx_audit_subject ON audit_log (subject_id, at DESC);

-- indeksy wynikające z realnych zapytań
CREATE INDEX idx_users_email_lower ON users (lower(email));          -- logowanie: findByEmailIgnoreCase
CREATE INDEX idx_exercises_created_by ON exercises (created_by);
CREATE INDEX idx_exercises_status_name ON exercises (status, name);
CREATE INDEX idx_trainer_clients_client ON trainer_clients (client_id, status);
CREATE INDEX idx_refresh_expires ON refresh_tokens (expires_at);
CREATE INDEX idx_days_plan_position ON training_days (plan_id, position);
