-- 1. Fix profiles SELECT policy: require authentication
DROP POLICY IF EXISTS "Users can view all profiles" ON public.profiles;

CREATE POLICY "Authenticated users can view profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (true);

-- 2. Fix gallery storage INSERT policy: check path ownership
DROP POLICY IF EXISTS "Give users access to own folder - gallery 1ffg0oj_0" ON storage.objects;
CREATE POLICY "Users can upload to own folder in gallery"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'gallery'
    AND (auth.uid())::text = (storage.foldername(name))[1]
  );

-- 3. Fix stories storage INSERT policy: check path ownership  
DROP POLICY IF EXISTS "Give users access to own folder - stories 1ffg0oj_0" ON storage.objects;
CREATE POLICY "Users can upload to own folder in stories"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'stories'
    AND (auth.uid())::text = (storage.foldername(name))[1]
  );
