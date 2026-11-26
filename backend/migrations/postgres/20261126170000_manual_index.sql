-- migrate:up
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE manuals (
    slug text PRIMARY KEY,
    designation text NOT NULL,
    title text NOT NULL,
    engine_family text NOT NULL CHECK (engine_family IN ('yamz-236m2', 'yamz-536', 'zmz-5234', 'zmz-409')),
    pdf text NOT NULL,
    sha256 text NOT NULL,
    pages integer NOT NULL CHECK (pages > 0)
);

CREATE TABLE passages (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug text NOT NULL REFERENCES manuals (slug) ON DELETE CASCADE,
    engine_family text NOT NULL,
    pdf_page integer NOT NULL CHECK (pdf_page > 0),
    ord integer NOT NULL,
    text text NOT NULL,
    ocr boolean NOT NULL,
    tsv tsvector GENERATED ALWAYS AS (to_tsvector('russian', text)) STORED,
    embedding vector(1024) NOT NULL,
    CONSTRAINT passages_position_key UNIQUE (slug, pdf_page, ord)
);

CREATE INDEX passages_family_idx ON passages (engine_family);
CREATE INDEX passages_tsv_idx ON passages USING gin (tsv);
CREATE INDEX passages_embedding_idx ON passages USING hnsw (embedding vector_cosine_ops);

CREATE TABLE index_meta (
    id boolean PRIMARY KEY DEFAULT true CHECK (id),
    embedding_model text NOT NULL,
    dimensions integer NOT NULL,
    passages integer NOT NULL,
    built_at timestamptz NOT NULL
);

-- migrate:down
DROP TABLE index_meta;
DROP TABLE passages;
DROP TABLE manuals;
