-- migrate:up
CREATE TABLE fault_types (
    code text PRIMARY KEY CHECK (code ~ '^F(0[1-9]|1[0-4])$'),
    title text NOT NULL
);

CREATE TABLE vehicles (
    vehicle_id text PRIMARY KEY,
    garage_no text NOT NULL,
    make text NOT NULL,
    model text,
    vehicle_type text NOT NULL,
    engine_model text NOT NULL,
    engine_family text NOT NULL CHECK (engine_family IN ('yamz-236m2', 'yamz-536', 'zmz-5234', 'zmz-409')),
    fuel text NOT NULL
);

CREATE TABLE checks (
    session_id text PRIMARY KEY,
    vehicle_id text NOT NULL REFERENCES vehicles (vehicle_id),
    checked_at timestamptz NOT NULL
);

CREATE INDEX checks_vehicle_time_idx ON checks (vehicle_id, checked_at);

CREATE TABLE diagnoses (
    session_id text PRIMARY KEY REFERENCES checks (session_id),
    status text NOT NULL CHECK (status IN ('normal', 'anomaly', 'check_failed')),
    anomaly_type text REFERENCES fault_types (code),
    anomaly_title text,
    anomaly_score double precision CHECK (anomaly_score BETWEEN 0 AND 1),
    confidence double precision CHECK (confidence BETWEEN 0 AND 1),
    signal_quality text NOT NULL CHECK (signal_quality IN ('good', 'warning', 'bad')),
    description text NOT NULL,
    model_version text NOT NULL,
    fetched_at timestamptz NOT NULL
);

-- migrate:down
DROP TABLE diagnoses;
DROP TABLE checks;
DROP TABLE vehicles;
DROP TABLE fault_types;
