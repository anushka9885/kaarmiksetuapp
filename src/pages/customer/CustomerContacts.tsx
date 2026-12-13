import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ArrowLeft, MessageSquare, Phone, Clock } from "lucide-react";
import { toast } from "sonner";
import { parseWorkSkills, WorkSkillIcon } from "@/lib/workSymbols";
import {
  getRecentContacts,
  recordCallHistory,
  type RecentContact,
} from "@/lib/recentContacts";
import CustomerAndroidBottomNav from "@/components/customer/CustomerAndroidBottomNav";

const formatRecentTime = (timestamp: number) => {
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

const CustomerContacts = () => {
  const { user, getAllWorkers } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [contacts, setContacts] = useState<RecentContact[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!user?.id) {
        if (active) {
          setContacts([]);
          setLoading(false);
        }
        return;
      }
      const workers = await getAllWorkers();
      const recent = await getRecentContacts(user.id, workers);
      if (active) {
        setContacts(recent);
        setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [user?.id, getAllWorkers]);

  const handleCallRecorded = (contact: RecentContact) => {
    if (!user?.id) return;
    recordCallHistory(user.id, {
      id: contact.id,
      name: contact.name,
      phone: contact.phone,
    });
    const now = Date.now();
    setContacts((prev) =>
      prev
        .map((c) =>
          c.id === contact.id
            ? {
                ...c,
                hasCall: true,
                lastCallAt: now,
                lastActivityAt: now,
                lastActivityType: "call" as const,
              }
            : c
        )
        .sort((a, b) => b.lastActivityAt - a.lastActivityAt)
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-md border-b border-border px-4 py-3">
        <div className="flex items-center gap-3 max-w-2xl mx-auto">
          <Button variant="ghost" size="icon" onClick={() => navigate("/customer/dashboard")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="font-heading font-bold text-foreground">{t("contacts.title")}</h1>
        </div>
      </header>
      <main className="max-w-2xl mx-auto p-4 pb-24 space-y-2">
        {loading ? (
          <p className="text-center text-muted-foreground py-16">{t("common.loading")}</p>
        ) : contacts.length === 0 ? (
          <div className="text-center py-16 px-4">
            <Clock className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
            <p className="font-medium text-foreground">{t("contacts.noContacts")}</p>
            <p className="text-sm text-muted-foreground mt-1">
              Workers you call or message will appear here.
            </p>
          </div>
        ) : (
          contacts.map((c) => {
            const skills = parseWorkSkills(c.skill);
            return (
              <div
                key={c.id}
                className="glass-card flex items-center justify-between gap-3 p-3.5 rounded-xl hover:border-primary/30 transition-colors cursor-pointer"
                onClick={() => navigate(`/customer/worker/${c.id}`)}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar>
                    {c.avatar ? <AvatarImage src={c.avatar} alt={c.name} /> : null}
                    <AvatarFallback className="gradient-primary text-primary-foreground">
                      {c.name[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="font-medium text-foreground truncate">{c.name}</p>
                    {skills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-0.5">
                        {skills.map((s) => (
                          <span
                            key={s}
                            className="inline-flex items-center gap-1 text-xs text-muted-foreground"
                          >
                            <WorkSkillIcon skill={s} className="w-3 h-3 text-primary shrink-0" />
                            <span>{s}</span>
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-muted-foreground">
                      {c.hasCall && (
                        <span className="inline-flex items-center gap-1 text-green-600 dark:text-green-400">
                          <Phone className="w-3 h-3" />
                          <span>Called</span>
                        </span>
                      )}
                      {c.hasMessage && (
                        <span className="inline-flex items-center gap-1 text-primary">
                          <MessageSquare className="w-3 h-3" />
                          <span className="truncate max-w-[160px]">
                            {c.lastMessageText ? `"${c.lastMessageText}"` : "Messaged"}
                          </span>
                        </span>
                      )}
                      <span>• {formatRecentTime(c.lastActivityAt)}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/customer/messages?user=${c.id}`);
                    }}
                    aria-label={`Message ${c.name}`}
                  >
                    <MessageSquare className="w-4 h-4" />
                  </Button>
                  {c.phone ? (
                    <Button
                      size="sm"
                      className="bg-green-600 hover:bg-green-700 text-white"
                      asChild
                    >
                      <a
                        href={`tel:${c.phone}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCallRecorded(c);
                        }}
                        aria-label={`Call ${c.name}`}
                      >
                        <Phone className="w-4 h-4" />
                      </a>
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-muted-foreground"
                      onClick={(e) => {
                        e.stopPropagation();
                        toast.info("Worker phone number is not available.");
                      }}
                      aria-label={`Call ${c.name}`}
                    >
                      <Phone className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </main>
      <CustomerAndroidBottomNav />
    </div>
  );
};

export default CustomerContacts;
