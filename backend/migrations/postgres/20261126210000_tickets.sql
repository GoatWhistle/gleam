-- migrate:up
CREATE TABLE ticket_drafts (
    id uuid PRIMARY KEY,
    vehicle_id text NOT NULL REFERENCES vehicles (vehicle_id),
    session_id text NOT NULL REFERENCES checks (session_id),
    anomaly_type text NOT NULL REFERENCES fault_types (code),
    conclusion text NOT NULL CHECK (conclusion <> ''),
    urgency text NOT NULL CHECK (urgency IN ('low', 'medium', 'high')),
    urgency_reasons jsonb NOT NULL,
    operations jsonb NOT NULL CHECK (jsonb_array_length(operations) > 0),
    spare_parts jsonb NOT NULL,
    "references" jsonb NOT NULL CHECK (jsonb_array_length("references") > 0),
    created_at timestamptz NOT NULL
);

CREATE INDEX ticket_drafts_vehicle_time_idx ON ticket_drafts (vehicle_id, created_at, id);

CREATE TABLE tickets (
    id uuid PRIMARY KEY,
    draft_id uuid NOT NULL REFERENCES ticket_drafts (id),
    ticket_id text NOT NULL,
    vehicle_id text NOT NULL REFERENCES vehicles (vehicle_id),
    session_id text NOT NULL REFERENCES checks (session_id),
    created_at timestamptz NOT NULL,
    CONSTRAINT tickets_draft_key UNIQUE (draft_id)
);

CREATE INDEX tickets_vehicle_time_idx ON tickets (vehicle_id, created_at, id);

-- migrate:down
DROP TABLE tickets;
DROP TABLE ticket_drafts;
