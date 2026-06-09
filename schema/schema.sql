-- Sanitized PostgreSQL schema for the voice-driven inventory case.
-- Derived from the actual workflow queries. PostgreSQL is the single source of
-- truth: all calculations and all threshold decisions are based on these tables.
-- The Notion board is only a read-only mirror (see notion_showcase.md).

CREATE SCHEMA IF NOT EXISTS portfolio_demo;

-- Current state of each consumable (the catalog + live stock).
CREATE TABLE portfolio_demo.materials (
    id             SERIAL        PRIMARY KEY,
    name           TEXT          NOT NULL,
    unit           TEXT          NOT NULL,                 -- spool, liter, piece, ...
    current_stock  NUMERIC(12,2) NOT NULL DEFAULT 0,
    threshold      NUMERIC(12,2) NOT NULL DEFAULT 0,       -- early-warning level
    notion_page_id TEXT,                                   -- linked row on the Notion board
    last_alert_at  TIMESTAMPTZ,                            -- anti-spam guard for the Watcher
    updated_at     TIMESTAMPTZ   DEFAULT NOW()
);

-- Append-only history of every reported change.
CREATE TABLE portfolio_demo.consumption_log (
    id               SERIAL        PRIMARY KEY,
    material_id      INTEGER       REFERENCES portfolio_demo.materials(id),
    quantity         NUMERIC(12,2) NOT NULL,
    mode             TEXT          NOT NULL,               -- 'consumed' | 'remaining'
    reported_by      TEXT,                                 -- Telegram username
    voice_transcript TEXT,                                 -- original speech-to-text result
    created_at       TIMESTAMPTZ   DEFAULT NOW()
);

-- Watcher select: items at or below threshold, with a 1-hour anti-spam window.
-- SELECT id, name, unit, current_stock, threshold
-- FROM portfolio_demo.materials
-- WHERE current_stock <= threshold
--   AND (last_alert_at IS NULL OR last_alert_at < NOW() - INTERVAL '1 hour')
-- ORDER BY (current_stock::float / NULLIF(threshold, 0)) ASC;
