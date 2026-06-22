-- =====================================================
-- SOUNDCLASH ARENA — ACCOUNT MANAGEMENT SCRIPT
-- =====================================================

-- 1. Create function to delete user account securely
CREATE OR REPLACE FUNCTION public.delete_user_account()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  uid UUID;
BEGIN
  uid := auth.uid();
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- 1. Delete all tracks by this user (this should cascade if configured, but let's be explicit for storage)
  -- Storage cleanup typically requires an Edge Function, but deleting from the table removes public access.
  DELETE FROM public.tracks WHERE user_id = uid;
  
  -- 2. Delete all comments by this user
  DELETE FROM public.comments WHERE user_id = uid;

  -- 3. Delete all battles involving this user
  DELETE FROM public.battles WHERE challenger_id = uid OR opponent_id = uid;

  -- 4. Delete all notifications sent to or by this user
  DELETE FROM public.notifications WHERE user_id = uid OR actor_id = uid;

  -- 5. Delete all likes/reposts
  DELETE FROM public.likes WHERE user_id = uid;
  DELETE FROM public.reposts WHERE user_id = uid;
  DELETE FROM public.follows WHERE follower_id = uid OR following_id = uid;

  -- 6. Delete the profile itself
  DELETE FROM public.profiles WHERE id = uid;

  -- 7. Delete the user from auth.users (requires security definer)
  DELETE FROM auth.users WHERE id = uid;
END;
$$;
