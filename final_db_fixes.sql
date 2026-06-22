-- =====================================================
-- SOUNDCLASH ARENA — FINAL MASTER FIXES (Run in Supabase)
-- =====================================================

-- 1. FIX PLAY HISTORY RLS & PERMISSIONS
-- Ensure anonymous and authenticated users can insert plays
GRANT INSERT ON public.play_history TO anon, authenticated;
DROP POLICY IF EXISTS "Anyone can log play" ON public.play_history;
CREATE POLICY "Anyone can log play" ON public.play_history FOR INSERT WITH CHECK (true);

-- 2. CREATE MISSING PLAYS TRIGGER
CREATE OR REPLACE FUNCTION public.increment_plays_count()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  UPDATE public.tracks SET plays_count = plays_count + 1 WHERE id = NEW.track_id;
  UPDATE public.profiles SET total_plays = total_plays + 1 WHERE id = (SELECT user_id FROM public.tracks WHERE id = NEW.track_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_increment_plays_count ON public.play_history;
CREATE TRIGGER trg_increment_plays_count
AFTER INSERT ON public.play_history
FOR EACH ROW EXECUTE FUNCTION public.increment_plays_count();

-- 3. BATTLE NOTIFICATIONS VIA TRIGGERS (Bypasses all RLS issues)
CREATE OR REPLACE FUNCTION public.handle_battle_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  -- When a new battle is created (Pending challenge)
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.notifications (user_id, actor_id, type, battle_id)
    VALUES (NEW.opponent_id, NEW.challenger_id, 'battle_invite', NEW.id);
  
  -- When a battle status changes
  ELSIF TG_OP = 'UPDATE' THEN
    -- Status changed from pending to live (Accepted)
    IF OLD.status = 'pending' AND NEW.status = 'live' THEN
      INSERT INTO public.notifications (user_id, actor_id, type, battle_id)
      VALUES (NEW.challenger_id, NEW.opponent_id, 'battle_accepted', NEW.id);
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_battle_notifications ON public.battles;
CREATE TRIGGER trg_battle_notifications
AFTER INSERT OR UPDATE ON public.battles
FOR EACH ROW EXECUTE FUNCTION public.handle_battle_change();

-- 4. FIX NOTIFICATIONS RLS (Just to be perfectly safe, allow trigger logic to insert)
-- Triggers run as SECURITY DEFINER so they already bypass RLS, but if client tries, it needs this:
DROP POLICY IF EXISTS "System can insert notifications" ON public.notifications;
CREATE POLICY "System can insert notifications" ON public.notifications FOR INSERT WITH CHECK (true);
