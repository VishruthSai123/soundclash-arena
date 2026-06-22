-- =====================================================
-- SOUNDCLASH ARENA — NOTIFICATION & BATTLE FIXES
-- Run this script in the Supabase SQL Editor
-- =====================================================

-- 1. ADD NOTIFICATION CREATION TO FOLLOW TRIGGER
CREATE OR REPLACE FUNCTION public.handle_follow_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.profiles SET followers_count = followers_count + 1 WHERE id = NEW.following_id;
    UPDATE public.profiles SET following_count = following_count + 1 WHERE id = NEW.follower_id;
    
    -- Insert notification
    INSERT INTO public.notifications (user_id, actor_id, type)
    VALUES (NEW.following_id, NEW.follower_id, 'follow');
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.profiles SET followers_count = GREATEST(followers_count - 1, 0) WHERE id = OLD.following_id;
    UPDATE public.profiles SET following_count = GREATEST(following_count - 1, 0) WHERE id = OLD.follower_id;
    
    -- Clean up notification
    DELETE FROM public.notifications WHERE user_id = OLD.following_id AND actor_id = OLD.follower_id AND type = 'follow';
  END IF;
  RETURN NULL;
END; $$;

-- 2. ADD NOTIFICATION CREATION TO LIKE TRIGGER
CREATE OR REPLACE FUNCTION public.handle_like_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE artist_id UUID;
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.tracks SET likes_count = likes_count + 1 WHERE id = NEW.track_id RETURNING user_id INTO artist_id;
    UPDATE public.profiles SET total_likes = total_likes + 1 WHERE id = artist_id;
    
    IF artist_id != NEW.user_id THEN
      INSERT INTO public.notifications (user_id, actor_id, type, track_id)
      VALUES (artist_id, NEW.user_id, 'like', NEW.track_id);
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.tracks SET likes_count = GREATEST(likes_count - 1, 0) WHERE id = OLD.track_id RETURNING user_id INTO artist_id;
    UPDATE public.profiles SET total_likes = GREATEST(total_likes - 1, 0) WHERE id = artist_id;
    
    DELETE FROM public.notifications WHERE user_id = artist_id AND actor_id = OLD.user_id AND type = 'like' AND track_id = OLD.track_id;
  END IF;
  RETURN NULL;
END; $$;

-- 3. ADD NOTIFICATION CREATION TO REPOST TRIGGER
CREATE OR REPLACE FUNCTION public.handle_repost_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE artist_id UUID;
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.tracks SET reposts_count = reposts_count + 1 WHERE id = NEW.track_id RETURNING user_id INTO artist_id;
    
    IF artist_id != NEW.user_id THEN
      INSERT INTO public.notifications (user_id, actor_id, type, track_id)
      VALUES (artist_id, NEW.user_id, 'repost', NEW.track_id);
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.tracks SET reposts_count = GREATEST(reposts_count - 1, 0) WHERE id = OLD.track_id RETURNING user_id INTO artist_id;
    DELETE FROM public.notifications WHERE user_id = artist_id AND actor_id = OLD.user_id AND type = 'repost' AND track_id = OLD.track_id;
  END IF;
  RETURN NULL;
END; $$;

-- 4. ADD NOTIFICATION CREATION TO COMMENT TRIGGER
CREATE OR REPLACE FUNCTION public.handle_comment_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE artist_id UUID;
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.tracks SET comments_count = comments_count + 1 WHERE id = NEW.track_id RETURNING user_id INTO artist_id;
    
    IF artist_id != NEW.user_id THEN
      INSERT INTO public.notifications (user_id, actor_id, type, track_id, comment_id)
      VALUES (artist_id, NEW.user_id, 'comment', NEW.track_id, NEW.id);
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.tracks SET comments_count = GREATEST(comments_count - 1, 0) WHERE id = OLD.track_id;
  END IF;
  RETURN NULL;
END; $$;

-- 5. FIX RESOLVE EXPIRED BATTLES (ENUM MISMATCH: battle_ended -> battle_result)
CREATE OR REPLACE FUNCTION public.resolve_expired_battles()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  b record;
BEGIN
  FOR b IN SELECT * FROM public.battles WHERE status = 'live' AND ends_at <= now() LOOP
    
    UPDATE public.battles SET status = 'ended' WHERE id = b.id;

    IF b.votes_challenger > b.votes_opponent THEN
      UPDATE public.profiles SET battles_won = battles_won + 1, total_votes_received = total_votes_received + b.votes_challenger WHERE id = b.challenger_id;
      UPDATE public.profiles SET battles_lost = battles_lost + 1, total_votes_received = total_votes_received + b.votes_opponent WHERE id = b.opponent_id;
      UPDATE public.battles SET winner_id = (SELECT username FROM public.profiles WHERE id = b.challenger_id) WHERE id = b.id;
    ELSIF b.votes_opponent > b.votes_challenger THEN
      UPDATE public.profiles SET battles_won = battles_won + 1, total_votes_received = total_votes_received + b.votes_opponent WHERE id = b.opponent_id;
      UPDATE public.profiles SET battles_lost = battles_lost + 1, total_votes_received = total_votes_received + b.votes_challenger WHERE id = b.challenger_id;
      UPDATE public.battles SET winner_id = (SELECT username FROM public.profiles WHERE id = b.opponent_id) WHERE id = b.id;
    ELSE
      UPDATE public.profiles SET total_votes_received = total_votes_received + b.votes_challenger WHERE id = b.challenger_id;
      UPDATE public.profiles SET total_votes_received = total_votes_received + b.votes_opponent WHERE id = b.opponent_id;
    END IF;

    -- Create notifications using valid enum 'battle_result'
    INSERT INTO public.notifications (user_id, actor_id, type, battle_id, read)
    VALUES 
      (b.challenger_id, b.opponent_id, 'battle_result', b.id, false),
      (b.opponent_id, b.challenger_id, 'battle_result', b.id, false);
      
  END LOOP;
END;
$$;
