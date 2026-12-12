import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useRequests } from "@/contexts/RequestContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ArrowLeft, MessageSquare, Phone } from "lucide-react";
import { fetchConnectedCustomerPhones, initiateCustomerCall, resolveCustomerPhone } from "@/lib/customerPhone";
import { fetchAllMessagesForUser } from "@/lib/firestoreMessages";
import { buildWorkerContactsFromData } from "@/lib/workerMessageContacts";
import { toast } from "sonner";

interface WorkerContactItem {
  id: string;
  name: string;
  avatar?: string;
  phone?: string;
}

const WorkerContacts = () => {
  const { user } = useAuth();
  const { getRequestsForUser } = useRequests();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [contacts, setContacts] = useState<WorkerContactItem[]>([]);

  useEffect(() => {
    const load = async () => {
      if (!user?.id) return;
      const [reqs, allMsgs] = await Promise.all([
        getRequestsForUser(user.id, "worker"),
        fetchAllMessagesForUser(user.id),
      ]);

      const idSet = new Set<string>();
      for (const r of reqs) {
        if ((r.status === "accepted" || r.status === "completed") && r.customerId && r.customerId !== user.id) {
          idSet.add(r.customerId);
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
    };
    void load();
  }, [user?.id, getRequestsForUser]);

  const handleCall = async (c: WorkerContactItem) => {
    if (c.phone) {
      initiateCustomerCall(c.phone, c.name);
      return;
    }
    if (user?.id) {
      const resolved = await resolveCustomerPhone(user.id, c.id);
      if (resolved) {
        setContacts(prev => prev.map(x => x.id === c.id ? { ...x, phone: resolved } : x));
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
          <Button variant="ghost" size="icon" onClick={() => navigate("/worker/dashboard")}><ArrowLeft className="w-5 h-5" /></Button>
          <h1 className="font-heading font-bold text-foreground">{t("contacts.title")}</h1>
        </div>
      </header>
      <main className="max-w-2xl mx-auto p-4 space-y-2">
        {contacts.length === 0 ? (
          <p className="text-center text-muted-foreground py-16">{t("contacts.noContacts")}</p>
        ) : (
          contacts.map(c => (
            <div key={c.id} className="glass-card flex items-center justify-between gap-3 p-3.5 rounded-xl hover:border-primary/30 transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar>
                  {c.avatar ? <AvatarImage src={c.avatar} alt={c.name} /> : null}
                  <AvatarFallback className="bg-secondary text-secondary-foreground">{c.name[0]}</AvatarFallback>
                </Avatar>
                <span className="font-medium text-foreground truncate">{c.name}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button size="sm" variant="outline" onClick={() => navigate(`/worker/messages?user=${c.id}`)}>
                  <MessageSquare className="w-4 h-4" />
                </Button>
                {c.phone ? (
                  <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white" asChild>
                    <a href={`tel:${c.phone}`} aria-label={`Call ${c.name}`}>
                      <Phone className="w-4 h-4" />
                    </a>
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" className="text-muted-foreground" onClick={() => void handleCall(c)} aria-label={`Call ${c.name}`}>
                    <Phone className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
          ))
        )}
      </main>
    </div>
  );
};

export default WorkerContacts;
