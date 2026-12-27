-- Region-specific dashboard demo sites. Existing samples (sample_region null) are the German/EU demos.
-- Plain ADD COLUMN (no IF NOT EXISTS): Node's built-in SQLite rejects IF NOT EXISTS on ADD COLUMN.
-- Each migration runs once, tracked in schema_migrations.
alter table sites add column sample_region text;
alter table workspaces add column us_seeded_at timestamptz;
