-- migrate:up
ALTER TABLE tickets ADD COLUMN urgency text CHECK (urgency IN ('low', 'medium', 'high'));

-- migrate:down
ALTER TABLE tickets DROP COLUMN urgency;
