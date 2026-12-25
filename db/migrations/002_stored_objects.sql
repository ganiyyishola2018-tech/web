-- Evidence for STORAGE_DRIVER=database: hosts without a lasting disk or a bucket.
-- The app encrypts each file before it is written here.
create table stored_objects (
  key text primary key,
  data bytea not null,
  created_at timestamptz not null default now()
);
alter table stored_objects enable row level security;
