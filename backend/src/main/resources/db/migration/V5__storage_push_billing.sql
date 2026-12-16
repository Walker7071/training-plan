-- Zdjęcia ćwiczeń (klucz obiektu w magazynie S3/lokalnym)
ALTER TABLE exercises ADD COLUMN image_key VARCHAR(200);

-- Subskrypcje Web Push (jedno urządzenie/przeglądarka = jeden wiersz)
CREATE TABLE push_subscriptions (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    endpoint   VARCHAR(600) NOT NULL UNIQUE,
    p256dh     VARCHAR(200) NOT NULL,
    auth       VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_push_user ON push_subscriptions (user_id);

-- Rozliczenia (Stripe) – plan konta trenera
CREATE TABLE billing_accounts (
    user_id                 BIGINT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    stripe_customer_id      VARCHAR(80) UNIQUE,
    stripe_subscription_id  VARCHAR(80),
    status                  VARCHAR(30) NOT NULL DEFAULT 'none',
    current_period_end      TIMESTAMPTZ,
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);
