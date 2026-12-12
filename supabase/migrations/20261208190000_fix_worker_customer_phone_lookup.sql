-- A connected accepted request is the authorization source for worker phone access.
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Authenticated users can view profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Workers can view connected customer profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users and connected workers can view profiles" ON public.profiles;

CREATE POLICY "Users and connected workers can view profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1
    FROM public.job_requests jr
    WHERE jr.worker_id = auth.uid()
      AND jr.customer_id = public.profiles.user_id
      AND jr.status IN ('accepted', 'in_progress')
  )
);

GRANT SELECT ON public.profiles TO authenticated;

CREATE OR REPLACE FUNCTION public.get_customer_phone_for_request(_request_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _customer_id uuid;
  _phone text;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT customer_id INTO _customer_id
  FROM public.job_requests
  WHERE id = _request_id
    AND worker_id = auth.uid()
    AND status IN ('accepted', 'in_progress');

  IF _customer_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT phone INTO _phone
  FROM public.profiles
  WHERE user_id = _customer_id;

  RETURN _phone;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_connected_customer_phone(_customer_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _phone text;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.job_requests
    WHERE worker_id = auth.uid()
      AND customer_id = _customer_id
      AND status IN ('accepted', 'in_progress')
  ) THEN
    RETURN NULL;
  END IF;

  SELECT phone INTO _phone
  FROM public.profiles
  WHERE user_id = _customer_id;

  RETURN _phone;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_customer_phone_for_request(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_connected_customer_phone(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_customer_phone_for_request(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_connected_customer_phone(uuid) TO authenticated;
