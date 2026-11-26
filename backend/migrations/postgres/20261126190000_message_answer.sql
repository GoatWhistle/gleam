-- migrate:up
ALTER TABLE messages ADD COLUMN answer jsonb;

-- migrate:down
ALTER TABLE messages DROP COLUMN answer;
