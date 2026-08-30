ALTER TABLE project_approval_policy
    ADD COLUMN revision BIGINT NOT NULL DEFAULT 1,
    ADD CONSTRAINT chk_project_approval_policy_revision CHECK (revision >= 1);

CREATE TABLE project_approval_policy_change (
    id UUID PRIMARY KEY,
    project_id UUID NOT NULL REFERENCES project(id) ON DELETE RESTRICT,
    actor TEXT NOT NULL,
    client_request_id TEXT NOT NULL,
    request_hash TEXT NOT NULL,
    base_revision BIGINT NOT NULL,
    resulting_revision BIGINT NOT NULL,
    before_snapshot JSONB NOT NULL,
    after_snapshot JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_project_approval_policy_change_actor
        CHECK (btrim(actor) <> '' AND length(actor) <= 200
            AND btrim(client_request_id) <> '' AND length(client_request_id) <= 120),
    CONSTRAINT chk_project_approval_policy_change_revision
        CHECK (base_revision >= 1 AND resulting_revision = base_revision + 1),
    UNIQUE (project_id, actor, client_request_id)
);

CREATE INDEX idx_project_approval_policy_change_project_created
    ON project_approval_policy_change(project_id, created_at DESC);

COMMENT ON TABLE project_approval_policy_change IS
    'Immutable actor/idempotency audit for project approval policy changes. Running Attempts retain their existing snapshots.';

CREATE OR REPLACE FUNCTION reject_project_approval_policy_change_mutation() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'project_approval_policy_change is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_project_approval_policy_change_immutable
    BEFORE UPDATE OR DELETE ON project_approval_policy_change
    FOR EACH ROW EXECUTE FUNCTION reject_project_approval_policy_change_mutation();
