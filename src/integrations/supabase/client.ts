// Automatically uses real Supabase client when env vars are set,
// or falls back to local mock client so the app boots cleanly out of the box.
import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';
import { createMockSupabaseClient } from './mockClient';

const DEFAULT_SUPABASE_URL = "https://reidcgidciocesbbpkyi.supabase.co";
const DEFAULT_SUPABASE_PUBLISHABLE_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJlaWRjZ2lkY2lvY2VzYmJwa3lpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM2NjI0MzAsImV4cCI6MjA4OTIzODQzMH0.w9NkCVsLnY9cfUMYrIFASERVwpicA3gN9vRg1LjLmt0";

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL;
export const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || DEFAULT_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

// Import the supabase client like this:
// import { supabase } from "@/integrations/supabase/client";

export const supabase =
  isSupabaseConfigured
    ? createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: {
          storage: localStorage,
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : (createMockSupabaseClient() as unknown as ReturnType<typeof createClient<Database>>);