import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, type User as AppUser } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Phone, PhoneOff, MessageSquare } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { parseWorkSkills, WorkSkillIcon } from "@/lib/workSymbols";
import { recordCallHistory } from "@/lib/recentContacts";
import CustomerAndroidBottomNav from "@/components/customer/CustomerAndroidBottomNav";

const CustomerCalls = () => {
  const navigate = useNavigate();
  const { user, getAllWorkers } = useAuth();
  const { t, tSkill } = useLanguage();
  const [contacts, setContacts] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const workers = await getAllWorkers();
      setContacts(workers.filter(w => w.id !== user?.id));
      setLoading(false);
    };
    load();
  }, [user?.id, getAllWorkers]);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-md border-b border-border px-4 py-3">
        <div className="flex items-center gap-3 max-w-2xl mx-auto">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="font-heading font-bold text-foreground">{t("common.calls")}</h1>
        </div>
      </header>
      <main className="max-w-2xl mx-auto p-4 pb-24 space-y-3">
        <p className="text-xs text-muted-foreground px-1">
          {t("calls.subtitle")}
        </p>
        {loading ? (
          <p className="text-center text-muted-foreground py-12">{t("common.loading")}</p>
        ) : contacts.length === 0 ? (
          <div className="glass-card rounded-2xl p-10 text-center">
            <PhoneOff className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
            <p className="font-medium text-foreground">{t("calls.noWorkers")}</p>
            <p className="text-sm text-muted-foreground">
              {t("calls.noWorkersSub")}
            </p>
          </div>
        ) : (
          contacts.map((c, i) => {
            const canCall = !!c.phone;
            return (
              <motion.div
                key={c.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                className="glass-card rounded-2xl p-4 flex items-center gap-3"
              >
                <Avatar className="w-12 h-12">
                  {c.avatar ? <AvatarImage src={c.avatar} alt={c.name} /> : null}
                  <AvatarFallback className="gradient-primary text-primary-foreground">
                    {c.name[0]}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-foreground truncate">
                    {c.name && c.name !== "Worker" ? c.name : t("common.worker")}
                  </p>
                  <div className="flex flex-wrap gap-1 mt-0.5">
                    {parseWorkSkills(c.skill).length > 0 ? (
                      parseWorkSkills(c.skill).map((s) => (
                        <span key={s} className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <WorkSkillIcon skill={s} className="w-3 h-3 text-primary shrink-0" />
                          <span>{tSkill(s)}</span>
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-muted-foreground">{t("common.worker")}</span>
                    )}
                  </div>
                  <p className="text-[11px] mt-0.5 flex items-center gap-1">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        c.status === "available"
                          ? "bg-green-500"
                          : c.status === "busy"
                          ? "bg-yellow-500"
                          : "bg-muted-foreground/50"
                      }`}
                    />
                    <span className="text-muted-foreground">
                      {t(`status.${c.status || "offline"}`)}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`/customer/messages?user=${c.id}`)}
                    className="gap-1.5"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span className="hidden sm:inline">{t("common.message")}</span>
                  </Button>
                  {canCall ? (
                    <Button
                      asChild
                      size="sm"
                      className="gap-2 bg-green-600 hover:bg-green-700 text-white"
                    >
                      <a
                        href={`tel:${c.phone}`}
                        onClick={() => {
                          if (user?.id) {
                            recordCallHistory(user.id, {
                              id: c.id,
                              name: c.name,
                              phone: c.phone,
                            });
                          }
                        }}
                      >
                        <Phone className="w-4 h-4" /> {t("common.call")}
                      </a>
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toast.info(t("dash.workerPhoneUnavailable"))}
                      className="gap-2 text-muted-foreground"
                    >
                      <Phone className="w-4 h-4" /> {t("common.call")}
                    </Button>
                  )}
                </div>
              </motion.div>
            );
          })
        )}
      </main>
      <CustomerAndroidBottomNav />
    </div>
  );
};

export default CustomerCalls;
