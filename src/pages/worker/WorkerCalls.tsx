import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useRequests } from "@/contexts/RequestContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Phone, PhoneOff, Wrench, MessageSquare, Calendar } from "lucide-react";
import { motion } from "framer-motion";
import type { JobRequest } from "@/contexts/RequestContext";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { fetchConnectedCustomerPhones, isConnectedForCall, initiateCustomerCall, resolveCustomerPhone } from "@/lib/customerPhone";
import { fetchAllMessagesForUser } from "@/lib/firestoreMessages";
import { buildWorkerContactsFromData } from "@/lib/workerMessageContacts";
import { parseBookingSchedule } from "@/lib/bookingSchedule";
import { Badge } from "@/components/ui/badge";
import WorkerAndroidBottomNav from "@/components/worker/WorkerAndroidBottomNav";

interface ConnectedCustomer {
  customerId: string;
  customerName: string;
  avatar: string | null;
  phone: string | null;
  workType: string;
  location: string;
  requestId: string;
  scheduledDate?: string | null;
  scheduledTime?: string | null;
  status: string;
}

const WorkerCalls = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { getRequestsForUser } = useRequests();
  const { t } = useLanguage();
  const [contacts, setContacts] = useState<ConnectedCustomer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      if (!user?.id) return;
      const [requests, allMsgs] = await Promise.all([
        getRequestsForUser(user.id, "worker"),
        fetchAllMessagesForUser(user.id),
      ]);
      const active = requests.filter((r: JobRequest) => isConnectedForCall(r.status));

      const idSet = new Set<string>(active.map((r) => r.customerId));
      for (const m of allMsgs) {
        const pid = m.senderId === user.id ? m.receiverId : m.senderId;
        if (pid && pid !== user.id) idSet.add(pid);
      }

      const customerIds = Array.from(idSet);
      if (customerIds.length === 0) {
        setContacts([]);
        setLoading(false);
        return;
      }

      const [phoneMap, publicRes, connectedRes] = await Promise.all([
        fetchConnectedCustomerPhones(user.id, customerIds),
        supabase.from("profiles_public").select("user_id, name, avatar_url").in("user_id", customerIds),
        !isSupabaseConfigured
          ? supabase.from("connected_customer_profiles").select("user_id, name, phone, avatar_url").in("user_id", customerIds)
          : Promise.resolve({ data: [] }),
      ]);

      const list: ConnectedCustomer[] = active.map((r) => ({
        customerId: r.customerId,
        customerName: r.customerName || "Customer",
        avatar: null,
        phone: phoneMap[r.customerId] || null,
        workType: r.workType,
        location: r.location,
        requestId: r.id,
        scheduledDate: r.scheduledDate,
        scheduledTime: r.scheduledTime,
        status: r.status,
      }));

      const activeCustomerIds = new Set(active.map((r) => r.customerId));
      const msgContacts = buildWorkerContactsFromData({
        workerId: user.id,
        requests,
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
        publicProfiles: (publicRes.data || []) as Array<{ user_id: string; name?: string | null; avatar_url?: string | null }>,
        connectedProfiles: (connectedRes.data || []) as Array<{ user_id: string; name?: string | null; phone?: string | null; avatar_url?: string | null }>,
        connectedPhones: phoneMap,
      });

      for (const mc of msgContacts) {
        if (!activeCustomerIds.has(mc.id)) {
          list.push({
            customerId: mc.id,
            customerName: mc.name,
            avatar: mc.avatar || null,
            phone: mc.phone || null,
            workType: mc.lastMessage ? `Message: ${mc.lastMessage}` : "Direct message",
            location: "Chat",
            requestId: `msg-${mc.id}`,
            status: "direct",
          });
        }
      }

      setContacts(list);
      setLoading(false);
    };

    void load();
  }, [user?.id, getRequestsForUser]);

  const handleCallCustomer = async (c: ConnectedCustomer) => {
    let phone = c.phone;
    if (!phone && user?.id) {
      phone = (await resolveCustomerPhone(user.id, c.customerId, c.requestId)) || null;
      if (phone) {
        setContacts(prev => prev.map(item => item.requestId === c.requestId ? { ...item, phone } : item));
      }
    }
    initiateCustomerCall(phone, c.customerName);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-md border-b border-border px-4 py-3">
        <div className="flex items-center gap-3 max-w-2xl mx-auto">
          <Button variant="ghost" size="icon" onClick={() => navigate("/worker/dashboard")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="font-heading font-bold text-foreground">{t("common.calls")}</h1>
        </div>
      </header>
      <main className="max-w-2xl mx-auto p-4 pb-24 space-y-3">
        <p className="text-xs text-muted-foreground px-1">
          {t("calls.workerSubtitle")}
        </p>

        {loading ? (
          <p className="text-center text-muted-foreground py-12">{t("common.loading")}</p>
        ) : contacts.length === 0 ? (
          <div className="glass-card rounded-2xl p-10 text-center">
            <PhoneOff className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
            <p className="font-medium text-foreground">{t("calls.noCustomers")}</p>
            <p className="text-sm text-muted-foreground">
              {t("calls.noCustomersSub")}
            </p>
          </div>
        ) : (
          contacts.map((c, i) => {
            const canCall = !!c.phone;
            const sched = parseBookingSchedule(c.scheduledDate, c.scheduledTime);

            return (
              <motion.div
                key={c.requestId}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                className="glass-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <Avatar className="w-12 h-12">
                    {c.avatar ? <AvatarImage src={c.avatar} alt={c.customerName} /> : null}
                    <AvatarFallback className="bg-primary/10 text-primary">
                      {c.customerName[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-foreground truncate">{c.customerName}</p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5 truncate">
                      <Wrench className="w-3 h-3" />
                      {c.workType} • {c.location}
                    </p>
                    {sched.displayDates && (
                      <p className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-primary" />
                        <span>{sched.displayDates}</span>
                        {sched.displayDuration && (
                          <Badge variant="outline" className="text-[10px] py-0 px-1 ml-1">
                            {sched.displayDuration}
                          </Badge>
                        )}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/50">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`/worker/messages?user=${c.customerId}`)}
                    className="gap-1.5"
                  >
                    <MessageSquare className="w-4 h-4" /> {t("common.message")}
                  </Button>
                  <Button
                    size="sm"
                    className="gap-2 bg-green-600 hover:bg-green-700 text-white"
                    onClick={() => handleCallCustomer(c)}
                    title={canCall ? `${t("common.call")} ${c.customerName}` : t("calls.callCustomer")}
                  >
                    <Phone className="w-4 h-4" /> {t("calls.callCustomer")}
                  </Button>
                </div>
              </motion.div>
            );
          })
        )}
      </main>
      <WorkerAndroidBottomNav />
    </div>
  );
};

export default WorkerCalls;
