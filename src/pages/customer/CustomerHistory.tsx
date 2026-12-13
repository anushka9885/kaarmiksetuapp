import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, type User as AppUser } from "@/contexts/AuthContext";
import { useRequests } from "@/contexts/RequestContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { motion, AnimatePresence } from "framer-motion";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  ArrowLeft, MapPin, Star, MessageSquare, RotateCcw, Flag,
  CheckCircle2, Calendar, Clock, Phone
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import type { JobRequest } from "@/contexts/RequestContext";
import { haptic } from "@/lib/haptics";
import { parseBookingSchedule } from "@/lib/bookingSchedule";
import { parseWorkSkills, WorkSkillIcon } from "@/lib/workSymbols";
import {
  getWorkHistory,
  rateWorkHistoryEntry,
  type WorkHistoryEntry,
} from "@/lib/workHistory";
import { recordCallHistory } from "@/lib/recentContacts";
import {
  encodeWorkCompletedMessage,
  encodeWorkRatedMessage,
} from "@/lib/workStatusEvents";
import CustomerAndroidBottomNav from "@/components/customer/CustomerAndroidBottomNav";

const STATUS_LABEL: Record<string, string> = {
  pending: "Requested",
  accepted: "Accepted",
  in_progress: "Accepted",
  completed: "Completed",
  rejected: "Rejected",
};

interface HistoryDisplayItem {
  id: string;
  source: "direct" | "request";
  workerId: string;
  workerName: string;
  workerAvatar?: string;
  workerPhone?: string;
  workType: string;
  location: string;
  status: string;
  timestamp: number;
  rating?: number;
  review?: string;
  scheduledDate?: string | null;
  scheduledTime?: string | null;
}

const CustomerHistory = () => {
  const { user, getAllWorkers } = useAuth();
  const { getRequestsForUser, completeRequest, rateRequest, sendMessage } = useRequests();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [items, setItems] = useState<HistoryDisplayItem[]>([]);
  const [ratingData, setRatingData] = useState<Record<string, { rating: number; review: string }>>({});
  const [reportData, setReportData] = useState<{ id: string; workerId: string; reason: string; details: string } | null>(null);
  const [showSuccess, setShowSuccess] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    if (!user?.id) return;
    const [reqs, workers] = await Promise.all([
      getRequestsForUser(user.id, "customer"),
      getAllWorkers(),
    ]);
    const directEntries: WorkHistoryEntry[] = getWorkHistory(user.id);
    const workerMap = new Map<string, AppUser>(workers.map((w) => [w.id, w]));

    const directItems: HistoryDisplayItem[] = directEntries.map((entry) => {
      const w = workerMap.get(entry.workerId);
      return {
        id: entry.id,
        source: "direct",
        workerId: entry.workerId,
        workerName: w?.name || entry.workerName,
        workerAvatar: w?.avatar || entry.workerAvatar,
        workerPhone: w?.phone || entry.workerPhone,
        workType: w?.skill || entry.workType,
        location: w?.location || entry.location,
        status: "completed",
        timestamp: new Date(entry.completedAt).getTime(),
        rating: entry.rating,
        review: entry.review,
      };
    });

    const requestItems: HistoryDisplayItem[] = reqs.map((r: JobRequest) => {
      const w = workerMap.get(r.workerId);
      return {
        id: r.id,
        source: "request",
        workerId: r.workerId,
        workerName: w?.name || r.workerName,
        workerAvatar: w?.avatar,
        workerPhone: w?.phone,
        workType: r.workType || w?.skill || "",
        location: r.location || w?.location || "",
        status: r.status,
        timestamp: r.updatedAt.getTime(),
        rating: r.rating,
        review: r.review,
        scheduledDate: r.scheduledDate,
        scheduledTime: r.scheduledTime,
      };
    });

    const combined = [...directItems, ...requestItems].sort(
      (a, b) => b.timestamp - a.timestamp
    );
    setItems(combined);
  }, [user?.id, getRequestsForUser, getAllWorkers]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleRate = async (item: HistoryDisplayItem) => {
    const data = ratingData[item.id];
    if (!data?.rating) {
      toast.error("Please select a star rating first");
      return;
    }
    try {
      if (item.source === "direct") {
        if (!user?.id) return;
        rateWorkHistoryEntry(user.id, item.id, data.rating, data.review || "");
      } else {
        await rateRequest(item.id, data.rating, data.review || "");
      }

      if (user?.id) {
        await sendMessage({
          senderId: user.id,
          receiverId: item.workerId,
          text: encodeWorkRatedMessage({
            entryId: item.id,
            rating: data.rating,
            review: data.review || "",
          }),
          senderName: user.name,
          senderPhone: user.phone,
          senderAvatar: user.avatar,
        }).catch(() => {
          // Rating already saved locally / remotely
        });
      }

      toast.success("Review submitted!");
      setRatingData((prev) => {
        const n = { ...prev };
        delete n[item.id];
        return n;
      });
      await loadHistory();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to submit review";
      toast.error(message);
    }
  };

  const handleComplete = async (item: HistoryDisplayItem) => {
    haptic([10, 30, 10]);
    await completeRequest(item.id);
    if (user?.id) {
      await sendMessage({
        senderId: user.id,
        receiverId: item.workerId,
        text: encodeWorkCompletedMessage({
          entryId: item.id,
          workType: item.workType,
          location: item.location,
        }),
        senderName: user.name,
        senderPhone: user.phone,
        senderAvatar: user.avatar,
      }).catch(() => {
        // Request already completed remotely
      });
    }
    setShowSuccess(item.id);
    setTimeout(() => setShowSuccess(null), 1500);
    toast.success("Job marked as completed");
    loadHistory();
  };

  const handleReport = async () => {
    if (!reportData || !reportData.reason || !user) return;
    await supabase.from("job_reports").insert({
      job_id: reportData.id,
      customer_id: user.id,
      worker_id: reportData.workerId,
      reason: reportData.reason,
      details: reportData.details || null,
    } as never);
    toast.success("Report submitted. Our team will review it.");
    setReportData(null);
  };

  const handleRehire = (item: HistoryDisplayItem) => {
    navigate(`/customer/worker/${item.workerId}?rehire=1`);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-md border-b border-border px-4 py-3">
        <div className="flex items-center gap-3 max-w-2xl mx-auto">
          <Button variant="ghost" size="icon" onClick={() => navigate("/customer/dashboard")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="font-heading font-bold text-foreground">{t("history.title")}</h1>
        </div>
      </header>
      <main className="max-w-2xl mx-auto p-4 pb-24 space-y-4">
        {items.length === 0 ? (
          <div className="text-center py-16 px-4 text-muted-foreground">
            <CheckCircle2 className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="font-medium text-foreground">{t("history.noHistory")}</p>
            <p className="text-sm mt-1">
              Open a worker's profile and tap "Mark as Work Completed" to save them here for easy rehiring.
            </p>
          </div>
        ) : (
          items.map((item, i) => {
            const skills = parseWorkSkills(item.workType);
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="glass-card rounded-2xl p-5 relative overflow-hidden"
              >
                <AnimatePresence>
                  {showSuccess === item.id && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                      className="absolute inset-0 flex items-center justify-center bg-background/80 backdrop-blur-sm z-10"
                    >
                      <CheckCircle2 className="w-20 h-20 text-green-500" />
                    </motion.div>
                  )}
                </AnimatePresence>
                <div className="flex items-start gap-4">
                  <Avatar
                    className="w-12 h-12 cursor-pointer"
                    onClick={() => navigate(`/customer/worker/${item.workerId}`)}
                  >
                    {item.workerAvatar ? (
                      <AvatarImage src={item.workerAvatar} alt={item.workerName} />
                    ) : null}
                    <AvatarFallback className="gradient-primary text-primary-foreground">
                      {item.workerName[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h3
                        className="font-medium text-foreground truncate cursor-pointer hover:text-primary"
                        onClick={() => navigate(`/customer/worker/${item.workerId}`)}
                      >
                        {item.workerName}
                      </h3>
                      <Badge
                        variant="secondary"
                        className={`capitalize text-xs shrink-0 ${
                          item.status === "completed"
                            ? "bg-green-500/15 text-green-700 dark:text-green-400"
                            : ""
                        }`}
                      >
                        {STATUS_LABEL[item.status] || item.status}
                      </Badge>
                    </div>

                    {skills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {skills.map((skill) => (
                          <span
                            key={skill}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/10 text-primary text-xs font-medium"
                          >
                            <WorkSkillIcon skill={skill} className="w-3 h-3 shrink-0" />
                            <span>{skill}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mb-2">
                      {item.location && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {item.location}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {new Date(item.timestamp).toLocaleDateString()}
                      </span>
                    </div>

                    {(item.scheduledDate || item.scheduledTime) && (() => {
                      const sched = parseBookingSchedule(item.scheduledDate, item.scheduledTime);
                      return (
                        <div className="flex flex-wrap items-center gap-2 text-xs text-foreground/80 mb-2">
                          {sched.displayDuration && (
                            <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 text-[10px] font-semibold py-0 px-1.5">
                              {sched.displayDuration}
                            </Badge>
                          )}
                          {sched.displayDates && (
                            <span className="flex items-center gap-1 font-medium">
                              <Calendar className="w-3 h-3 text-primary" />
                              {sched.displayDates}
                            </span>
                          )}
                          {sched.displayTime && (
                            <span className="flex items-center gap-1 text-muted-foreground">
                              <Clock className="w-3 h-3 text-primary" />
                              {sched.displayTime}
                            </span>
                          )}
                        </div>
                      );
                    })()}

                    {(item.status === "accepted" || item.status === "in_progress") && (
                      <div className="flex flex-wrap gap-2 mt-3">
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1"
                          onClick={() => navigate(`/customer/messages?user=${item.workerId}`)}
                        >
                          <MessageSquare className="w-3.5 h-3.5" /> Message
                        </Button>
                        <Button
                          size="sm"
                          className="gradient-primary text-primary-foreground"
                          onClick={() => void handleComplete(item)}
                        >
                          Mark Complete
                        </Button>
                      </div>
                    )}

                    {item.status === "completed" && (
                      <div className="flex flex-wrap gap-2 mt-3">
                        <Button
                          size="sm"
                          className="gradient-primary text-primary-foreground gap-1.5"
                          onClick={() => handleRehire(item)}
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Rehire
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1"
                          onClick={() => navigate(`/customer/messages?user=${item.workerId}`)}
                        >
                          <MessageSquare className="w-3.5 h-3.5" /> Message
                        </Button>
                        {item.workerPhone ? (
                          <Button
                            size="sm"
                            className="gap-1 bg-green-600 hover:bg-green-700 text-white"
                            asChild
                          >
                            <a
                              href={`tel:${item.workerPhone}`}
                              onClick={() => {
                                if (user?.id) {
                                  recordCallHistory(user.id, {
                                    id: item.workerId,
                                    name: item.workerName,
                                    phone: item.workerPhone,
                                  });
                                }
                              }}
                            >
                              <Phone className="w-3.5 h-3.5" /> Call
                            </a>
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1 text-muted-foreground"
                            onClick={() => toast.info("Worker phone number is not available.")}
                          >
                            <Phone className="w-3.5 h-3.5" /> Call
                          </Button>
                        )}
                        {item.source === "request" && (
                          <Dialog
                            open={reportData?.id === item.id}
                            onOpenChange={(o) => !o && setReportData(null)}
                          >
                            <DialogTrigger asChild>
                              <Button
                                size="sm"
                                variant="outline"
                                className="gap-1 text-destructive border-destructive/30"
                                onClick={() =>
                                  setReportData({
                                    id: item.id,
                                    workerId: item.workerId,
                                    reason: "",
                                    details: "",
                                  })
                                }
                              >
                                <Flag className="w-3.5 h-3.5" /> Report
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Report Issue</DialogTitle>
                              </DialogHeader>
                              <RadioGroup
                                value={reportData?.reason || ""}
                                onValueChange={(v) =>
                                  setReportData((p) => (p ? { ...p, reason: v } : p))
                                }
                              >
                                <div className="flex items-center gap-2">
                                  <RadioGroupItem value="not_satisfactory" id="r1" />
                                  <Label htmlFor="r1">Work not satisfactory</Label>
                                </div>
                                <div className="flex items-center gap-2">
                                  <RadioGroupItem value="no_show" id="r2" />
                                  <Label htmlFor="r2">Worker didn't arrive</Label>
                                </div>
                                <div className="flex items-center gap-2">
                                  <RadioGroupItem value="other" id="r3" />
                                  <Label htmlFor="r3">Other</Label>
                                </div>
                              </RadioGroup>
                              <Textarea
                                placeholder="Additional details (optional)"
                                value={reportData?.details || ""}
                                onChange={(e) =>
                                  setReportData((p) => (p ? { ...p, details: e.target.value } : p))
                                }
                              />
                              <DialogFooter>
                                <Button variant="outline" onClick={() => setReportData(null)}>
                                  Cancel
                                </Button>
                                <Button
                                  onClick={handleReport}
                                  disabled={!reportData?.reason}
                                  className="gradient-primary text-primary-foreground"
                                >
                                  Submit Report
                                </Button>
                              </DialogFooter>
                            </DialogContent>
                          </Dialog>
                        )}
                      </div>
                    )}

                    {item.status === "completed" && !item.rating && (
                      <div className="mt-3 space-y-3 p-3 rounded-xl bg-muted/50">
                        <p className="text-sm font-medium text-foreground">{t("history.rateWorker")}</p>
                        <div className="flex gap-1" role="group" aria-label={`Rate ${item.workerName}`}>
                          {[1, 2, 3, 4, 5].map((s) => (
                            <button
                              key={s}
                              type="button"
                              aria-label={`Rate ${s} star${s > 1 ? "s" : ""}`}
                              onClick={() =>
                                setRatingData((prev) => ({
                                  ...prev,
                                  [item.id]: {
                                    ...prev[item.id],
                                    rating: s,
                                    review: prev[item.id]?.review || "",
                                  },
                                }))
                              }
                            >
                              <Star
                                className={`w-6 h-6 ${
                                  (ratingData[item.id]?.rating || 0) >= s
                                    ? "fill-warning text-warning"
                                    : "text-muted-foreground/30"
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                        <Textarea
                          placeholder={t("history.writeReview")}
                          value={ratingData[item.id]?.review || ""}
                          onChange={(e) =>
                            setRatingData((prev) => ({
                              ...prev,
                              [item.id]: {
                                ...prev[item.id],
                                rating: prev[item.id]?.rating || 0,
                                review: e.target.value,
                              },
                            }))
                          }
                          rows={2}
                        />
                        <Button
                          size="sm"
                          className="gradient-primary text-primary-foreground"
                          onClick={() => handleRate(item)}
                        >
                          {t("history.submitReview")}
                        </Button>
                      </div>
                    )}
                    {item.rating && (
                      <div className="flex items-center gap-1 mt-2">
                        {Array.from({ length: 5 }).map((_, j) => (
                          <Star
                            key={j}
                            className={`w-4 h-4 ${
                              j < item.rating!
                                ? "fill-warning text-warning"
                                : "text-muted-foreground/30"
                            }`}
                          />
                        ))}
                        {item.review && (
                          <span className="text-xs text-muted-foreground ml-2">"{item.review}"</span>
                        )}
                      </div>
                    )}
                  </div>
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

export default CustomerHistory;
