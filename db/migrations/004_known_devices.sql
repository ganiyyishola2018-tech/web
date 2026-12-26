-- Phones and browsers a person has already proved with an emailed code. Signing in anywhere else asks for one.
create table known_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash bytea not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  expires_at timestamptz not null,
  unique (user_id, token_hash)
);
alter table known_devices enable row level security;
alter table sessions add column device_id uuid references known_devices(id) on delete set null;
create index sessions_device on sessions (device_id) where device_id is not null;
-- Ties a sign-in code to the one browser that gave the right password.
alter table auth_tokens add column challenge_hash bytea;
create index auth_tokens_challenge on auth_tokens (challenge_hash) where challenge_hash is not null;
alter table auth_tokens drop constraint auth_tokens_purpose_check;
alter table auth_tokens add constraint auth_tokens_purpose_check check (purpose in ('verify_email','reset_password','verify_phone','sign_in'));
