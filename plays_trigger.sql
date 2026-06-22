-- =====================================================
-- SOUNDCLASH ARENA — PLAYS COUNT TRIGGER
-- Run this script in the Supabase SQL Editor
-- =====================================================

-- 1. Create the function that increments the plays_count on the track
CREATE OR REPLACE FUNCTION public.increment_plays_count()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  -- Increment plays on the specific track
  UPDATE public.tracks 
  SET plays_count = plays_count + 1 
  WHERE id = NEW.track_id;
  
  -- Increment total plays for the artist profile
  UPDATE public.profiles 
  SET total_plays = total_plays + 1 
  WHERE id = (SELECT user_id FROM public.tracks WHERE id = NEW.track_id);
  
  RETURN NEW;
END;
$$;

-- 2. Attach the trigger to the play_history table
DROP TRIGGER IF EXISTS trg_increment_plays_count ON public.play_history;
CREATE TRIGGER trg_increment_plays_count
AFTER INSERT ON public.play_history
FOR EACH ROW EXECUTE FUNCTION public.increment_plays_count();

-- Done!
