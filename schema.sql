-- schema.sql: draft database design for the job tracker

CREATE TABLE IF NOT EXISTS applications (
    id INTEGER PRIMARY KEY,
    company TEXT NOT NULL,
    role TEXT NOT NULL,
    applied_on TEXT NOT NULL,
    follow_up TEXT,
    status TEXT NOT NULL CHECK (status IN ('Applied', 'Interviewing', 'Offer', 'Rejected')),
    notes TEXT
);

CREATE TABLE IF NOT EXISTS tags (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS application_tags (
    application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (application_id, tag_id)
);
CREATE INDEX IF NOT EXISTS idx_application_tags_tag_id
ON application_tags(tag_id);