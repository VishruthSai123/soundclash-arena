-- =========================================================================================
-- SOUNDCLASH ARENA — STORAGE RLS & SECURITY HARDENING
-- =========================================================================================

-- 1. Ensure buckets exist
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES 
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('covers', 'covers', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('tracks', 'tracks', true, 52428800, ARRAY['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/mp3', 'audio/aac', 'audio/ogg'])
ON CONFLICT (id) DO UPDATE SET 
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Drop existing overly permissive policies
DROP POLICY IF EXISTS "Public avatars" ON storage.objects;
DROP POLICY IF EXISTS "Avatars upload" ON storage.objects;
DROP POLICY IF EXISTS "Avatars delete" ON storage.objects;
DROP POLICY IF EXISTS "Public covers" ON storage.objects;
DROP POLICY IF EXISTS "Covers upload" ON storage.objects;
DROP POLICY IF EXISTS "Covers delete" ON storage.objects;
DROP POLICY IF EXISTS "Public tracks" ON storage.objects;
DROP POLICY IF EXISTS "Tracks upload" ON storage.objects;
DROP POLICY IF EXISTS "Tracks delete" ON storage.objects;

-- 3. Public Read Access
CREATE POLICY "Public Read All Buckets"
ON storage.objects FOR SELECT
USING (bucket_id IN ('avatars', 'covers', 'tracks'));

-- 4. Authenticated Upload (Path must begin with user's ID to prevent cross-user overwrite)
CREATE POLICY "Auth Upload to Own Folder"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id IN ('avatars', 'covers', 'tracks') AND 
  (storage.foldername(name))[1] = auth.uid()::text
);

-- 5. Authenticated Update
CREATE POLICY "Auth Update Own Folder"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id IN ('avatars', 'covers', 'tracks') AND 
  (storage.foldername(name))[1] = auth.uid()::text
);

-- 6. Authenticated Delete
CREATE POLICY "Auth Delete Own Folder"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id IN ('avatars', 'covers', 'tracks') AND 
  (storage.foldername(name))[1] = auth.uid()::text
);
