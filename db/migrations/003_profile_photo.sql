-- A person's own profile photo. Only they can open it. Deleting the file clears it.
alter table user_profiles add column avatar_file_id uuid references files(id) on delete set null;
create index profiles_avatar on user_profiles (avatar_file_id) where avatar_file_id is not null;
