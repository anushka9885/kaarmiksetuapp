import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useRequests } from "@/contexts/RequestContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { motion } from "framer-motion";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  MapPin,
  Star,
  CheckCircle2,
  Clock3,
  MessageSquare,
  Calendar,
} from "lucide-react";
import { fetchConnectedCustomerPhones } from "@/lib/customerPhone";
import {
  fetchAllMessagesForUser,
  subscribeFirestoreMessagesForUser,
} from "@/lib/firestoreMessages";
import { getWorkHistoryForWorker } from "@/lib/workHistory";
import {
  buildWorkerHistoryRecords,
  type WorkerHistoryRecord,
} from "@/lib/workerHistoryAggregator";
import { auth } from "@/lib/firebase";
import WorkerAndroidBottomNav from "@/components/worker/WorkerAndroidBottomNav";

type HistoryFilter = "all" | "completed" | "not_completed";

const WorkerHistory = () => {
  const { user } = useAuth();
  const { getRequestsForUser } = useRequests();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [history, setHistory] = useState<WorkerHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<HistoryFilter>("all");

  const loadHistory = useCallback(async () => {
    if (!user?.id) {
      setHistory([]);
      setLoading(false);
      return;
    }

    try {
      const [reqs, allMsgs] = await Promise.all([
        getRequestsForUser(user.id, "worker"),
        fetchAllMessagesForUser(user.id),
      ]);
      const directEntries = getWorkHistoryForWorker(user.id);

      const idSet = new Set<string>();
      for (const r of reqs) {
        if (r.customerId && r.customerId !== user.id) idSet.add(r.customerId);
      }
      for (const d of directEntries) {
        if (d.customerId && d.customerId !== user.id) idSet.add(d.customerId);
      }
      for (const m of allMsgs) {
        const pid = m.senderId === user.id ? m.receiverId : m.senderId;
        if (pid && pid !== user.id) idSet.add(pid);
      }

      const ids = Array.from(idSet);
      let publicProfiles: Array<{
        user_id: string;
        name?: string | null;
        avatar_url?: string | null;
      }> = [];
      let connectedProfiles: Array<{
        user_id: string;
        name?: string | null;
        phone?: string | null;
        avatar_url?: string | null;
      }> = [];
      let phoneMap: Record<string, string> = {};

      if (ids.length > 0) {
        const [publicRes, connectedRes, resolvedPhones] = await Promise.all([
          supabase
            .from("profiles_public")
            .select("user_id, name, avatar_url")
            .in("user_id", ids),
          !isSupabaseConfigured
            ? supabase
                .from("connected_customer_profiles")
                .select("user_id, name, phone, avatar_url")
                .in("user_id", ids)
            : Promise.resolve({ data: [] }),
          fetchConnectedCustomerPhones(user.id, ids),
        ]);
        publicProfiles = (publicRes.data || []) as typeof publicProfiles;
        connectedProfiles = (connectedRes.data || []) as typeof connectedProfiles;
        phoneMap = resolvedPhones;
      }

      const records = buildWorkerHistoryRecords({
        workerId: user.id,
        workerSkill: user.skill || "General Work",
        workerLocation: user.location || "",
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
        directEntries,
        publicProfiles,
        connectedProfiles,
        connectedPhones: phoneMap,
      });

      setHistory(records);
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.skill, user?.location, getRequestsForUser]);

  useEffect(() => {
    void loadHistory();
    if (!user?.id) return;

    const handleRefresh = () => {
      void loadHistory();
    };
    window.addEventListener("focus", handleRefresh);
    window.addEventListener("storage", handleRefresh);

    let unsub: (() => void) | undefined;
    if (auth.currentUser?.uid === user.id) {
      unsub = subscribeFirestoreMessagesForUser(user.id, () => {
        void loadHistory();
      });
    }

    return () => {
      window.removeEventListener("focus", handleRefresh);
      window.removeEventListener("storage", handleRefresh);
      unsub?.();
    };
  }, [user?.id, loadHistory]);

  const summary = useMemo(() => {
    const completed = history.filter((r) => r.isCompleted);
    const notCompleted = history.filter((r) => !r.isCompleted);
    const rated = completed.filter(
      (r) => typeof r.rating === "number" && r.rating > 0
    );
    const avg =
      rated.length > 0
        ? (
            rated.reduce((sum, r) => sum + (r.rating || 0), 0) / rated.length
          ).toFixed(1)
        : "N/A";
    return {
      completedCount: completed.length,
      notCompletedCount: notCompleted.length,
      averageRating: avg,
      ratedCount: rated.length,
    };
  }, [history]);

  const filteredHistory = useMemo(() => {
    if (filter === "completed") return history.filter((r) => r.isCompleted);
    if (filter === "not_completed") return history.filter((r) => !r.isCompleted);
    return history;
  }, [history, filter]);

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
          <h1 className="font-heading font-bold text-foreground">
            {t("history.title")}
          </h1>
        </div>
      </header>

      <main className="max-w-2xl mx-auto p-4 pb-24 space-y-4">
        {/* Compact Summary Strip */}
        <section
          aria-label="Work history summary"
          className="grid grid-cols-3 gap-2.5"
        >
          <div className="rounded-2xl bg-card border border-border/80 p-3 text-center">
            <p className="text-lg font-heading font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {summary.completedCount}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">{t("dash.completed")}</p>
          </div>
          <div className="rounded-2xl bg-card border border-border/80 p-3 text-center">
            <p className="text-lg font-heading font-bold text-amber-600 dark:text-amber-400 tabular-nums">
              {summary.notCompletedCount}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">{t("dash.notCompleted")}</p>
          </div>
          <div className="rounded-2xl bg-card border border-border/80 p-3 text-center">
            <p className="text-lg font-heading font-bold text-foreground tabular-nums flex items-center justify-center gap-1">
              <Star className="w-4 h-4 fill-warning text-warning" />
              <span>{summary.averageRating === "N/A" ? t("common.na") : summary.averageRating}</span>
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {summary.ratedCount > 0
                ? `${summary.ratedCount} ${t("history.ratings")}`
                : t("dash.avgRating")}
            </p>
          </div>
        </section>

        {/* Filter Controls */}
        <div
          role="tablist"
          aria-label={t("history.title")}
          className="flex items-center gap-2"
        >
          {(
            [
              { key: "all", label: `${t("common.all")} (${history.length})` },
              { key: "completed", label: `${t("dash.completed")} (${summary.completedCount})` },
              {
                key: "not_completed",
                label: `${t("dash.notCompleted")} (${summary.notCompletedCount})`,
              },
            ] as const
          ).map((tab) => (
            <Button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={filter === tab.key}
              size="sm"
              variant={filter === tab.key ? "default" : "outline"}
              className="rounded-xl text-xs h-8"
              onClick={() => setFilter(tab.key)}
            >
              {tab.label}
            </Button>
          ))}
        </div>

        {loading ? (
          <p className="text-center text-muted-foreground py-16">
            {t("common.loading")}
          </p>
        ) : filteredHistory.length === 0 ? (
          <div className="text-center py-16 px-4 text-muted-foreground">
            <Clock3 className="w-10 h-10 mx-auto mb-3 opacity-35" />
            <p className="font-medium text-foreground">{t("history.noHistory")}</p>
            <p className="text-sm mt-1">
              {t("history.workerEmptyHint")}
            </p>
          </div>
        ) : (
          filteredHistory.map((r, i) => (
            <motion.article
              key={r.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="glass-card rounded-2xl p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar className="w-11 h-11 shrink-0">
                    {r.customerAvatar ? (
                      <AvatarImage src={r.customerAvatar} alt={r.customerName} />
                    ) : null}
                    <AvatarFallback className="bg-primary/12 text-primary font-semibold">
                      {r.customerName[0] || "C"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <h2 className="font-semibold text-foreground truncate">
                      {r.customerName}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground mt-0.5">
                      {r.source === "request" && r.location ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {r.location}
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {r.timestamp.toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>

                {r.isCompleted ? (
                  <Badge
                    variant="secondary"
                    className="shrink-0 gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-xs font-medium"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {t("dash.completed")}
                  </Badge>
                ) : (
                  <Badge
                    variant="secondary"
                    className="shrink-0 gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-medium"
                  >
                    <Clock3 className="w-3.5 h-3.5" />
                    {t("dash.notCompleted")}
                  </Badge>
                )}
              </div>

              {r.lastMessage && !r.isCompleted ? (
                <p className="text-xs text-muted-foreground bg-muted/45 rounded-xl px-3 py-2 truncate">
                  {t("history.lastMessage")}: {r.lastMessage}
                </p>
              ) : null}

              <div className="flex items-center justify-between gap-3 pt-1 border-t border-border/60">
                <div className="min-w-0">
                  {typeof r.rating === "number" && r.rating > 0 ? (
                    <div className="space-y-1">
                      <div className="flex items-center gap-1">
                        {Array.from({ length: 5 }).map((_, j) => (
                          <Star
                            key={j}
                            className={`w-4 h-4 ${
                              j < r.rating!
                                ? "fill-warning text-warning"
                                : "text-muted-foreground/30"
                            }`}
                          />
                        ))}
                        <span className="text-xs font-semibold text-foreground ml-1 tabular-nums">
                          {r.rating}/5
                        </span>
                      </div>
                      {r.review ? (
                        <p className="text-xs text-muted-foreground italic break-words">
                          &ldquo;{r.review}&rdquo;
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {t("history.notRatedYet")}
                    </span>
                  )}
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="gap-1.5 rounded-xl shrink-0"
                  onClick={() => navigate(`/worker/messages?user=${r.customerId}`)}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  {t("common.chat")}
                </Button>
              </div>
            </motion.article>
          ))
        )}
      </main>
      <WorkerAndroidBottomNav />
    </div>
  );
};

export default WorkerHistory;
