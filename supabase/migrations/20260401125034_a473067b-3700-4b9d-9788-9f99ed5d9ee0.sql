-- Safe public profile directory without sensitive fields
DROP VIEW IF EXISTS public.profiles_public;
CREATE VIEW public.profiles_public
WITH (security_invoker = on) AS
SELECT
  user_id,
  name,
  avatar_url,
  role
FROM public.profiles;

GRANT SELECT ON public.profiles_public TO authenticated;

-- Trusted request state transitions
CREATE OR REPLACE FUNCTION public.worker_accept_request(_request_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.job_requests
  SET status = 'accepted', updated_at = now()
  WHERE id = _request_id
    AND worker_id = auth.uid()
    AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request cannot be accepted';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.worker_reject_request(_request_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.job_requests
  SET status = 'rejected', updated_at = now()
  WHERE id = _request_id
    AND worker_id = auth.uid()
    AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request cannot be rejected';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.customer_complete_request(_request_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.job_requests
  SET status = 'completed', updated_at = now()
  WHERE id = _request_id
    AND customer_id = auth.uid()
    AND status = 'accepted';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request cannot be completed';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.customer_rate_request(_request_id uuid, _rating integer, _review text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF _rating < 1 OR _rating > 5 THEN
    RAISE EXCEPTION 'Rating must be between 1 and 5';
  END IF;

  UPDATE public.job_requests
  SET
    rating = _rating,
    review = NULLIF(trim(_review), ''),
    updated_at = now()
  WHERE id = _request_id
    AND customer_id = auth.uid()
    AND status = 'completed';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request cannot be rated';
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.worker_accept_request(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.worker_reject_request(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.customer_complete_request(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.customer_rate_request(uuid, integer, text) TO authenticated;