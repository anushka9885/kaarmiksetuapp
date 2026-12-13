import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useRequests } from "@/contexts/RequestContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ArrowLeft, MessageSquare, Phone, Clock } from "lucide-react";
import { fetchConnectedCustomerPhones, initiateCustomerCall, resolveCustomerPhone } from "@/lib/customerPhone";
import { fetchAllMessagesForUser, subscribeFirestoreMessagesForUser } from "@/lib/firestoreMessages";
import { getWorkHistoryForWorker } from "@/lib/workHistory";
import {
  buildWorkerContactsFromData,
  type WorkerChatContact,
} from "@/lib/workerMessageContacts";
import { auth } from "@/lib/firebase";
import { toast } from "sonner";
import WorkerAndroidBottomNav from "@/components/worker/WorkerAndroidBottomNav";

const formatRecentTime = (timestamp?: number) => {
  if (!timestamp) return "";
  const mins = Math.floor((Date.now() - timestamp) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString();
};

const WorkerContacts = () => {
  const { user } = useAuth();
  const { getRequestsForUser } = useRequests();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [contacts, setContacts] = useState<WorkerChatContact[]>([]);
  const [loading, setLoading] = useState(true);

  const loadContacts = useCallback(async () => {
    if (!user?.id) {
      setContacts([]);
      setLoading(false);
      return;
    }

    try {
      const [reqs, allMsgs] = await Promise.all([
        getRequestsForUser(user.id, "worker"),
        fetchAllMessagesForUser(user.id),
      ]);
      const directHistory = getWorkHistoryForWorker(user.id);

      const idSet = new Set<string>();
      for (const r of reqs) {
        if ((r.status === "accepted" || r.status === "completed") && r.customerId && r.customerId !== user.id) {
          idSet.add(r.customerId);
        }
      }
      for (const h of directHistory) {
        if (h.customerId && h.customerId !== user.id) {
          idSet.add(h.customerId);
        }
      }
      for (const m of allMsgs) {
        const pid = m.senderId === user.id ? m.receiverId : m.senderId;
        if (pid && pid !== user.id) idSet.add(pid);
      }

      const ids = Array.from(idSet);
      let publicProfiles: Array<{ user_id: string; name?: string | null; avatar_url?: string | null }> = [];
      let connectedProfiles: Array<{ user_id: string; name?: string | null; phone?: string | null; avatar_url?: string | null }> = [];
      let phoneMap: Record<string, string> = {};

      if (ids.length > 0) {
        const [publicRes, connectedRes, resolvedPhones] = await Promise.all([
          supabase.from("profiles_public").select("user_id, name, avatar_url").in("user_id", ids),
          !isSupabaseConfigured
            ? supabase.from("connected_customer_profiles").select("user_id, name, phone, avatar_url").in("user_id", ids)
            : Promise.resolve({ data: [] }),
          fetchConnectedCustomerPhones(user.id, ids),
        ]);
        publicProfiles = (publicRes.data || []) as typeof publicProfiles;
        connectedProfiles = (connectedRes.data || []) as typeof connectedProfiles;
        phoneMap = resolvedPhones;
      }

      const built = buildWorkerContactsFromData({
        workerId: user.id,
        requests: reqs,
        workHistory: directHistory,
        messages: allMsgs.map((m) => ({
          id: m.id,
          senderId: m.senderId,
          receiverId: m.receiverId,
          text: m.text,
          ts: m.timestamp.getTime(),
          senderName: m.senderName,
          senderPhone: m.senderPhone,
          senderAvatar: m.senderAvatar,
        })),
        publicProfiles,
        connectedProfiles,
        connectedPhones: phoneMap,
      });

      setContacts(built);
    } finally {
      setLoading(false);
    }
  }, [user?.id, getRequestsForUser]);

  useEffect(() => {
    void loadContacts();
    if (!user?.id) return;

    const handleFocus = () => {
      void loadContacts();
    };
    window.addEventListener("focus", handleFocus);
    window.addEventListener("storage", handleFocus);

    let unsub: (() => void) | undefined;
    if (auth.currentUser?.uid === user.id) {
      unsub = subscribeFirestoreMessagesForUser(user.id, () => {
        void loadContacts();
      });
    }

    return () => {
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("storage", handleFocus);
      unsub?.();
    };
  }, [user?.id, loadContacts]);

  const handleCall = async (c: WorkerChatContact) => {
    if (c.phone) {
      initiateCustomerCall(c.phone, c.name);
      return;
    }
    if (user?.id) {
      const resolved = await resolveCustomerPhone(user.id, c.id);
      if (resolved) {
        setContacts((prev) => prev.map((x) => (x.id === c.id ? { ...x, phone: resolved } : x)));
        initiateCustomerCall(resolved, c.name);
        return;
      }
    }
    toast.info("Customer phone number is not available yet.");
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-md border-b border-border px-4 py-3">
        <div className="flex items-center gap-3 max-w-2xl mx-auto">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Back to dashboard"
            onClick={() => navigate("/worker/dashboard")}
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="font-heading font-bold text-foreground">{t("contacts.title")}</h1>
        </div>
      </header>
      <main className="max-w-2xl mx-auto p-4 pb-24 space-y-2.5">
        {loading ? (
          <p className="text-center text-muted-foreground py-16">{t("common.loading")}</p>
        ) : contacts.length === 0 ? (
          <div className="text-center py-16 px-4">
            <Clock className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
            <p className="font-medium text-foreground">{t("contacts.noContacts")}</p>
            <p className="text-sm text-muted-foreground mt-1">
              Customers you chat with will automatically appear here.
            </p>
          </div>
        ) : (
          contacts.map((c) => (
            <div
              key={c.id}
              className="glass-card flex items-center justify-between gap-3 p-3.5 rounded-2xl hover:border-primary/30 transition-colors"
            >
              <button
                type="button"
                onClick={() => navigate(`/worker/messages?user=${c.id}`)}
                className="flex items-center gap-3 min-w-0 flex-1 text-left"
              >
                <Avatar className="w-11 h-11 shrink-0">
                  {c.avatar ? <AvatarImage src={c.avatar} alt={c.name} /> : null}
                  <AvatarFallback className="bg-secondary text-secondary-foreground font-semibold">
                    {c.name[0]}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-foreground truncate">{c.name}</span>
                    {c.lastTimestamp ? (
                      <span className="text-[11px] text-muted-foreground shrink-0">
                        {formatRecentTime(c.lastTimestamp)}
                      </span>
                    ) : null}
                  </div>
                  {c.lastMessage ? (
                    <p className="text-xs text-muted-foreground truncate mt-0.5">{c.lastMessage}</p>
                  ) : c.phone ? (
                    <p className="text-xs text-muted-foreground truncate mt-0.5">{c.phone}</p>
                  ) : null}
                </div>
              </button>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={`Message ${c.name}`}
                  onClick={() => navigate(`/worker/messages?user=${c.id}`)}
                >
                  <MessageSquare className="w-4 h-4" />
                </Button>
                {c.phone ? (
                  <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white" asChild>
                    <a href={`tel:${c.phone}`} aria-label={`Call ${c.name}`}>
                      <Phone className="w-4 h-4" />
                    </a>
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-muted-foreground"
                    onClick={() => void handleCall(c)}
                    aria-label={`Call ${c.name}`}
                  >
                    <Phone className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
          ))
        )}
      </main>
      <WorkerAndroidBottomNav />
    </div>
  );
};

export default WorkerContacts;
