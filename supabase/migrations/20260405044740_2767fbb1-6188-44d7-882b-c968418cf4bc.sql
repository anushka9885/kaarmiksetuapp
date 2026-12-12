-- Recreate profiles_public WITHOUT security_invoker so names are visible to all authenticated users
DROP VIEW IF EXISTS public.profiles_public;
CREATE VIEW public.profiles_public AS
  SELECT user_id, name, avatar_url, role
  FROM public.profiles;

GRANT SELECT ON public.profiles_public TO authenticated;
GRANT SELECT ON public.profiles_public TO anon;

-- Recreate worker_profiles_public WITHOUT security_invoker, include phone for call feature
DROP VIEW IF EXISTS public.worker_profiles_public;
CREATE VIEW public.worker_profiles_public AS
  SELECT p.user_id, p.name, p.avatar_url, p.phone,
         wp.skill, wp.location, wp.experience, wp.description, wp.status, wp.profile_completed
  FROM public.profiles p
  JOIN public.worker_profiles wp ON wp.user_id = p.user_id
  WHERE p.role = 'worker';

GRANT SELECT ON public.worker_profiles_public TO authenticated;
GRANT SELECT ON public.worker_profiles_public TO anon;