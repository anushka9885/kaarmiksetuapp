import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useRequests } from "@/contexts/RequestContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { motion } from "framer-motion";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, MapPin, Wrench, Star } from "lucide-react";
import type { JobRequest } from "@/contexts/RequestContext";

const WorkerHistory = () => {
  const { user } = useAuth();
  const { getRequestsForUser } = useRequests();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [history, setHistory] = useState<JobRequest[]>([]);

  useEffect(() => {
    if (user?.id) {
      getRequestsForUser(user.id, "worker").then(data => {
        setHistory(data.filter(r => r.status !== "pending"));
      });
    }
  }, [user?.id, getRequestsForUser]);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-md border-b border-border px-4 py-3">
        <div className="flex items-center gap-3 max-w-2xl mx-auto">
          <Button variant="ghost" size="icon" onClick={() => navigate("/worker/dashboard")}><ArrowLeft className="w-5 h-5" /></Button>
          <h1 className="font-heading font-bold text-foreground">{t("history.title")}</h1>
        </div>
      </header>
      <main className="max-w-2xl mx-auto p-4 space-y-4">
        {history.length === 0 ? (
          <p className="text-center text-muted-foreground py-16">{t("history.noHistory")}</p>
        ) : (
          history.map((r, i) => (
            <motion.div key={r.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-medium text-foreground">{r.customerName}</h3>
                <Badge variant="secondary" className="capitalize text-xs">{t(`status.${r.status}`)}</Badge>
              </div>
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <span className="flex items-center gap-1"><Wrench className="w-3.5 h-3.5" />{r.workType}</span>
                <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{r.location}</span>
              </div>
              {r.rating && (
                <div className="flex items-center gap-1 mt-2">
                  {Array.from({ length: 5 }).map((_, j) => (
                    <Star key={j} className={`w-4 h-4 ${j < r.rating! ? "fill-warning text-warning" : "text-muted-foreground/30"}`} />
                  ))}
                  {r.review && <span className="text-xs text-muted-foreground ml-2">"{r.review}"</span>}
                </div>
              )}
            </motion.div>
          ))
        )}
      </main>
    </div>
  );
};

export default WorkerHistory;
