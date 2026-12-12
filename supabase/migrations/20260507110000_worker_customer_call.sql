-- Migration: Complete customer mobile number support and secure worker-to-customer calling

-- 1. SQL helper functions for Indian mobile normalization and validation
CREATE OR REPLACE FUNCTION public.normalize_indian_mobile(p text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  cleaned text;
  core text;
BEGIN
  IF p IS NULL OR trim(p) = '' THEN
    RETURN NULL;
  END IF;

  -- Remove all non-digits, keep leading + if present
  cleaned := regexp_replace(trim(p), '[^0-9+]', '', 'g');

  IF cleaned ~ '^\+91[6-9][0-9]{9}$' THEN
    RETURN cleaned;
  ELSIF cleaned ~ '^91[6-9][0-9]{9}$' THEN
    RETURN '+' || cleaned;
  ELSIF cleaned ~ '^0[6-9][0-9]{9}$' THEN
    RETURN '+91' || substr(cleaned, 2);
  ELSIF cleaned ~ '^[6-9][0-9]{9}$' THEN
    RETURN '+91' || cleaned;
  ELSE
    RETURN NULL;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_valid_indian_mobile(p text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT public.normalize_indian_mobile(p) IS NOT NULL;
$$;

-- 2. Update handle_new_user() trigger to persist phone from user metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, name, email, role, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'role', 'customer'),
    public.normalize_indian_mobile(NEW.raw_user_meta_data->>'phone')
  )
  ON CONFLICT (user_id) DO UPDATE
  SET
    name = EXCLUDED.name,
    phone = COALESCE(EXCLUDED.phone, public.profiles.phone);

  IF COALESCE(NEW.raw_user_meta_data->>'role', 'customer') = 'worker' THEN
    INSERT INTO public.worker_profiles (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

-- 3. Row Level Security policies on public.profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Drop prior select policy if exists
DROP POLICY IF EXISTS "Workers can view connected customer profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;

-- Authenticated users can view their own profile, or assigned workers can view profile of connected customer on accepted/in_progress jobs
CREATE POLICY "Users and connected workers can view profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1 FROM public.job_requests jr
    WHERE jr.worker_id = auth.uid()
      AND jr.customer_id = public.profiles.user_id
      AND jr.status IN ('accepted', 'in_progress')
  )
);

-- Ensure users can only UPDATE their own profile (cannot change other users' phone numbers)
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- 4. Secure RPC for worker to get customer phone for a specific request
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

  -- 1. Check requester has worker role
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE user_id = auth.uid() AND role = 'worker'
  ) THEN
    RETURN NULL;
  END IF;

  -- 2. Verify request exists, belongs to caller, and is accepted or in_progress
  SELECT customer_id INTO _customer_id
  FROM public.job_requests
  WHERE id = _request_id
    AND worker_id = auth.uid()
    AND status IN ('accepted', 'in_progress');

  IF _customer_id IS NULL THEN
    RETURN NULL;
  END IF;

  -- 3. Retrieve customer's phone
  SELECT phone INTO _phone
  FROM public.profiles
  WHERE user_id = _customer_id;

  RETURN _phone;
END;
$$;

-- 5. Secure RPC for worker to get customer phone by customer ID (connected through accepted/in_progress request)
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

  -- 1. Check requester has worker role
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE user_id = auth.uid() AND role = 'worker'
  ) THEN
    RETURN NULL;
  END IF;

  -- 2. Strict check: caller must be the assigned worker on an accepted or in_progress request
  IF NOT EXISTS (
    SELECT 1 FROM public.job_requests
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

GRANT EXECUTE ON FUNCTION public.normalize_indian_mobile(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_valid_indian_mobile(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_customer_phone_for_request(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_connected_customer_phone(uuid) TO authenticated;

-- 6. Secure view for connected customer profiles
DROP VIEW IF EXISTS public.connected_customer_profiles;
CREATE VIEW public.connected_customer_profiles
WITH (security_invoker = on) AS
SELECT
  p.user_id,
  p.name,
  p.phone,
  p.avatar_url,
  jr.id AS request_id,
  jr.worker_id,
  jr.status AS request_status
FROM public.profiles p
JOIN public.job_requests jr ON jr.customer_id = p.user_id
WHERE jr.status IN ('accepted', 'in_progress');

GRANT SELECT ON public.connected_customer_profiles TO authenticated;

