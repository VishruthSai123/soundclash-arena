-- Storage Buckets Setup
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('covers', 'covers', true) on conflict (id) do nothing;

create policy "Avatars are publicly accessible." on storage.objects for select using (bucket_id = 'avatars');
create policy "Anyone can upload an avatar." on storage.objects for insert with check (bucket_id = 'avatars' and auth.role() = 'authenticated');
create policy "Users can update their own avatars." on storage.objects for update with check (bucket_id = 'avatars' and auth.uid() = owner);

create policy "Covers are publicly accessible." on storage.objects for select using (bucket_id = 'covers');
create policy "Anyone can upload a cover." on storage.objects for insert with check (bucket_id = 'covers' and auth.role() = 'authenticated');
create policy "Users can update their own covers." on storage.objects for update with check (bucket_id = 'covers' and auth.uid() = owner);

-- RPC for secure account deletion
create or replace function delete_user_account()
returns void
language plpgsql
security definer
as $$
declare
  uid uuid;
begin
  uid := auth.uid();
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  -- Delete all user data in public schema
  delete from public.likes where user_id = uid;
  delete from public.reposts where user_id = uid;
  delete from public.comments where user_id = uid;
  delete from public.follows where follower_id = uid or following_id = uid;
  delete from public.notifications where user_id = uid or actor_id = uid;
  delete from public.battle_votes where user_id = uid;
  delete from public.battles where challenger_id = uid or opponent_id = uid;
  delete from public.tracks where user_id = uid;
  delete from public.profiles where id = uid;

  -- Delete from auth.users (this requires security definer bypass, works in Supabase)
  delete from auth.users where id = uid;
end;
$$;
