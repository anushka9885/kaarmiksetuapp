-- Lock down profiles private data
DROP POLICY IF EXISTS "Authenticated users can view profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;

CREATE POLICY "Users can view own profile"
ON public.profiles
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Prevent self-escalation by restricting which profile columns authenticated users can update
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (name, avatar_url, phone, language, last_seen) ON public.profiles TO authenticated;

-- Safe public worker directory without PII
DROP VIEW IF EXISTS public.worker_profiles_public;
CREATE VIEW public.worker_profiles_public
WITH (security_invoker = on) AS
SELECT
  p.user_id,
  p.name,
  p.avatar_url,
  wp.skill,
  wp.location,
  wp.experience,
  wp.description,
  wp.status,
  wp.profile_completed
FROM public.profiles p
JOIN public.worker_profiles wp ON wp.user_id = p.user_id
WHERE p.role = 'worker';

GRANT SELECT ON public.worker_profiles_public TO authenticated;

-- Lock down direct job request updates until trusted backend logic is used
DROP POLICY IF EXISTS "Involved users can update requests" ON public.job_requests;

-- Keep profile row updates owner-scoped
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);