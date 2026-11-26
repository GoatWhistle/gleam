-- migrate:up
ALTER TABLE messages ADD COLUMN ticket jsonb;

-- migrate:down
ALTER TABLE messages DROP COLUMN ticket;
