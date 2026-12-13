import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, type User as AppUser } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ArrowLeft, Heart, MapPin, MessageSquare, Phone } from "lucide-react";
import { motion } from "framer-motion";
import WorkerCardSkeleton from "@/components/WorkerCardSkeleton";
import { getSavedWorkerIds, toggleSavedWorker } from "@/lib/savedWorkers";
import { parseWorkSkills, WorkSkillIcon } from "@/lib/workSymbols";
import { recordCallHistory } from "@/lib/recentContacts";
import CustomerAndroidBottomNav from "@/components/customer/CustomerAndroidBottomNav";
import { toast } from "sonner";

export default function CustomerSavedWorkers() {
  const navigate = useNavigate();
  const { user, getAllWorkers } = useAuth();
  const { t, tSkill } = useLanguage();
  const [workers, setWorkers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      if (!user?.id) {
        setLoading(false);
        return;
      }
      const [savedIds, all] = await Promise.all([
        getSavedWorkerIds(user.id),
        getAllWorkers(),
      ]);
      const idSet = new Set(savedIds);
      setWorkers(all.filter(w => idSet.has(w.id)));
      setLoading(false);
    })();
  }, [user?.id, getAllWorkers]);

  const handleUnlike = async (e: React.MouseEvent, workerId: string) => {
    e.stopPropagation();
    if (!user?.id) return;
    const nextSaved = await toggleSavedWorker(user.id, workerId);
    if (!nextSaved) {
      setWorkers(prev => prev.filter(w => w.id !== workerId));
      toast.success("Removed from saved");
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-md border-b border-border px-4 py-3">
        <div className="flex items-center gap-3 max-w-3xl mx-auto">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="w-5 h-5" /></Button>
          <h1 className="font-heading font-bold text-foreground flex items-center gap-2"><Heart className="w-5 h-5 text-primary" /> {t("common.likedWorkers")}</h1>
        </div>
      </header>
      <main className="max-w-3xl mx-auto p-4 pb-24 space-y-3">
        {loading ? (
          <div className="grid sm:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, i) => <WorkerCardSkeleton key={i} />)}
          </div>
        ) : workers.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <Heart className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>{t("saved.empty")}</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {workers.map((w, i) => {
              const skills = parseWorkSkills(w.skill);
              return (
                <motion.div key={w.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                  onClick={() => navigate(`/customer/worker/${w.id}`)}
                  className="glass-card rounded-2xl p-5 cursor-pointer hover:border-primary/30 transition-all flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar className="w-12 h-12">
                          {w.avatar ? <AvatarImage src={w.avatar} alt={w.name} /> : null}
                          <AvatarFallback className="gradient-primary text-primary-foreground">{w.name[0]}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <h4 className="font-medium text-foreground truncate">
                            {w.name && w.name !== "Worker" ? w.name : t("common.worker")}
                          </h4>
                          <p className="text-xs text-muted-foreground">{t(`status.${w.status || "offline"}`)}</p>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(e) => handleUnlike(e, w.id)}
                        aria-label="Remove from liked workers"
                        title="Remove from liked workers"
                      >
                        <Heart className="w-4 h-4 fill-primary text-primary" />
                      </Button>
                    </div>
                    {skills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {skills.map(s => (
                          <span key={s} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/10 text-primary text-xs font-medium">
                            <WorkSkillIcon skill={s} className="w-3 h-3 shrink-0" />
                            <span>{tSkill(s)}</span>
                          </span>
                        ))}
                      </div>
                    )}
                    {w.location && (
                      <p className="text-sm text-muted-foreground flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" />{w.location}</p>
                    )}
                  </div>
                  <div className="mt-4 pt-3 border-t border-border/60 flex gap-2">
                    <Button
                      size="sm"
                      className="flex-1 gradient-primary text-primary-foreground gap-1.5"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/customer/messages?user=${w.id}`);
                      }}
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> {t("common.message")}
                    </Button>
                    {w.phone ? (
                      <Button
                        size="sm"
                        className="flex-1 gap-1.5 bg-green-600 hover:bg-green-700 text-white"
                        asChild
                      >
                        <a
                          href={`tel:${w.phone}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (user?.id) {
                              recordCallHistory(user.id, {
                                id: w.id,
                                name: w.name,
                                phone: w.phone,
                              });
                            }
                          }}
                        >
                          <Phone className="w-3.5 h-3.5" /> {t("common.call")}
                        </a>
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 gap-1.5 text-muted-foreground"
                        onClick={(e) => {
                          e.stopPropagation();
                          toast.info(t("dash.workerPhoneUnavailable"));
                        }}
                      >
                        <Phone className="w-3.5 h-3.5" /> {t("common.call")}
                      </Button>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </main>
      <CustomerAndroidBottomNav />
    </div>
  );
}
