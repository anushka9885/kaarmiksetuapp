import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth, type User as AppUser } from "@/contexts/AuthContext";
import { useRequests } from "@/contexts/RequestContext";
import { supabase } from "@/integrations/supabase/client";
import { motion, AnimatePresence } from "framer-motion";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  ArrowLeft, MapPin, Wrench, Star, MessageSquare, Phone, Heart,
  Share2, Briefcase, CheckCircle2, RotateCcw, History
} from "lucide-react";
import { toast } from "sonner";
import WorkerGallery from "@/components/WorkerGallery";
import { Badge } from "@/components/ui/badge";
import { addRecentlyViewed } from "@/lib/recentlyViewed";
import { haptic } from "@/lib/haptics";
import { parseWorkSkills, WorkSkillIcon } from "@/lib/workSymbols";
import { isWorkerSaved, toggleSavedWorker } from "@/lib/savedWorkers";
import { recordCallHistory } from "@/lib/recentContacts";
import {
  addWorkHistoryEntry,
  getWorkerDirectCompletionCount,
  getWorkerDirectReviews,
  rateWorkHistoryEntry,
} from "@/lib/workHistory";
import {
  encodeWorkCompletedMessage,
  encodeWorkRatedMessage,
} from "@/lib/workStatusEvents";

const VisitWorkerProfile = () => {
  const { workerId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isRehire = searchParams.get("rehire") === "1";
  const { user, getAllWorkers } = useAuth();
  const { sendMessage } = useRequests();
  const [worker, setWorker] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [avgRating, setAvgRating] = useState<number | null>(null);
  const [reviewCount, setReviewCount] = useState(0);
  const [completedJobs, setCompletedJobs] = useState(0);
  const [saved, setSaved] = useState(false);
  const [savingLike, setSavingLike] = useState(false);
  const [markingCompleted, setMarkingCompleted] = useState(false);
  const [completedThisVisit, setCompletedThisVisit] = useState(false);
  const [lastCompletedEntryId, setLastCompletedEntryId] = useState<string | null>(null);
  const [inlineRating, setInlineRating] = useState(0);
  const [inlineReview, setInlineReview] = useState("");
  const [submittingRating, setSubmittingRating] = useState(false);
  const [ratedThisVisit, setRatedThisVisit] = useState(false);
  const [showLikeAnim, setShowLikeAnim] = useState(false);
  const lastTap = useRef(0);

  useEffect(() => {
    setCompletedThisVisit(false);
    setLastCompletedEntryId(null);
    setInlineRating(0);
    setInlineReview("");
    setRatedThisVisit(false);
  }, [workerId]);

  useEffect(() => {
    const load = async () => {
      const workers = await getAllWorkers();
      const w = workers.find(x => x.id === workerId) || null;
      setWorker(w);
      if (user?.id && workerId) {
        const isSaved = await isWorkerSaved(user.id, workerId);
        setSaved(isSaved);
      }
      if (workerId) {
        const { data: reviews } = await supabase.from("job_requests").select("rating").eq("worker_id", workerId).not("rating", "is", null);
        const remoteRatings = (reviews || [])
          .map((r) => Number(r.rating))
          .filter((n) => Number.isFinite(n) && n > 0);
        const directRatings = getWorkerDirectReviews(workerId).map((r) => r.rating);
        const allRatings = [...remoteRatings, ...directRatings];
        if (allRatings.length > 0) {
          setAvgRating(allRatings.reduce((sum, r) => sum + r, 0) / allRatings.length);
          setReviewCount(allRatings.length);
        } else {
          setAvgRating(null);
          setReviewCount(0);
        }

        const { data: wp } = await supabase.from("worker_profiles_public").select("completed_jobs").eq("user_id", workerId).maybeSingle();
        const remoteCompleted = wp ? (wp as { completed_jobs?: number }).completed_jobs || 0 : 0;
        const directCompleted = getWorkerDirectCompletionCount(workerId);
        setCompletedJobs(remoteCompleted + directCompleted);

        // record view
        await (supabase as unknown as { rpc: (fn: string, args: Record<string, unknown>) => Promise<unknown> }).rpc("record_profile_view", { _worker_id: workerId });
        if (w) addRecentlyViewed({ id: w.id, name: w.name, skill: w.skill, location: w.location, avatar: w.avatar });
      }
      setLoading(false);
    };
    load();
  }, [workerId, user?.id, getAllWorkers]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-background"><p className="text-muted-foreground">Loading...</p></div>;
  }

  if (!worker) {
    return <div className="min-h-screen flex items-center justify-center bg-background"><p className="text-muted-foreground">Worker not found</p></div>;
  }

  const handleToggleSave = async () => {
    if (!user?.id || !worker?.id || savingLike) return;
    setSavingLike(true);
    haptic(20);
    try {
      const nextSaved = await toggleSavedWorker(user.id, worker.id);
      setSaved(nextSaved);
      if (nextSaved) {
        setShowLikeAnim(true);
        setTimeout(() => setShowLikeAnim(false), 800);
      }
      toast.success(nextSaved ? "Saved to your list ❤️" : "Removed from saved");
    } finally {
      setSavingLike(false);
    }
  };

  const handleMarkWorkCompleted = async () => {
    if (!user?.id || !worker?.id || markingCompleted) return;
    setMarkingCompleted(true);
    haptic([10, 30, 10]);
    try {
      const entry = addWorkHistoryEntry(user.id, worker, {
        name: user.name,
        avatar: user.avatar,
        phone: user.phone,
      });
      setLastCompletedEntryId(entry.id);
      setInlineRating(0);
      setInlineReview("");
      setRatedThisVisit(false);
      setCompletedJobs((prev) => prev + 1);
      setCompletedThisVisit(true);

      await sendMessage({
        senderId: user.id,
        receiverId: worker.id,
        text: encodeWorkCompletedMessage({
          entryId: entry.id,
          workType: worker.skill,
          location: worker.location,
        }),
        senderName: user.name,
        senderPhone: user.phone,
        senderAvatar: user.avatar,
      }).catch(() => {
        // Local work history entry is already saved
      });

      toast.success("Work marked as completed! You can now rate this worker.");
    } finally {
      setMarkingCompleted(false);
    }
  };

  const handleSubmitInlineRating = async () => {
    if (!user?.id || !worker?.id || !lastCompletedEntryId || submittingRating) return;
    if (inlineRating < 1) {
      toast.error("Please select a star rating first");
      return;
    }
    setSubmittingRating(true);
    try {
      rateWorkHistoryEntry(user.id, lastCompletedEntryId, inlineRating, inlineReview);

      await sendMessage({
        senderId: user.id,
        receiverId: worker.id,
        text: encodeWorkRatedMessage({
          entryId: lastCompletedEntryId,
          rating: inlineRating,
          review: inlineReview,
        }),
        senderName: user.name,
        senderPhone: user.phone,
        senderAvatar: user.avatar,
      }).catch(() => {
        // Local rating is already saved
      });

      const prevTotal = (avgRating || 0) * reviewCount;
      const nextCount = reviewCount + 1;
      setAvgRating((prevTotal + inlineRating) / nextCount);
      setReviewCount(nextCount);
      setRatedThisVisit(true);
      toast.success("Rating submitted! Shared with worker.");
    } finally {
      setSubmittingRating(false);
    }
  };

  const handleDoubleTap = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button, a")) return;
    const now = Date.now();
    if (now - lastTap.current < 300) {
      if (!saved) handleToggleSave();
      else {
        setShowLikeAnim(true);
        setTimeout(() => setShowLikeAnim(false), 800);
      }
    }
    lastTap.current = now;
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/customer/worker/${worker.id}`;
    const text = `Check out ${worker.name} on KaarmikSetu — ${worker.skill} in ${worker.location}. ${url}`;
    haptic(15);
    if (navigator.share) {
      try {
        await navigator.share({ title: worker.name, text, url });
        return;
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Link copied to clipboard!");
    } catch {
      toast.info("Share link: " + url);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-md border-b border-border px-4 py-3">
        <div className="flex items-center gap-3 max-w-2xl mx-auto">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="w-5 h-5" /></Button>
          <h1 className="font-heading font-bold text-foreground flex-1">Worker Profile</h1>
          <Button variant="ghost" size="icon" onClick={handleShare} title="Share"><Share2 className="w-5 h-5" /></Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleToggleSave}
            disabled={savingLike}
            aria-label={saved ? "Remove from liked workers" : "Save to liked workers"}
            title={saved ? "Unsave" : "Save"}
          >
            <Heart className={`w-5 h-5 transition-all ${saved ? "fill-primary text-primary scale-110" : ""}`} />
          </Button>
        </div>
      </header>
      <main className="max-w-2xl mx-auto p-4 space-y-4">
        {isRehire && (
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-primary/10 border border-primary/20 text-sm text-foreground">
            <RotateCcw className="w-4 h-4 text-primary shrink-0" />
            <span>
              Rehiring <strong>{worker.name}</strong> from your History — message or call directly, then mark as work completed when finished.
            </span>
          </div>
        )}

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass-card rounded-2xl p-6 relative overflow-hidden" onClick={handleDoubleTap}>
          <AnimatePresence>
            {showLikeAnim && (
              <motion.div initial={{ scale: 0, opacity: 1 }} animate={{ scale: 1.5, opacity: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.7 }}
                className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                <Heart className="w-32 h-32 fill-primary text-primary drop-shadow-2xl" />
              </motion.div>
            )}
          </AnimatePresence>
          <div className="flex flex-col items-center text-center mb-6">
            <Avatar className="w-24 h-24 mb-3">
              {worker.avatar ? <AvatarImage src={worker.avatar} alt={worker.name} /> : null}
              <AvatarFallback className="gradient-primary text-primary-foreground text-3xl">{worker.name[0]}</AvatarFallback>
            </Avatar>
            <h2 className="text-2xl font-heading font-bold text-foreground">{worker.name}</h2>
            <div className="flex items-center gap-2 mt-1">
              <Briefcase className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium text-foreground">
                {completedJobs > 0 ? `🧰 ${completedJobs} Jobs Completed` : "✨ Verified Worker"}
              </span>
            </div>
            {avgRating && (
              <div className="flex items-center gap-1 mt-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className={`w-4 h-4 ${i < Math.round(avgRating) ? "fill-warning text-warning" : "text-muted-foreground/30"}`} />
                ))}
                <span className="text-sm text-muted-foreground ml-1">{avgRating.toFixed(1)} ({reviewCount} reviews)</span>
              </div>
            )}
          </div>
          <div className="space-y-3 mb-6">
            <div className="flex items-start gap-3 p-3 rounded-xl bg-muted/50">
              <Wrench className="w-5 h-5 text-primary mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground">Work Type</p>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {parseWorkSkills(worker.skill).map((s) => (
                    <Badge key={s} variant="secondary" className="text-xs inline-flex items-center gap-1">
                      <WorkSkillIcon skill={s} className="w-3 h-3 shrink-0" />
                      <span>{s}</span>
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/50"><MapPin className="w-5 h-5 text-primary" /><div><p className="text-xs text-muted-foreground">Location</p><p className="font-medium text-foreground">{worker.location}</p></div></div>
            <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/50"><Star className="w-5 h-5 text-primary" /><div><p className="text-xs text-muted-foreground">Experience</p><p className="font-medium text-foreground">{worker.experience} years</p></div></div>
          </div>
          {worker.description && <p className="text-sm text-muted-foreground mb-6">{worker.description}</p>}

          <div className="space-y-3">
            <div className="flex gap-3">
              <Button
                className="flex-1 gradient-primary text-primary-foreground gap-2"
                onClick={() => navigate(`/customer/messages?user=${worker.id}`)}
              >
                <MessageSquare className="w-4 h-4" /> Message
              </Button>
              {worker.phone ? (
                <Button
                  className="flex-1 gap-2 bg-green-600 hover:bg-green-700 text-white"
                  asChild
                >
                  <a
                    href={`tel:${worker.phone}`}
                    onClick={() => {
                      if (user?.id) {
                        recordCallHistory(user.id, {
                          id: worker.id,
                          name: worker.name,
                          phone: worker.phone,
                        });
                      }
                    }}
                  >
                    <Phone className="w-4 h-4" /> Call
                  </a>
                </Button>
              ) : (
                <Button
                  variant="outline"
                  className="flex-1 gap-2 text-muted-foreground"
                  onClick={() => toast.info("Worker phone number is not available.")}
                >
                  <Phone className="w-4 h-4" /> Call
                </Button>
              )}
            </div>

            {completedThisVisit ? (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1 gap-2 border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-400 hover:bg-green-500/15"
                    onClick={() => void handleMarkWorkCompleted()}
                    disabled={markingCompleted}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Work Completed — Mark Again
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    className="gap-2"
                    onClick={() => navigate("/customer/history")}
                  >
                    <History className="w-4 h-4" /> View History
                  </Button>
                </div>

                {ratedThisVisit ? (
                  <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star
                          key={idx}
                          className={`w-4 h-4 ${
                            idx < inlineRating ? "fill-warning text-warning" : "text-muted-foreground/30"
                          }`}
                        />
                      ))}
                      <span className="text-xs font-medium text-foreground ml-1">
                        Rated {inlineRating}/5
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">Sent to worker</span>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-muted/50 border border-border/70 space-y-3">
                    <p className="text-sm font-medium text-foreground">
                      Rate {worker.name}
                    </p>
                    <div className="flex items-center gap-1.5" role="group" aria-label="Star rating">
                      {[1, 2, 3, 4, 5].map((starValue) => (
                        <button
                          key={starValue}
                          type="button"
                          aria-label={`Rate ${starValue} star${starValue > 1 ? "s" : ""}`}
                          onClick={() => setInlineRating(starValue)}
                          className="p-1 rounded-md hover:bg-muted transition-colors"
                        >
                          <Star
                            className={`w-6 h-6 ${
                              inlineRating >= starValue
                                ? "fill-warning text-warning"
                                : "text-muted-foreground/35"
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <Textarea
                      placeholder="Write a short review (optional)"
                      value={inlineReview}
                      onChange={(e) => setInlineReview(e.target.value)}
                      rows={2}
                    />
                    <Button
                      type="button"
                      size="sm"
                      className="gradient-primary text-primary-foreground"
                      onClick={() => void handleSubmitInlineRating()}
                      disabled={submittingRating || inlineRating < 1}
                    >
                      Submit Rating
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="w-full gap-2 border-primary/30 hover:bg-primary/5"
                onClick={() => void handleMarkWorkCompleted()}
                disabled={markingCompleted}
              >
                <CheckCircle2 className="w-4 h-4 text-primary" />
                Mark as Work Completed
              </Button>
            )}

            <p className="text-[11px] text-muted-foreground text-center">💡 Double-tap the card to like ❤️</p>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="glass-card rounded-2xl p-5">
          <WorkerGallery workerId={workerId!} />
        </motion.div>
      </main>
    </div>
  );
};

export default VisitWorkerProfile;
