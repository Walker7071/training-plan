CREATE TABLE users (
    id            BIGSERIAL PRIMARY KEY,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    display_name  VARCHAR(100) NOT NULL,
    role          VARCHAR(20)  NOT NULL,
    enabled       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE refresh_tokens (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash VARCHAR(64)  NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ  NOT NULL,
    revoked    BOOLEAN      NOT NULL DEFAULT FALSE
);
CREATE INDEX idx_refresh_user ON refresh_tokens (user_id);

CREATE TABLE muscles (
    id         BIGSERIAL PRIMARY KEY,
    code       VARCHAR(50)  NOT NULL UNIQUE,
    name_pl    VARCHAR(100) NOT NULL,
    name_en    VARCHAR(100) NOT NULL,
    region     VARCHAR(20)  NOT NULL,
    sort_order INT          NOT NULL DEFAULT 0
);

CREATE TABLE exercises (
    id               BIGSERIAL PRIMARY KEY,
    name             VARCHAR(150) NOT NULL,
    description      TEXT,
    instructions     TEXT,
    equipment        VARCHAR(30)  NOT NULL,
    difficulty       VARCHAR(20)  NOT NULL,
    category         VARCHAR(20)  NOT NULL,
    status           VARCHAR(20)  NOT NULL,
    rejection_reason VARCHAR(500),
    created_by       BIGINT REFERENCES users (id) ON DELETE SET NULL,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_exercises_status ON exercises (status);
CREATE INDEX idx_exercises_name ON exercises (lower(name));

CREATE TABLE exercise_muscles (
    id          BIGSERIAL PRIMARY KEY,
    exercise_id BIGINT      NOT NULL REFERENCES exercises (id) ON DELETE CASCADE,
    muscle_id   BIGINT      NOT NULL REFERENCES muscles (id),
    role        VARCHAR(20) NOT NULL,
    UNIQUE (exercise_id, muscle_id)
);
CREATE INDEX idx_exmuscle_muscle ON exercise_muscles (muscle_id);

CREATE TABLE training_plans (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(120) NOT NULL,
    description TEXT,
    owner_id    BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_by  BIGINT       REFERENCES users (id) ON DELETE SET NULL,
    share_token VARCHAR(40) UNIQUE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_plans_owner ON training_plans (owner_id);

CREATE TABLE training_days (
    id       BIGSERIAL PRIMARY KEY,
    plan_id  BIGINT       NOT NULL REFERENCES training_plans (id) ON DELETE CASCADE,
    name     VARCHAR(100) NOT NULL,
    position INT          NOT NULL,
    notes    TEXT
);
CREATE INDEX idx_days_plan ON training_days (plan_id);

CREATE TABLE day_exercises (
    id             BIGSERIAL PRIMARY KEY,
    day_id         BIGINT   NOT NULL REFERENCES training_days (id) ON DELETE CASCADE,
    exercise_id    BIGINT   NOT NULL REFERENCES exercises (id),
    position       INT      NOT NULL,
    sets           INT      NOT NULL,
    reps_min       INT      NOT NULL,
    reps_max       INT      NOT NULL,
    rest_seconds   INT,
    target_weight  NUMERIC(7, 2),
    target_rpe     NUMERIC(3, 1),
    superset_group INT,
    notes          VARCHAR(500)
);
CREATE INDEX idx_dayex_day ON day_exercises (day_id);
CREATE INDEX idx_dayex_exercise ON day_exercises (exercise_id);

CREATE TABLE trainer_clients (
    id         BIGSERIAL PRIMARY KEY,
    trainer_id BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    client_id  BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    status     VARCHAR(20) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (trainer_id, client_id)
);

CREATE TABLE workout_sessions (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    plan_id     BIGINT REFERENCES training_plans (id) ON DELETE SET NULL,
    day_name    VARCHAR(100),
    started_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    finished_at TIMESTAMPTZ,
    notes       TEXT
);
CREATE INDEX idx_sessions_user ON workout_sessions (user_id, started_at DESC);

CREATE TABLE workout_sets (
    id                BIGSERIAL PRIMARY KEY,
    session_id        BIGINT  NOT NULL REFERENCES workout_sessions (id) ON DELETE CASCADE,
    exercise_id       BIGINT  NOT NULL REFERENCES exercises (id),
    exercise_position INT     NOT NULL,
    set_number        INT     NOT NULL,
    planned_reps      INT,
    reps              INT,
    weight            NUMERIC(7, 2),
    rpe               NUMERIC(3, 1),
    completed         BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX idx_sets_session ON workout_sets (session_id);
CREATE INDEX idx_sets_exercise ON workout_sets (exercise_id);

CREATE TABLE body_measurements (
    id               BIGSERIAL PRIMARY KEY,
    user_id          BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    measured_on      DATE   NOT NULL,
    weight_kg        NUMERIC(5, 2),
    body_fat_percent NUMERIC(4, 1),
    chest_cm         NUMERIC(5, 1),
    waist_cm         NUMERIC(5, 1),
    hips_cm          NUMERIC(5, 1),
    biceps_cm        NUMERIC(5, 1),
    thigh_cm         NUMERIC(5, 1)
);
CREATE INDEX idx_meas_user ON body_measurements (user_id, measured_on DESC);
