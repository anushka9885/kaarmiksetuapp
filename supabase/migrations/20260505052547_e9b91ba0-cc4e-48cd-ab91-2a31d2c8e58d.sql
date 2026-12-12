
-- 1. job_requests scheduling + in_progress
ALTER TABLE public.job_requests
  ADD COLUMN IF NOT EXISTS scheduled_date date,
  ADD COLUMN IF NOT EXISTS scheduled_time text;

-- 2. worker_profiles counters
ALTER TABLE public.worker_profiles
  ADD COLUMN IF NOT EXISTS completed_jobs integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS profile_views integer NOT NULL DEFAULT 0;

-- Backfill completed_jobs from history
UPDATE public.worker_profiles wp
SET completed_jobs = sub.cnt
FROM (
  SELECT worker_id, COUNT(*)::int AS cnt
  FROM public.job_requests
  WHERE status = 'completed'
  GROUP BY worker_id
) sub
WHERE wp.user_id = sub.worker_id;

-- Normalize location values (trim)
UPDATE public.worker_profiles SET location = trim(location) WHERE location IS NOT NULL AND location <> trim(location);
UPDATE public.profiles SET name = trim(name) WHERE name <> trim(name);

-- 3. saved_workers
CREATE TABLE IF NOT EXISTS public.saved_workers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL,
  worker_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (customer_id, worker_id)
);
ALTER TABLE public.saved_workers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Customers manage own saves" ON public.saved_workers;
CREATE POLICY "Customers manage own saves" ON public.saved_workers
  FOR ALL TO authenticated
  USING (auth.uid() = customer_id)
  WITH CHECK (auth.uid() = customer_id);

-- 4. job_reports
CREATE TABLE IF NOT EXISTS public.job_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL,
  customer_id uuid NOT NULL,
  worker_id uuid NOT NULL,
  reason text NOT NULL,
  details text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.job_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Customers can create reports" ON public.job_reports;
CREATE POLICY "Customers can create reports" ON public.job_reports
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = customer_id);

DROP POLICY IF EXISTS "Users can view own reports" ON public.job_reports;
CREATE POLICY "Users can view own reports" ON public.job_reports
  FOR SELECT TO authenticated
  USING (auth.uid() = customer_id OR auth.uid() = worker_id OR public.is_admin());

-- 5. update job status check (allow in_progress)
-- (job_requests.status is text without constraint based on schema)

-- 6. RPC: worker_start_request
CREATE OR REPLACE FUNCTION public.worker_start_request(_request_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.job_requests
  SET status = 'in_progress', updated_at = now()
  WHERE id = _request_id AND worker_id = auth.uid() AND status = 'accepted';
  IF NOT FOUND THEN RAISE EXCEPTION 'Request cannot be started'; END IF;
END;
$$;

-- 7. customer_complete_request: also accept in_progress and bump counter
CREATE OR REPLACE FUNCTION public.customer_complete_request(_request_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _worker uuid;
BEGIN
  UPDATE public.job_requests
  SET status = 'completed', updated_at = now()
  WHERE id = _request_id
    AND customer_id = auth.uid()
    AND status IN ('accepted','in_progress')
  RETURNING worker_id INTO _worker;

  IF _worker IS NULL THEN RAISE EXCEPTION 'Request cannot be completed'; END IF;

  UPDATE public.worker_profiles
  SET completed_jobs = completed_jobs + 1, updated_at = now()
  WHERE user_id = _worker;
END;
$$;

-- 8. record_profile_view
CREATE OR REPLACE FUNCTION public.record_profile_view(_worker_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR auth.uid() = _worker_id THEN RETURN; END IF;
  UPDATE public.worker_profiles
  SET profile_views = profile_views + 1
  WHERE user_id = _worker_id;
END;
$$;

-- 9. toggle_saved_worker
CREATE OR REPLACE FUNCTION public.toggle_saved_worker(_worker_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _exists boolean;
BEGIN
  SELECT EXISTS(SELECT 1 FROM public.saved_workers WHERE customer_id = auth.uid() AND worker_id = _worker_id) INTO _exists;
  IF _exists THEN
    DELETE FROM public.saved_workers WHERE customer_id = auth.uid() AND worker_id = _worker_id;
    RETURN false;
  ELSE
    INSERT INTO public.saved_workers (customer_id, worker_id) VALUES (auth.uid(), _worker_id);
    RETURN true;
  END IF;
END;
$$;
