import { useState, useRef, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useRequests } from "@/contexts/RequestContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ArrowLeft, Send, CheckCheck, Search, Phone, CheckCircle2, Star } from "lucide-react";
import type { ChatMessage } from "@/contexts/RequestContext";
import { getMessageSeenKey, markSeen } from "@/lib/unread";
import { recordCallHistory, recordMessageHistory } from "@/lib/recentContacts";
import { fetchAllMessagesForUser, subscribeFirestoreMessagesForUser } from "@/lib/firestoreMessages";
import { addWorkHistoryEntry, rateWorkHistoryEntry } from "@/lib/workHistory";
import {
  encodeWorkCompletedMessage,
  encodeWorkRatedMessage,
  formatMessagePreview,
  parseWorkStatusEvent,
} from "@/lib/workStatusEvents";
import { auth } from "@/lib/firebase";
import { toast } from "sonner";

const formatTime = (d: Date) => d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

interface MessageContact {
  id: string;
  name: string;
  avatar?: string;
  skill?: string;
  location?: string;
  phone?: string;
  lastMessage?: string;
  lastTimestamp?: number;
}

const CustomerMessages = () => {
  const { user, getAllWorkers } = useAuth();
  const { sendMessage, getMessagesForConversation } = useRequests();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialUserId = searchParams.get("user");

  const [selectedContact, setSelectedContact] = useState<string | null>(initialUserId);
  const [newMsg, setNewMsg] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [contacts, setContacts] = useState<MessageContact[]>([]);
  const [conversation, setConversation] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [completeDialogOpen, setCompleteDialogOpen] = useState(false);
  const [completionRating, setCompletionRating] = useState(0);
  const [completionReview, setCompletionReview] = useState("");
  const [submittingCompletion, setSubmittingCompletion] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageSeenKey = user?.id ? getMessageSeenKey("customer", user.id) : null;

  useEffect(() => {
    if (initialUserId) {
      setSelectedContact(initialUserId);
    }
  }, [initialUserId]);

  useEffect(() => {
    const loadContacts = async () => {
      if (!user?.id) return;

      const [workers, allMsgs] = await Promise.all([
        getAllWorkers(),
        fetchAllMessagesForUser(user.id),
      ]);

      const contactMap = new Map<string, MessageContact>();
      for (const w of workers) {
        if (w.id === user.id) continue;
        contactMap.set(w.id, {
          id: w.id,
          name: w.name,
          avatar: w.avatar,
          skill: w.skill,
          location: w.location,
          phone: w.phone,
        });
      }

      const missingIds = new Set<string>();
      for (const msg of allMsgs) {
        const partnerId = msg.senderId === user.id ? msg.receiverId : msg.senderId;
        if (!partnerId || partnerId === user.id) continue;
        const isIncoming = msg.senderId === partnerId;
        const ts = msg.timestamp.getTime();
        const preview = formatMessagePreview(msg.text);
        const existing = contactMap.get(partnerId);
        if (existing) {
          if (!existing.lastTimestamp || ts > existing.lastTimestamp) {
            existing.lastMessage = preview;
            existing.lastTimestamp = ts;
          }
          if (isIncoming && msg.senderPhone && !existing.phone) existing.phone = msg.senderPhone;
          if (isIncoming && msg.senderAvatar && !existing.avatar) existing.avatar = msg.senderAvatar;
        } else {
          missingIds.add(partnerId);
          contactMap.set(partnerId, {
            id: partnerId,
            name: (isIncoming && msg.senderName) || "Worker",
            phone: isIncoming ? msg.senderPhone : undefined,
            avatar: isIncoming ? msg.senderAvatar : undefined,
            lastMessage: preview,
            lastTimestamp: ts,
          });
        }
      }

      if (initialUserId && !contactMap.has(initialUserId)) {
        missingIds.add(initialUserId);
        contactMap.set(initialUserId, { id: initialUserId, name: "Worker" });
      }

      if (missingIds.size > 0) {
        const { data: profiles } = await supabase
          .from("profiles_public")
          .select("user_id, name, avatar_url")
          .in("user_id", Array.from(missingIds));
        for (const p of profiles || []) {
          const entry = contactMap.get(p.user_id);
          if (entry) {
            entry.name = p.name || entry.name;
            entry.avatar = p.avatar_url || entry.avatar;
          }
        }
      }

      const sorted = Array.from(contactMap.values()).sort((a, b) => {
        if (a.lastTimestamp && b.lastTimestamp) return b.lastTimestamp - a.lastTimestamp;
        if (a.lastTimestamp) return -1;
        if (b.lastTimestamp) return 1;
        return a.name.localeCompare(b.name);
      });

      setContacts(sorted);
    };

    void loadContacts();
    if (!user?.id) return;
    if (auth.currentUser?.uid === user.id) {
      return subscribeFirestoreMessagesForUser(user.id, () => {
        void loadContacts();
      });
    }
  }, [user?.id, getAllWorkers, initialUserId]);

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

  const filteredContacts = contacts.filter(c =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (c.skill || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversation.length]);

  useEffect(() => {
    if (!messageSeenKey) return;
    markSeen(messageSeenKey);
  }, [messageSeenKey, selectedContact, conversation.length]);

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
      recordMessageHistory(user.id, selectedContact, text);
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

  const selectedContactData = contacts.find(c => c.id === selectedContact);

  const handleCompleteAndRateFromChat = async () => {
    if (!user?.id || !selectedContact || submittingCompletion) return;
    setSubmittingCompletion(true);
    try {
      const workerInfo = selectedContactData || {
        id: selectedContact,
        name: "Worker",
        skill: "General Work",
        location: "",
      };
      const entry = addWorkHistoryEntry(
        user.id,
        {
          id: workerInfo.id,
          name: workerInfo.name,
          avatar: workerInfo.avatar,
          phone: workerInfo.phone,
          skill: workerInfo.skill || "General Work",
          location: workerInfo.location || "",
        },
        {
          name: user.name,
          avatar: user.avatar,
          phone: user.phone,
        }
      );

      const completedMsg = encodeWorkCompletedMessage({
        entryId: entry.id,
        workType: workerInfo.skill || "General Work",
        location: workerInfo.location || "",
      });

      await sendMessage({
        senderId: user.id,
        receiverId: selectedContact,
        text: completedMsg,
        senderName: user.name,
        senderPhone: user.phone,
        senderAvatar: user.avatar,
      });

      let latestPreview = formatMessagePreview(completedMsg);

      if (completionRating >= 1) {
        rateWorkHistoryEntry(user.id, entry.id, completionRating, completionReview);
        const ratedMsg = encodeWorkRatedMessage({
          entryId: entry.id,
          rating: completionRating,
          review: completionReview,
        });
        await sendMessage({
          senderId: user.id,
          receiverId: selectedContact,
          text: ratedMsg,
          senderName: user.name,
          senderPhone: user.phone,
          senderAvatar: user.avatar,
        });
        latestPreview = formatMessagePreview(ratedMsg);
      }

      recordMessageHistory(user.id, selectedContact, latestPreview);
      setContacts((prev) =>
        prev.map((c) =>
          c.id === selectedContact
            ? { ...c, lastMessage: latestPreview, lastTimestamp: Date.now() }
            : c
        )
      );

      const msgs = await getMessagesForConversation(user.id, selectedContact);
      if (msgs.length > 0) setConversation(msgs);

      setCompleteDialogOpen(false);
      setCompletionRating(0);
      setCompletionReview("");
      toast.success(
        completionRating >= 1
          ? "Work marked completed & rating sent to worker!"
          : "Work marked as completed!"
      );
    } catch (err) {
      console.error("Failed to mark work completed:", err);
      toast.error("Could not update work status. Please try again.");
    } finally {
      setSubmittingCompletion(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col h-screen">
      <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-md border-b border-border px-4 py-3">
        <div className="flex items-center justify-between gap-2 max-w-3xl mx-auto">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button variant="ghost" size="icon" onClick={() => selectedContact ? setSelectedContact(null) : navigate("/customer/dashboard")}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            {selectedContact ? (
              <button
                type="button"
                onClick={() => navigate(`/customer/worker/${selectedContact}`)}
                className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-85 transition-opacity"
              >
                <Avatar className="w-9 h-9 shrink-0">
                  {selectedContactData?.avatar ? <AvatarImage src={selectedContactData.avatar} /> : null}
                  <AvatarFallback className="gradient-primary text-primary-foreground">{selectedContactData?.name?.[0] || "W"}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="font-heading font-semibold text-foreground text-sm truncate">{selectedContactData?.name || "Worker"}</p>
                  <p className="text-xs text-muted-foreground truncate">{selectedContactData?.skill || "Direct message"}</p>
                </div>
              </button>
            ) : (
              <h1 className="font-heading font-bold text-foreground">{t("messages.title")}</h1>
            )}
          </div>
          {selectedContact && (
            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="gap-1.5 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10"
                onClick={() => setCompleteDialogOpen(true)}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span className="hidden sm:inline">Mark Done</span>
              </Button>
              {selectedContactData?.phone ? (
                <Button size="sm" className="gap-1.5 bg-green-600 hover:bg-green-700 text-white shrink-0" asChild>
                  <a
                    href={`tel:${selectedContactData.phone}`}
                    onClick={() => {
                      if (user?.id && selectedContactData) {
                        recordCallHistory(user.id, {
                          id: selectedContactData.id,
                          name: selectedContactData.name,
                          phone: selectedContactData.phone,
                        });
                      }
                    }}
                  >
                    <Phone className="w-4 h-4" /> Call
                  </a>
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5 text-muted-foreground shrink-0"
                  onClick={() => toast.info("Worker phone number is not available.")}
                >
                  <Phone className="w-4 h-4" /> Call
                </Button>
              )}
            </div>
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
                <button key={c.id} onClick={() => setSelectedContact(c.id)}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-muted/50 transition-colors">
                  <Avatar className="w-12 h-12">
                    {c.avatar ? <AvatarImage src={c.avatar} /> : null}
                    <AvatarFallback className="gradient-primary text-primary-foreground text-lg">{c.name[0]}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 text-left min-w-0">
                    <p className="font-semibold text-foreground truncate">{c.name}</p>
                    <p className="text-sm text-muted-foreground truncate">
                      {c.lastMessage || c.skill || "Tap to start chatting"}
                    </p>
                  </div>
                </button>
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
                return (
                  <div key={m.id} className={`flex ${isMine ? "justify-end" : "justify-start"} ${showTime ? "mt-3" : "mt-0.5"}`}>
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

      <Dialog open={completeDialogOpen} onOpenChange={setCompleteDialogOpen}>
        <DialogContent className="rounded-2xl max-w-md">
          <DialogHeader>
            <DialogTitle>Mark Work Completed</DialogTitle>
            <DialogDescription>
              Confirm completed work with {selectedContactData?.name || "this worker"} and optionally leave a rating.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div>
              <p className="text-sm font-medium text-foreground mb-2">Rating (optional)</p>
              <div className="flex items-center gap-1.5" role="group" aria-label="Worker rating">
                {[1, 2, 3, 4, 5].map((starValue) => (
                  <button
                    key={starValue}
                    type="button"
                    aria-label={`Rate ${starValue} star${starValue > 1 ? "s" : ""}`}
                    onClick={() => setCompletionRating(starValue)}
                    className="p-1 rounded-md hover:bg-muted transition-colors"
                  >
                    <Star
                      className={`w-7 h-7 ${
                        completionRating >= starValue
                          ? "fill-warning text-warning"
                          : "text-muted-foreground/35"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <Textarea
              placeholder="Share feedback about the work (optional)"
              value={completionReview}
              onChange={(e) => setCompletionReview(e.target.value)}
              rows={3}
            />
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setCompleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              className="gradient-primary text-primary-foreground gap-1.5"
              onClick={() => void handleCompleteAndRateFromChat()}
              disabled={submittingCompletion}
            >
              <CheckCircle2 className="w-4 h-4" />
              {completionRating >= 1 ? "Complete & Submit Rating" : "Mark Completed"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CustomerMessages;
