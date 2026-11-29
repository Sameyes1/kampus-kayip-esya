-- Kampüs Kayıp Eşya Bildirim Sistemi - ilk şema
-- Tablolar: users, categories, items, handovers

CREATE TABLE users (
    id            SERIAL PRIMARY KEY,
    name          VARCHAR(100) NOT NULL,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role          VARCHAR(10)  NOT NULL DEFAULT 'user'
                  CHECK (role IN ('admin', 'user')),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE categories (
    id   SERIAL PRIMARY KEY,
    name VARCHAR(80) NOT NULL UNIQUE
);

CREATE TABLE items (
    id          SERIAL PRIMARY KEY,
    user_id     INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id INTEGER      NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    type        VARCHAR(10)  NOT NULL CHECK (type IN ('kayip', 'bulundu')),
    title       VARCHAR(150) NOT NULL,
    description TEXT         NOT NULL DEFAULT '',
    location    VARCHAR(150) NOT NULL,
    event_date  DATE         NOT NULL DEFAULT CURRENT_DATE,
    status      VARCHAR(20)  NOT NULL DEFAULT 'acik'
                CHECK (status IN ('acik', 'teslim_edildi')),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE handovers (
    id          SERIAL PRIMARY KEY,
    item_id     INTEGER     NOT NULL UNIQUE REFERENCES items(id) ON DELETE CASCADE,
    receiver_id INTEGER     NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    admin_id    INTEGER     NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    handed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    note        TEXT        NOT NULL DEFAULT ''
);

-- Liste filtreleme ve sıralama için indeksler
CREATE INDEX idx_items_user_id     ON items(user_id);
CREATE INDEX idx_items_category_id ON items(category_id);
CREATE INDEX idx_items_status_type ON items(status, type);
CREATE INDEX idx_items_created_at  ON items(created_at DESC);
