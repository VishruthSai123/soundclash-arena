-- 1. Enable pg_cron for automated background jobs
create extension if not exists pg_cron schema extensions;

-- 2. Create the battle resolution function
create or replace function resolve_expired_battles()
returns void
language plpgsql
security definer
as $$
declare
  b record;
begin
  -- Loop through all live battles that have passed their ends_at time
  for b in select * from public.battles where status = 'live' and ends_at <= now() loop
    
    -- Update the status to 'ended'
    update public.battles set status = 'ended' where id = b.id;

    -- Update stats based on who won
    if b.votes_challenger > b.votes_opponent then
      -- Challenger wins
      update public.profiles set 
        battles_won = battles_won + 1,
        total_votes_received = total_votes_received + b.votes_challenger
      where id = b.challenger_id;

      update public.profiles set 
        battles_lost = battles_lost + 1,
        total_votes_received = total_votes_received + b.votes_opponent
      where id = b.opponent_id;
      
    elsif b.votes_opponent > b.votes_challenger then
      -- Opponent wins
      update public.profiles set 
        battles_won = battles_won + 1,
        total_votes_received = total_votes_received + b.votes_opponent
      where id = b.opponent_id;

      update public.profiles set 
        battles_lost = battles_lost + 1,
        total_votes_received = total_votes_received + b.votes_challenger
      where id = b.challenger_id;
      
    else
      -- Tie (both get votes, neither gets a win/loss)
      update public.profiles set total_votes_received = total_votes_received + b.votes_challenger where id = b.challenger_id;
      update public.profiles set total_votes_received = total_votes_received + b.votes_opponent where id = b.opponent_id;
    end if;

    -- Create notifications for both participants that the battle ended
    insert into public.notifications (user_id, actor_id, type, battle_id, read)
    values 
      (b.challenger_id, b.opponent_id, 'battle_ended', b.id, false),
      (b.opponent_id, b.challenger_id, 'battle_ended', b.id, false);
      
  end loop;
end;
$$;

-- 3. Schedule the battle resolution to run every minute
select cron.schedule('resolve-battles', '* * * * *', 'select resolve_expired_battles()');

-- 4. Create Performance Indexes for Scalability
create index if not exists idx_tracks_plays_count on public.tracks (plays_count desc);
create index if not exists idx_tracks_created_at on public.tracks (created_at desc);
create index if not exists idx_tracks_is_public on public.tracks (is_public);
create index if not exists idx_battles_status on public.battles (status);
create index if not exists idx_battles_ends_at on public.battles (ends_at);
create index if not exists idx_profiles_followers on public.profiles (followers_count desc);

-- 5. Storage Security: Restrict upload sizes and types via check constraints on the storage.objects table
-- Supabase Storage handles size/MIME types via the Dashboard UI usually, but we can enforce it at the RLS level
create policy "Enforce audio constraints" on storage.objects for insert 
with check (
  bucket_id = 'tracks' 
  and auth.role() = 'authenticated' 
  and (right(name, 4) = '.mp3' or right(name, 4) = '.wav')
);

create policy "Enforce image constraints" on storage.objects for insert 
with check (
  bucket_id in ('covers', 'avatars') 
  and auth.role() = 'authenticated' 
  and (right(name, 4) = '.jpg' or right(name, 4) = '.png' or right(name, 5) = '.jpeg')
);
