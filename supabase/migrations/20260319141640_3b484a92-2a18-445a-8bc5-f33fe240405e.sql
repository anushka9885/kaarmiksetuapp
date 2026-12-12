
-- Worker stories table (Instagram-like status updates)
CREATE TABLE public.worker_stories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  image_url TEXT,
  caption TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (now() + interval '24 hours')
);

ALTER TABLE public.worker_stories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view stories" ON public.worker_stories FOR SELECT TO public USING (true);
CREATE POLICY "Workers can create stories" ON public.worker_stories FOR INSERT TO public WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Workers can delete own stories" ON public.worker_stories FOR DELETE TO public USING (auth.uid() = user_id);

-- Worker gallery table (portfolio photos)
CREATE TABLE public.worker_gallery (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  image_url TEXT NOT NULL,
  caption TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.worker_gallery ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view gallery" ON public.worker_gallery FOR SELECT TO public USING (true);
CREATE POLICY "Workers can manage own gallery" ON public.worker_gallery FOR INSERT TO public WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Workers can delete own gallery" ON public.worker_gallery FOR DELETE TO public USING (auth.uid() = user_id);

-- Last seen tracking
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_seen TIMESTAMP WITH TIME ZONE DEFAULT now();
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS language TEXT DEFAULT 'en';

-- Storage bucket for stories and gallery
INSERT INTO storage.buckets (id, name, public) VALUES ('stories', 'stories', true) ON CONFLICT DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('gallery', 'gallery', true) ON CONFLICT DO NOTHING;

-- Storage policies for stories bucket
CREATE POLICY "Anyone can view stories files" ON storage.objects FOR SELECT TO public USING (bucket_id = 'stories');
CREATE POLICY "Authenticated users can upload stories" ON storage.objects FOR INSERT TO public WITH CHECK (bucket_id = 'stories' AND auth.role() = 'authenticated');
CREATE POLICY "Users can delete own stories files" ON storage.objects FOR DELETE TO public USING (bucket_id = 'stories' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Storage policies for gallery bucket
CREATE POLICY "Anyone can view gallery files" ON storage.objects FOR SELECT TO public USING (bucket_id = 'gallery');
CREATE POLICY "Authenticated users can upload gallery" ON storage.objects FOR INSERT TO public WITH CHECK (bucket_id = 'gallery' AND auth.role() = 'authenticated');
CREATE POLICY "Users can delete own gallery files" ON storage.objects FOR DELETE TO public USING (bucket_id = 'gallery' AND auth.uid()::text = (storage.foldername(name))[1]);
