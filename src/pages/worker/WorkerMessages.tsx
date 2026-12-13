import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useRequests } from "@/contexts/RequestContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ArrowLeft, Send, CheckCheck, Search, Phone, CheckCircle2, Star } from "lucide-react";
import type { ChatMessage } from "@/contexts/RequestContext";
import { getMessageSeenKey, markSeen } from "@/lib/unread";
import { fetchConnectedCustomerPhones, initiateCustomerCall, resolveCustomerPhone } from "@/lib/customerPhone";
import { fetchAllMessagesForUser, subscribeFirestoreMessagesForUser } from "@/lib/firestoreMessages";
import { getWorkHistoryForWorker } from "@/lib/workHistory";
import { parseWorkStatusEvent } from "@/lib/workStatusEvents";
import {
  buildWorkerContactsFromData,
  isPlaceholderCustomerName,
  resolvePreferredCustomerName,
  type WorkerChatContact,
} from "@/lib/workerMessageContacts";
import { auth } from "@/lib/firebase";
import { toast } from "sonner";

const formatTime = (d: Date) => d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

const WorkerMessages = () => {
  const { user } = useAuth();
  const { sendMessage, getRequestsForUser, getMessagesForConversation } = useRequests();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialUserId = searchParams.get("user");

  const [selectedContact, setSelectedContact] = useState<string | null>(initialUserId);
  const [newMsg, setNewMsg] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [contacts, setContacts] = useState<WorkerChatContact[]>([]);
  const [conversation, setConversation] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageSeenKey = user?.id ? getMessageSeenKey("worker", user.id) : null;

  useEffect(() => {
    if (initialUserId) {
      setSelectedContact(initialUserId);
    }
  }, [initialUserId]);

  const loadContacts = useCallback(async () => {
    if (!user?.id) return;

    const [reqs, allMsgs] = await Promise.all([
      getRequestsForUser(user.id, "worker"),
      fetchAllMessagesForUser(user.id),
    ]);

    const directHistory = getWorkHistoryForWorker(user.id);

    const partnerIds = new Set<string>();
    for (const r of reqs) {
      if ((r.status === "accepted" || r.status === "completed") && r.customerId && r.customerId !== user.id) {
        partnerIds.add(r.customerId);
      }
    }
    for (const h of directHistory) {
      if (h.customerId && h.customerId !== user.id) partnerIds.add(h.customerId);
    }
    for (const m of allMsgs) {
      const pid = m.senderId === user.id ? m.receiverId : m.senderId;
      if (pid && pid !== user.id) partnerIds.add(pid);
    }
    if (initialUserId && initialUserId !== user.id) {
      partnerIds.add(initialUserId);
    }

    const allPartnerIds = Array.from(partnerIds);
    let publicProfiles: Array<{ user_id: string; name?: string | null; avatar_url?: string | null }> = [];
    let connectedProfiles: Array<{ user_id: string; name?: string | null; phone?: string | null; avatar_url?: string | null }> = [];
    let connectedPhones: Record<string, string> = {};

    if (allPartnerIds.length > 0) {
      const [publicRes, connectedRes, resolvedPhones] = await Promise.all([
        supabase
          .from("profiles_public")
          .select("user_id, name, avatar_url")
          .in("user_id", allPartnerIds),
        !isSupabaseConfigured
          ? supabase
              .from("connected_customer_profiles")
              .select("user_id, name, phone, avatar_url")
              .in("user_id", allPartnerIds)
          : Promise.resolve({ data: [] }),
        fetchConnectedCustomerPhones(user.id, allPartnerIds),
      ]);
      publicProfiles = (publicRes.data || []) as typeof publicProfiles;
      connectedProfiles = (connectedRes.data || []) as typeof connectedProfiles;
      connectedPhones = resolvedPhones;
    }

    const sorted = buildWorkerContactsFromData({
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
      connectedPhones,
      initialUserId,
    });

    setContacts(sorted);
  }, [user?.id, getRequestsForUser, initialUserId]);

  useEffect(() => {
    void loadContacts();
    if (!user?.id) return;
    if (auth.currentUser?.uid === user.id) {
      return subscribeFirestoreMessagesForUser(user.id, () => {
        void loadContacts();
      });
    }
    const interval = setInterval(() => {
      void loadContacts();
    }, 5000);
    return () => clearInterval(interval);
  }, [loadContacts, user?.id]);

  useEffect(() => {
    if (selectedContact && user?.id) {
      void getMessagesForConversation(user.id, selectedContact).then(setConversation);
      if (auth.currentUser?.uid === user.id) {
        return subscribeFirestoreMessagesForUser(user.id, () => {
          void getMessagesForConversation(user.id, selectedContact).then(setConversation);
        });
      }
      const interval = setInterval(() => {
        void getMessagesForConversation(user.id, selectedContact).then(setConversation);
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [selectedContact, user?.id, getMessagesForConversation]);

  const filteredContacts = contacts.filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase()));

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversation.length]);

  useEffect(() => {
    if (!messageSeenKey) return;
    markSeen(messageSeenKey);
  }, [messageSeenKey, selectedContact, conversation.length]);

  const handleCallContact = async (contact: WorkerChatContact) => {
    if (contact.phone) {
      initiateCustomerCall(contact.phone, contact.name);
      return;
    }
    if (user?.id) {
      const resolved = await resolveCustomerPhone(user.id, contact.id);
      if (resolved) {
        setContacts((prev) =>
          prev.map((c) => (c.id === contact.id ? { ...c, phone: resolved } : c))
        );
        initiateCustomerCall(resolved, contact.name);
        return;
      }
    }
    toast.info("Customer phone number is not available yet.");
  };

  const handleSend = async () => {
    const text = newMsg.trim();
    if (!text || !selectedContact || !user?.id || sending) return;

    setSending(true);
    setNewMsg("");
    const optimisticMsg: ChatMessage = {
      id: `temp-${Date.now()}`,
      senderId: user.id,
      receiverId: selectedContact,
      text,
      timestamp: new Date(),
      senderName: user.name,
      senderPhone: user.phone,
      senderAvatar: user.avatar,
    };
    setConversation((prev) => [...prev, optimisticMsg]);

    try {
      await sendMessage({
        senderId: user.id,
        receiverId: selectedContact,
        text,
        senderName: user.name,
        senderPhone: user.phone,
        senderAvatar: user.avatar,
      });
      setContacts((prev) =>
        prev.map((c) =>
          c.id === selectedContact
            ? { ...c, lastMessage: text, lastTimestamp: Date.now() }
            : c
        )
      );
      const msgs = await getMessagesForConversation(user.id, selectedContact);
      if (msgs.length > 0) {
        setConversation(msgs);
      }
    } catch (err) {
      console.error("Failed to send message:", err);
      toast.error("Could not send message. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const selectedContactData = useMemo(() => {
    if (!selectedContact) return undefined;
    const base = contacts.find((c) => c.id === selectedContact);
    let resolvedName = base?.name || "Customer";
    let resolvedPhone = base?.phone;
    let resolvedAvatar = base?.avatar;

    for (const m of conversation) {
      if (m.senderId === selectedContact) {
        resolvedName = resolvePreferredCustomerName(resolvedName, m.senderName);
        if (m.senderPhone && !resolvedPhone) resolvedPhone = m.senderPhone;
        if (m.senderAvatar && !resolvedAvatar) resolvedAvatar = m.senderAvatar;
      }
    }

    return {
      id: selectedContact,
      name: resolvedName,
      phone: resolvedPhone,
      avatar: resolvedAvatar,
      lastMessage: base?.lastMessage,
      lastTimestamp: base?.lastTimestamp,
    };
  }, [contacts, selectedContact, conversation]);

  const selectedName = selectedContactData?.name;

  return (
    <div className="min-h-screen bg-background flex flex-col h-screen">
      <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-md border-b border-border px-4 py-3">
        <div className="flex items-center justify-between gap-3 max-w-3xl mx-auto">
          <div className="flex items-center gap-3 min-w-0">
            <Button variant="ghost" size="icon" onClick={() => selectedContact ? setSelectedContact(null) : navigate("/worker/dashboard")}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            {selectedContact ? (
              <div className="flex items-center gap-3 min-w-0">
                <Avatar className="w-9 h-9">
                  {selectedContactData?.avatar ? <AvatarImage src={selectedContactData.avatar} alt={selectedName || "Customer"} /> : null}
                  <AvatarFallback className="bg-secondary text-secondary-foreground">{selectedName?.[0] || "C"}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="font-heading font-semibold text-foreground text-sm truncate">{selectedName || "Customer"}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {selectedContactData?.phone ? selectedContactData.phone : "Direct message"}
                  </p>
                </div>
              </div>
            ) : (
              <h1 className="font-heading font-bold text-foreground">{t("messages.title")}</h1>
            )}
          </div>
          {selectedContact && (
            selectedContactData?.phone ? (
              <Button size="sm" className="gap-1.5 bg-green-600 hover:bg-green-700 text-white shrink-0" asChild>
                <a href={`tel:${selectedContactData.phone}`}>
                  <Phone className="w-4 h-4" /> Call
                </a>
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 text-muted-foreground shrink-0"
                onClick={() => selectedContactData && void handleCallContact(selectedContactData)}
              >
                <Phone className="w-4 h-4" /> Call
              </Button>
            )
          )}
        </div>
      </header>

      {!selectedContact ? (
        <main className="max-w-3xl mx-auto w-full flex-1 flex flex-col">
          <div className="p-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder={t("messages.searchContacts")} className="pl-9" />
            </div>
          </div>
          {filteredContacts.length === 0 ? (
            <p className="text-center text-muted-foreground py-16">{t("messages.noContacts")}</p>
          ) : (
            <div className="divide-y divide-border">
              {filteredContacts.map(c => (
                <div
                  key={c.id}
                  onClick={() => setSelectedContact(c.id)}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-muted/50 transition-colors cursor-pointer"
                >
                  <Avatar className="w-12 h-12 shrink-0">
                    {c.avatar ? <AvatarImage src={c.avatar} alt={c.name} /> : null}
                    <AvatarFallback className="bg-secondary text-secondary-foreground text-lg">{c.name[0]}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 text-left min-w-0">
                    <p className="font-semibold text-foreground truncate">{c.name}</p>
                    <p className="text-sm text-muted-foreground truncate">{c.lastMessage || "Tap to start chatting"}</p>
                  </div>
                  <div className="shrink-0">
                    {c.phone ? (
                      <Button
                        size="sm"
                        className="gap-1.5 bg-green-600 hover:bg-green-700 text-white"
                        asChild
                      >
                        <a
                          href={`tel:${c.phone}`}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Call ${c.name}`}
                        >
                          <Phone className="w-4 h-4" />
                          <span className="hidden sm:inline">Call</span>
                        </a>
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1.5 text-muted-foreground"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleCallContact(c);
                        }}
                        aria-label={`Call ${c.name}`}
                      >
                        <Phone className="w-4 h-4" />
                        <span className="hidden sm:inline">Call</span>
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      ) : (
        <>
          <main className="flex-1 overflow-y-auto" style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%239C92AC' fill-opacity='0.05'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")" }}>
            <div className="max-w-3xl mx-auto p-4 space-y-1">
              {conversation.length === 0 && (
                <div className="text-center py-16">
                  <div className="inline-block px-4 py-2 rounded-lg bg-muted/80 text-muted-foreground text-sm">{t("messages.noMessages")} 👋</div>
                </div>
              )}
              {conversation.map((m, idx) => {
                const isMine = m.senderId === user?.id;
                const showTime = idx === 0 || conversation[idx - 1]?.senderId !== m.senderId;
                const statusEvent = parseWorkStatusEvent(m.text);
                if (statusEvent) {
                  return (
                    <div key={m.id} className="flex justify-center my-2">
                      <div className="inline-flex flex-col items-center gap-1 px-3.5 py-2 rounded-2xl bg-card border border-border shadow-sm text-xs text-foreground max-w-[85%] text-center">
                        <div className="flex items-center gap-1.5 font-medium">
                          {statusEvent.type === "completed" ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          ) : (
                            <Star className="w-4 h-4 fill-warning text-warning shrink-0" />
                          )}
                          <span>{statusEvent.displayText}</span>
                        </div>
                        <span className="text-[10px] text-muted-foreground">{formatTime(m.timestamp)}</span>
                      </div>
                    </div>
                  );
                }
                const incomingSenderLabel =
                  (!isPlaceholderCustomerName(m.senderName) ? m.senderName : undefined) ||
                  (!isPlaceholderCustomerName(selectedName) ? selectedName : undefined) ||
                  "Customer";
                return (
                  <div key={m.id} className={`flex flex-col ${isMine ? "items-end" : "items-start"} ${showTime ? "mt-3" : "mt-0.5"}`}>
                    {!isMine && showTime && (
                      <span className="text-[11px] font-medium text-muted-foreground ml-1 mb-0.5">
                        {incomingSenderLabel}
                      </span>
                    )}
                    <div className={`max-w-[75%] px-3.5 py-2 rounded-2xl text-sm shadow-sm ${isMine ? "gradient-primary text-primary-foreground rounded-br-md" : "bg-card text-foreground rounded-bl-md border border-border"}`}>
                      <p>{m.text}</p>
                      <div className={`flex items-center gap-1 justify-end mt-0.5 ${isMine ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                        <span className="text-[10px]">{formatTime(m.timestamp)}</span>
                        {isMine && <CheckCheck className="w-3.5 h-3.5" />}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          </main>
          <div className="sticky bottom-0 bg-card/95 backdrop-blur-md border-t border-border p-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
              className="max-w-3xl mx-auto flex gap-2"
            >
              <Input
                value={newMsg}
                onChange={e => setNewMsg(e.target.value)}
                placeholder={t("messages.typeMessage")}
                className="flex-1 rounded-full"
              />
              <Button
                type="submit"
                className="gradient-primary text-primary-foreground rounded-full w-10 h-10 p-0"
                size="icon"
                aria-label="Send message"
                disabled={!newMsg.trim() || sending}
              >
                <Send className="w-4 h-4" />
              </Button>
            </form>
          </div>
        </>
      )}
    </div>
  );
};

export default WorkerMessages;
