-- =====================================================
-- SOUNDCLASH ARENA — AUTOMATION SCRIPT
-- =====================================================

-- 1. Create function to resolve expired pending battles (48h timeout)
CREATE OR REPLACE FUNCTION public.resolve_pending_battles()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  -- Mark as expired if pending for more than 48 hours
  UPDATE public.battles 
  SET status = 'expired'
  WHERE status = 'pending' AND created_at <= now() - interval '48 hours';
END;
$$;

-- 2. Update resolve_expired_battles() to be robust
CREATE OR REPLACE FUNCTION public.resolve_expired_battles()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  b record;
BEGIN
  FOR b IN SELECT * FROM public.battles WHERE status = 'live' AND ends_at <= now() LOOP
    
    -- Close battle
    UPDATE public.battles SET status = 'ended' WHERE id = b.id;

    IF b.votes_challenger > b.votes_opponent THEN
      -- Challenger wins
      UPDATE public.profiles SET battles_won = COALESCE(battles_won, 0) + 1, total_votes_received = COALESCE(total_votes_received, 0) + b.votes_challenger WHERE id = b.challenger_id;
      UPDATE public.profiles SET battles_lost = COALESCE(battles_lost, 0) + 1, total_votes_received = COALESCE(total_votes_received, 0) + b.votes_opponent WHERE id = b.opponent_id;
      UPDATE public.battles SET winner_id = b.challenger_id WHERE id = b.id;
    ELSIF b.votes_opponent > b.votes_challenger THEN
      -- Opponent wins
      UPDATE public.profiles SET battles_won = COALESCE(battles_won, 0) + 1, total_votes_received = COALESCE(total_votes_received, 0) + b.votes_opponent WHERE id = b.opponent_id;
      UPDATE public.profiles SET battles_lost = COALESCE(battles_lost, 0) + 1, total_votes_received = COALESCE(total_votes_received, 0) + b.votes_challenger WHERE id = b.challenger_id;
      UPDATE public.battles SET winner_id = b.opponent_id WHERE id = b.id;
    ELSE
      -- Tie
      UPDATE public.profiles SET total_votes_received = COALESCE(total_votes_received, 0) + b.votes_challenger WHERE id = b.challenger_id;
      UPDATE public.profiles SET total_votes_received = COALESCE(total_votes_received, 0) + b.votes_opponent WHERE id = b.opponent_id;
    END IF;

    -- Create notifications using valid enum 'battle_result'
    INSERT INTO public.notifications (user_id, actor_id, type, battle_id, read)
    VALUES 
      (b.challenger_id, b.opponent_id, 'battle_result', b.id, false),
      (b.opponent_id, b.challenger_id, 'battle_result', b.id, false);
      
  END LOOP;
END;
$$;

-- 3. Enable pg_cron (if permissions allow)
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- 4. Schedule Jobs
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    -- Resolve live battles every minute
    PERFORM cron.schedule('resolve-live-battles', '* * * * *', 'SELECT public.resolve_expired_battles()');
    -- Resolve pending battles every hour
    PERFORM cron.schedule('resolve-pending-battles', '0 * * * *', 'SELECT public.resolve_pending_battles()');
  END IF;
END $$;
