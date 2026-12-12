import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export function useLastSeen() {
  const { user } = useAuth();

  useEffect(() => {
    if (!user?.id) return;

    const updateLastSeen = async () => {
      await supabase.from("profiles").update({ last_seen: new Date().toISOString() } as any).eq("user_id", user.id);
    };

    updateLastSeen();
    const interval = setInterval(updateLastSeen, 60000); // every minute

    return () => clearInterval(interval);
  }, [user?.id]);
}

export function formatLastSeen(lastSeen: string | null): string {
  if (!lastSeen) return "Offline";
  const diff = Date.now() - new Date(lastSeen).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 2) return "Online";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
