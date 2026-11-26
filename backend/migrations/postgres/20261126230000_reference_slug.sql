-- migrate:up
UPDATE ticket_drafts AS d
SET "references" = (
    SELECT jsonb_agg(r || jsonb_build_object('slug', m.slug) ORDER BY ordinality)
    FROM jsonb_array_elements(d."references") WITH ORDINALITY AS e (r, ordinality)
    LEFT JOIN manuals AS m ON m.designation = r ->> 'manual'
)
WHERE EXISTS (
    SELECT 1 FROM jsonb_array_elements(d."references") AS r WHERE NOT r ? 'slug'
);

ALTER TABLE ticket_drafts ADD CONSTRAINT ticket_drafts_references_slug CHECK (
    NOT jsonb_path_exists("references", '$[*] ? (!exists(@.slug) || @.slug.type() != "string")')
);

-- migrate:down
ALTER TABLE ticket_drafts DROP CONSTRAINT ticket_drafts_references_slug;
UPDATE ticket_drafts AS d
SET "references" = (
    SELECT jsonb_agg(r - 'slug' ORDER BY ordinality)
    FROM jsonb_array_elements(d."references") WITH ORDINALITY AS e (r, ordinality)
);
