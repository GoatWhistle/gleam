-- migrate:up
ALTER TABLE passages ADD COLUMN figure boolean NOT NULL DEFAULT false;

-- migrate:down
ALTER TABLE passages DROP COLUMN figure;
