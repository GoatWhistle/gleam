-- migrate:up
CREATE TABLE messages (
    id uuid PRIMARY KEY,
    vehicle_id text NOT NULL REFERENCES vehicles (vehicle_id),
    session_id text REFERENCES checks (session_id),
    role text NOT NULL CHECK (role IN ('technician', 'gleam')),
    text text NOT NULL,
    diagnosis jsonb,
    citations jsonb NOT NULL DEFAULT '[]',
    tools jsonb NOT NULL DEFAULT '[]',
    mode text CHECK (mode IN ('deepseek', 'ollama', 'none')),
    created_at timestamptz NOT NULL
);

CREATE INDEX messages_vehicle_time_idx ON messages (vehicle_id, created_at, id);

-- migrate:down
DROP TABLE messages;
