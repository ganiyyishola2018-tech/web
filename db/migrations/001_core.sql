-- IDENTRA core schema.
-- device_status (what has been reported) and ownership_status (who has proven
-- ownership) are deliberately independent columns. Nothing may infer one from the other.

create type ownership_status as enum ('unverified','pending','verified','rejected','disputed');
create type device_status as enum ('clear','reported_lost','reported_stolen','under_investigation','recovered');
create type identification_method as enum ('manufacturer','alternative');
create type identifier_kind as enum ('imei','serial','manufacturer_id','other');
create type report_status as enum ('submitted','under_review','confirmed','disputed','recovered','closed');
create type case_status as enum ('pending','more_info','approved','rejected','withdrawn');
create type transfer_status as enum ('pending','accepted','declined','cancelled','expired');
create type contact_status as enum ('pending','accepted','rejected','closed');
create type dispute_status as enum ('open','investigating','resolved','dismissed');
create type staff_role as enum ('super_admin','verifier','investigator','support','auditor');

create function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

-- ───────────────────────────── accounts
create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email) and length(email) <= 254),
  password_hash text not null,
  email_verified_at timestamptz,
  phone_enc text,
  phone_last4 text,
  phone_verified_at timestamptz,
  status text not null default 'active' check (status in ('active','suspended','deleted')),
  suspended_reason text,
  deletion_requested_at timestamptz,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index users_email_key on users (email);
create trigger users_touch before update on users for each row execute function set_updated_at();

create table user_profiles (
  user_id uuid primary key references users(id) on delete cascade,
  full_name text not null check (length(full_name) between 1 and 120),
  country text check (country is null or length(country) <= 80),
  theme text not null default 'light' check (theme in ('light','dark','system')),
  onboarded_at timestamptz,
  updated_at timestamptz not null default now()
);
create trigger profiles_touch before update on user_profiles for each row execute function set_updated_at();

create table sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash bytea not null unique,
  user_agent text,
  ip_hash text,
  mfa_at timestamptz,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index sessions_user on sessions (user_id);

create table auth_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  purpose text not null check (purpose in ('verify_email','reset_password','verify_phone')),
  token_hash bytea not null,
  payload_enc text,
  attempts int not null default 0,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index auth_tokens_lookup on auth_tokens (user_id, purpose, created_at desc);

create table admin_users (
  user_id uuid primary key references users(id) on delete restrict,
  role staff_role not null,
  active boolean not null default true,
  totp_secret_enc text,
  totp_confirmed_at timestamptz,
  totp_last_step bigint,
  granted_by uuid references users(id),
  created_at timestamptz not null default now()
);

-- ───────────────────────────── devices
create table device_categories (
  slug text primary key,
  name text not null,
  icon text not null,
  hint text not null default '',
  suggested_identifier identifier_kind,
  sort int not null default 100,
  active boolean not null default true
);

create table devices (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique check (reference ~ '^IDT-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$'),
  category_slug text not null references device_categories(slug),
  current_owner_id uuid not null references users(id) on delete restrict,
  name text not null check (length(name) between 1 and 80),
  brand text not null check (length(brand) between 1 and 60),
  model text not null check (length(model) between 1 and 80),
  colour text check (length(colour) <= 40),
  purchase_date date,
  details text check (length(details) <= 2000),
  distinctive_marks text check (length(distinctive_marks) <= 2000),
  identification identification_method not null,
  device_status device_status not null default 'clear',
  ownership_status ownership_status not null default 'unverified',
  archived_at timestamptz,
  is_sample boolean not null default false,
  client_request_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (current_owner_id, client_request_id)
);
create index devices_owner on devices (current_owner_id) where archived_at is null;
create index devices_status on devices (device_status);
create index devices_created on devices (created_at desc);
create trigger devices_touch before update on devices for each row execute function set_updated_at();

-- Raw identifiers are never stored in clear text.
--   lookup_hash : keyed HMAC, for exact match
--   value_enc   : AES-256-GCM, for the owner and authorised reviewers
-- An IMEI is globally unique; a serial number is unique only per manufacturer, so
-- uniqueness includes brand_scope ('' for IMEI).
create table device_identifiers (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references devices(id) on delete cascade,
  kind identifier_kind not null,
  label text check (length(label) <= 40),
  lookup_hash bytea not null,
  brand_scope text not null default '',
  value_enc text not null,
  last4 text not null,
  created_at timestamptz not null default now()
);
create unique index device_identifiers_unique on device_identifiers (kind, lookup_hash, brand_scope);
create index device_identifiers_lookup on device_identifiers (lookup_hash);
create index device_identifiers_device on device_identifiers (device_id);

create table registration_drafts (
  user_id uuid primary key references users(id) on delete cascade,
  data_enc text not null,
  step int not null default 1,
  updated_at timestamptz not null default now()
);

-- ───────────────────────────── private files
create table files (
  id uuid primary key default gen_random_uuid(),
  uploader_id uuid not null references users(id) on delete restrict,
  storage_key text not null unique,
  original_name text not null,
  mime text not null check (mime in ('image/jpeg','image/png','image/webp','application/pdf')),
  bytes int not null check (bytes > 0),
  sha256 text not null,
  created_at timestamptz not null default now()
);
create index files_uploader on files (uploader_id);

create table device_photos (
  device_id uuid not null references devices(id) on delete cascade,
  file_id uuid not null references files(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (device_id, file_id)
);

-- ───────────────────────────── ownership
create table ownership_records (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references devices(id) on delete cascade,
  user_id uuid not null references users(id) on delete restrict,
  basis text not null check (basis in ('registration','transfer','dispute_resolution')),
  verified_at timestamptz,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  check (ended_at is null or ended_at >= started_at)
);
create unique index ownership_one_current on ownership_records (device_id) where ended_at is null;
create index ownership_user on ownership_records (user_id);

create table dealers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references users(id) on delete restrict,
  business_name text not null check (length(business_name) between 2 and 120),
  registration_no text,
  city text,
  status text not null default 'pending' check (status in ('pending','authorized','rejected','suspended')),
  decided_by uuid references users(id),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create table ownership_verifications (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  device_id uuid not null references devices(id) on delete cascade,
  user_id uuid not null references users(id) on delete restrict,
  method text not null check (method in ('receipt','dealer','other')),
  statement text check (length(statement) <= 2000),
  dealer_id uuid references dealers(id),
  dealer_decision text check (dealer_decision in ('confirmed','declined')),
  dealer_note text,
  dealer_decided_at timestamptz,
  status case_status not null default 'pending',
  assigned_to uuid references users(id),
  decided_by uuid references users(id),
  decision_note text,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (method <> 'dealer' or dealer_id is not null)
);
create unique index verification_one_open on ownership_verifications (device_id) where status in ('pending','more_info');
create index verification_queue on ownership_verifications (status, created_at);
create trigger verifications_touch before update on ownership_verifications for each row execute function set_updated_at();

create table ownership_evidence (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references devices(id) on delete cascade,
  verification_id uuid references ownership_verifications(id) on delete set null,
  file_id uuid not null references files(id) on delete restrict,
  kind text not null check (kind in ('receipt','invoice','warranty','other')),
  created_at timestamptz not null default now(),
  unique (device_id, file_id)
);
create index evidence_verification on ownership_evidence (verification_id);

-- ───────────────────────────── reports
create table device_reports (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  device_id uuid not null references devices(id) on delete cascade,
  reporter_id uuid not null references users(id) on delete restrict,
  kind text not null check (kind in ('lost','stolen')),
  incident_date date not null,
  location text not null check (length(location) between 2 and 160),
  description text not null check (length(description) between 10 and 4000),
  police_reference text check (length(police_reference) <= 80),
  status report_status not null default 'submitted',
  reviewed boolean not null default false,
  assigned_to uuid references users(id),
  decided_by uuid references users(id),
  closed_reason text check (closed_reason in ('withdrawn_by_owner','not_upheld','resolved','ownership_changed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index report_one_active on device_reports (device_id)
  where status in ('submitted','under_review','confirmed','disputed');
create index reports_queue on device_reports (status, created_at);
create index reports_reporter on device_reports (reporter_id);
create trigger reports_touch before update on device_reports for each row execute function set_updated_at();

create table report_evidence (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references device_reports(id) on delete cascade,
  file_id uuid not null references files(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (report_id, file_id)
);

create table report_events (
  id bigint generated always as identity primary key,
  report_id uuid not null references device_reports(id) on delete cascade,
  status report_status not null,
  note text,
  by_staff boolean not null default false,
  created_at timestamptz not null default now()
);
create index report_events_report on report_events (report_id, id);

-- ───────────────────────────── transfers
create table ownership_transfers (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references devices(id) on delete cascade,
  from_user_id uuid not null references users(id) on delete restrict,
  to_email text not null check (to_email = lower(to_email)),
  to_user_id uuid references users(id) on delete restrict,
  note text check (length(note) <= 500),
  status transfer_status not null default 'pending',
  carried_verification boolean,
  expires_at timestamptz not null default now() + interval '7 days',
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index transfer_one_pending on ownership_transfers (device_id) where status = 'pending';
create index transfers_to on ownership_transfers (to_email, status);

-- ───────────────────────────── recovery contact and messages
create table contact_requests (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references devices(id) on delete cascade,
  report_id uuid references device_reports(id) on delete set null,
  requester_id uuid not null references users(id) on delete restrict,
  owner_id uuid not null references users(id) on delete restrict,
  reason text not null check (reason in ('found','offered_for_sale','other')),
  message text not null check (length(message) between 10 and 1000),
  status contact_status not null default 'pending',
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requester_id <> owner_id)
);
create unique index contact_one_open on contact_requests (device_id, requester_id) where status in ('pending','accepted');
create index contact_owner on contact_requests (owner_id, status);
create index contact_requester on contact_requests (requester_id);
create trigger contact_touch before update on contact_requests for each row execute function set_updated_at();

create table messages (
  id bigint generated always as identity primary key,
  contact_request_id uuid not null references contact_requests(id) on delete cascade,
  sender_id uuid not null references users(id) on delete restrict,
  body text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index messages_thread on messages (contact_request_id, id);

create table abuse_reports (
  id uuid primary key default gen_random_uuid(),
  contact_request_id uuid not null references contact_requests(id) on delete cascade,
  reporter_id uuid not null references users(id) on delete restrict,
  subject_id uuid not null references users(id) on delete restrict,
  reason text not null check (reason in ('harassment','extortion','scam','impersonation','other')),
  details text check (length(details) <= 1000),
  status text not null default 'open' check (status in ('open','actioned','dismissed')),
  decided_by uuid references users(id),
  decision_note text,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  unique (contact_request_id, reporter_id)
);

-- ───────────────────────────── disputes and appeals
create table disputes (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  device_id uuid not null references devices(id) on delete cascade,
  claimant_id uuid not null references users(id) on delete restrict,
  respondent_id uuid not null references users(id) on delete restrict,
  kind text not null check (kind in ('ownership','duplicate_identifier','false_report')),
  statement text not null check (length(statement) between 20 and 4000),
  status dispute_status not null default 'open',
  prior_ownership_status ownership_status,
  prior_device_status device_status,
  outcome text check (outcome in ('upheld_current','reassigned','report_removed','inconclusive','dismissed')),
  assigned_to uuid references users(id),
  decided_by uuid references users(id),
  decision_note text,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (claimant_id <> respondent_id)
);
create unique index dispute_one_per_claimant on disputes (device_id, claimant_id) where status in ('open','investigating');
create unique index dispute_one_investigating on disputes (device_id) where status = 'investigating';
create trigger disputes_touch before update on disputes for each row execute function set_updated_at();

create table dispute_evidence (
  dispute_id uuid not null references disputes(id) on delete cascade,
  file_id uuid not null references files(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (dispute_id, file_id)
);

create table appeals (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid not null references users(id) on delete restrict,
  verification_id uuid references ownership_verifications(id) on delete cascade,
  report_id uuid references device_reports(id) on delete cascade,
  reason text not null check (length(reason) between 20 and 4000),
  original_decider uuid references users(id),
  assigned_to uuid references users(id),
  status text not null default 'open' check (status in ('open','granted','denied')),
  decided_by uuid references users(id),
  decision_note text,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  check (num_nonnulls(verification_id, report_id) = 1),
  -- An appeal is never decided by the person who made the original decision.
  check (decided_by is null or decided_by is distinct from original_decider)
);
create unique index appeal_one_verification on appeals (verification_id);
create unique index appeal_one_report on appeals (report_id);

-- ───────────────────────────── notifications
create table notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references users(id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null,
  href text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user on notifications (user_id, id desc);

create table push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- Transactional outbox: written in the same transaction as the change it announces.
create table outbox (
  id bigint generated always as identity primary key,
  channel text not null check (channel in ('email','push','sms')),
  user_id uuid references users(id) on delete cascade,
  payload_enc text not null,
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
create index outbox_due on outbox (next_attempt_at) where sent_at is null;

-- ───────────────────────────── staff review trail
create table admin_reviews (
  id bigint generated always as identity primary key,
  staff_id uuid not null references users(id) on delete restrict,
  subject_type text not null,
  subject_id uuid not null,
  action text not null,
  note text,
  created_at timestamptz not null default now()
);
create index admin_reviews_subject on admin_reviews (subject_type, subject_id, id);

-- ───────────────────────────── rate limiting
create table rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits int not null default 1,
  primary key (bucket, window_start)
);

create table verification_searches (
  id bigint generated always as identity primary key,
  method text not null,
  matched boolean not null,
  created_at timestamptz not null default now()
);
create index searches_created on verification_searches (created_at);

-- ───────────────────────────── tamper-evident audit log
create table audit_logs (
  id bigint primary key,
  occurred_at timestamptz not null,
  actor_id uuid,
  actor_kind text not null check (actor_kind in ('user','staff','system','anonymous')),
  action text not null,
  subject_type text,
  subject_id text,
  data jsonb not null default '{}',
  prev_hash bytea not null,
  hash bytea not null
);
create index audit_subject on audit_logs (subject_type, subject_id, id desc);
create index audit_actor on audit_logs (actor_id, id desc);

create function audit_digest(p_prev bytea, l audit_logs) returns bytea language sql immutable as $$
  select sha256(p_prev || convert_to(jsonb_build_array(
    l.id, extract(epoch from l.occurred_at), l.actor_id, l.actor_kind, l.action,
    l.subject_type, l.subject_id, l.data)::text, 'UTF8'))
$$;

create function audit_chain() returns trigger language plpgsql as $$
declare last record;
begin
  perform pg_advisory_xact_lock(727001);          -- one writer extends the chain at a time
  select id, hash into last from audit_logs order by id desc limit 1;
  new.id := coalesce(last.id, 0) + 1;
  new.occurred_at := clock_timestamp();
  new.prev_hash := coalesce(last.hash, '\x00'::bytea);
  new.hash := audit_digest(new.prev_hash, new);
  return new;
end $$;
create trigger audit_chain before insert on audit_logs for each row execute function audit_chain();

create function forbid_change() returns trigger language plpgsql as $$
begin raise exception '% is append-only', tg_table_name using errcode = '42501'; end $$;
create trigger audit_append_only before update or delete on audit_logs for each row execute function forbid_change();
create trigger audit_no_truncate before truncate on audit_logs for each statement execute function forbid_change();
create trigger reviews_append_only before update or delete on admin_reviews for each row execute function forbid_change();

-- Returns the first broken row, or null when the chain is intact.
create function audit_verify() returns bigint language sql stable as $$
  select min(id) from (
    select l.id, l.hash, l.prev_hash, audit_digest(l.prev_hash, l) as expect,
           lag(l.hash) over (order by l.id) as before, lag(l.id) over (order by l.id) as before_id
    from audit_logs l) x
  where hash <> expect
     or prev_hash <> coalesce(before, '\x00'::bytea)
     or id <> coalesce(before_id, 0) + 1
$$;

-- ───────────────────────────── cross-row integrity, enforced below the application
-- A device's owner and its open ownership record must agree at commit.
create function check_owner_consistency() returns trigger language plpgsql as $$
declare d uuid; ok boolean;
begin
  if tg_table_name = 'devices' then d := new.id; else d := new.device_id; end if;
  select exists (select 1 from devices v join ownership_records o
      on o.device_id = v.id and o.ended_at is null and o.user_id = v.current_owner_id
      where v.id = d) or not exists (select 1 from devices where id = d) into ok;
  if not ok then raise exception 'device % has no matching current ownership record', d using errcode = '23514'; end if;
  return null;
end $$;
create constraint trigger devices_owner_consistent after insert or update of current_owner_id on devices
  deferrable initially deferred for each row execute function check_owner_consistency();
create constraint trigger ownership_consistent after insert or update on ownership_records
  deferrable initially deferred for each row execute function check_owner_consistency();

-- A transfer can never be opened or completed on a reported or disputed device.
create function guard_transfer() returns trigger language plpgsql as $$
begin
  if new.status in ('pending','accepted') and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    if exists (select 1 from device_reports where device_id = new.device_id
               and status in ('submitted','under_review','confirmed','disputed')) then
      raise exception 'transfer blocked: active report' using errcode = 'P0001';
    end if;
    if exists (select 1 from disputes where device_id = new.device_id and status in ('open','investigating')) then
      raise exception 'transfer blocked: open dispute' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
create trigger transfers_guard before insert or update on ownership_transfers for each row execute function guard_transfer();

-- ───────────────────────────── row level security
-- The server connects as the table owner and does its own authorisation. Turning RLS on with
-- no policies means that on a hosted Postgres with a public data API (such as Supabase),
-- the anon and authenticated roles can read nothing.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

insert into device_categories (slug, name, icon, hint, suggested_identifier, sort) values
 ('smartphone','Smartphone','smartphone','Dial *#06# to see the IMEI. Phones with two SIMs have two.','imei',10),
 ('tablet','Tablet','tablet','Look in Settings, then About. Cellular tablets also have an IMEI.','serial',20),
 ('laptop','Laptop','laptop','Printed on the underside, or shown in system information.','serial',30),
 ('desktop','Desktop computer','monitor','On a label at the back or side of the case.','serial',40),
 ('smartwatch','Smartwatch','watch','In the watch settings, or engraved on the back.','serial',50),
 ('camera','Camera','camera','Usually on the base plate, near the tripod mount.','serial',60),
 ('console','Gaming console','gamepad','On a sticker at the back or underside.','serial',70),
 ('television','Television','tv','On a label at the back, or in Settings, then About.','serial',80),
 ('audio','Headphones and audio','headphones','Inside the headband, or on the charging case.','serial',90),
 ('accessory','Electronic accessory','plug','On the product label, if it has one.','serial',100),
 ('other','Other property','package','Any unique number, or describe what makes it distinctive.','other',110);
