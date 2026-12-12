import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Plus, X, Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

interface Story {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  imageUrl?: string;
  caption?: string;
  createdAt: Date;
}

interface GroupedStories {
  userId: string;
  userName: string;
  userAvatar?: string;
  stories: Story[];
}

export default function WorkerStories({ isWorker = false }: { isWorker?: boolean }) {
  const { user } = useAuth();
  const [groupedStories, setGroupedStories] = useState<GroupedStories[]>([]);
  const [viewingStories, setViewingStories] = useState<GroupedStories | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [showAdd, setShowAdd] = useState(false);
  const [caption, setCaption] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const progressRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [progress, setProgress] = useState(0);

  const fetchStories = async () => {
    const { data } = await supabase
      .from("worker_stories")
      .select("*")
      .gte("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });

    if (!data || data.length === 0) { setGroupedStories([]); return; }

    const userIds = [...new Set(data.map(s => s.user_id))];
    const { data: profiles } = await (supabase as any)
      .from("profiles_public")
      .select("user_id, name, avatar_url")
      .in("user_id", userIds);
    const profileMap = new Map<string, { user_id: string; name: string; avatar_url?: string | null }>(
      (profiles || []).map((p: { user_id: string; name: string; avatar_url?: string | null }) => [p.user_id, p])
    );

    const grouped = new Map<string, GroupedStories>();
    data.forEach(s => {
      const profile = profileMap.get(s.user_id);
      if (!grouped.has(s.user_id)) {
        grouped.set(s.user_id, {
          userId: s.user_id,
          userName: profile?.name || "Worker",
          userAvatar: profile?.avatar_url || undefined,
          stories: [],
        });
      }
      grouped.get(s.user_id)!.stories.push({
        id: s.id,
        userId: s.user_id,
        userName: profile?.name || "Worker",
        userAvatar: profile?.avatar_url || undefined,
        imageUrl: s.image_url || undefined,
        caption: s.caption || undefined,
        createdAt: new Date(s.created_at),
      });
    });

    const result = Array.from(grouped.values());
    if (user?.id) {
      const myIdx = result.findIndex(g => g.userId === user.id);
      if (myIdx > 0) {
        const [mine] = result.splice(myIdx, 1);
        result.unshift(mine);
      }
    }
    setGroupedStories(result);
  };

  useEffect(() => { fetchStories(); }, []);

  const handleUpload = async (file: File) => {
    if (!user) return;
    setUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `${user.id}/${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("stories").upload(path, file, { upsert: true });
      if (error) throw error;
      const { data: { publicUrl } } = supabase.storage.from("stories").getPublicUrl(path);

      await supabase.from("worker_stories").insert({
        user_id: user.id,
        image_url: publicUrl,
        caption: caption || null,
      });

      toast.success("Story posted!");
      setShowAdd(false);
      setCaption("");
      fetchStories();
    } catch (err: any) {
      toast.error(err.message || "Failed to post story");
    } finally {
      setUploading(false);
    }
  };

  const openStories = (group: GroupedStories) => {
    setViewingStories(group);
    setCurrentIdx(0);
    setProgress(0);
  };

  const showPreviousStory = () => {
    if (currentIdx > 0) {
      setCurrentIdx((idx) => idx - 1);
      setProgress(0);
    }
  };

  const showNextStory = () => {
    if (!viewingStories) return;

    if (currentIdx < viewingStories.stories.length - 1) {
      setCurrentIdx((idx) => idx + 1);
      setProgress(0);
      return;
    }

    setViewingStories(null);
  };

  useEffect(() => {
    if (!viewingStories) return;
    setProgress(0);
    progressRef.current = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          if (currentIdx < viewingStories.stories.length - 1) {
            setCurrentIdx(c => c + 1);
            return 0;
          } else {
            setViewingStories(null);
            return 0;
          }
        }
        return prev + 2;
      });
    }, 100);
    return () => { if (progressRef.current) clearInterval(progressRef.current); };
  }, [viewingStories, currentIdx]);

  const currentStory = viewingStories?.stories[currentIdx];

  return (
    <>
      <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
        {isWorker && (
          <button onClick={() => setShowAdd(true)} className="flex flex-col items-center gap-1 flex-shrink-0">
            <div className="w-16 h-16 rounded-full border-2 border-dashed border-primary/50 flex items-center justify-center bg-muted/50">
              <Plus className="w-6 h-6 text-primary" />
            </div>
            <span className="text-[10px] text-muted-foreground">Add Story</span>
          </button>
        )}

        {groupedStories.map(group => (
          <button key={group.userId} onClick={() => openStories(group)} className="flex flex-col items-center gap-1 flex-shrink-0">
            <div className="w-16 h-16 rounded-full p-0.5 bg-gradient-to-br from-primary via-accent to-destructive">
              <Avatar className="w-full h-full border-2 border-background">
                {group.userAvatar ? <AvatarImage src={group.userAvatar} /> : null}
                <AvatarFallback className="gradient-primary text-primary-foreground text-sm">{group.userName[0]}</AvatarFallback>
              </Avatar>
            </div>
            <span className="text-[10px] text-foreground truncate w-16 text-center">
              {group.userId === user?.id ? "You" : group.userName.split(" ")[0]}
            </span>
          </button>
        ))}
      </div>

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="sm:max-w-md">
          <h3 className="font-heading font-bold text-foreground mb-4">Post a Story</h3>
          <Input placeholder="Write a caption..." value={caption} onChange={e => setCaption(e.target.value)} className="mb-3" />
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={e => { if (e.target.files?.[0]) handleUpload(e.target.files[0]); }} />
          <Button onClick={() => fileRef.current?.click()} className="w-full gradient-primary text-primary-foreground gap-2" disabled={uploading}>
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Camera className="w-4 h-4" /> Choose Photo & Post</>}
          </Button>
        </DialogContent>
      </Dialog>

      <AnimatePresence>
        {viewingStories && currentStory && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-background/80 backdrop-blur-md p-4 sm:p-6"
            onClick={() => setViewingStories(null)}
          >
            <div
              className="mx-auto flex h-full w-full max-w-sm flex-col overflow-hidden rounded-[2rem] border border-border bg-card shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex gap-1 px-4 pt-4">
                {viewingStories.stories.map((_, i) => (
                  <div key={i} className="flex-1 h-1 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-100"
                      style={{ width: i < currentIdx ? "100%" : i === currentIdx ? `${progress}%` : "0%" }}
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-3 px-4 py-3">
                <Avatar className="w-8 h-8">
                  {currentStory.userAvatar ? <AvatarImage src={currentStory.userAvatar} /> : null}
                  <AvatarFallback className="text-xs">{currentStory.userName[0]}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{currentStory.userName}</p>
                  <p className="text-[10px] text-muted-foreground">{formatTimeAgo(currentStory.createdAt)}</p>
                </div>
                <button onClick={() => setViewingStories(null)} className="text-muted-foreground transition-colors hover:text-foreground">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="relative flex-1 bg-muted/40">
                <button type="button" aria-label="Previous story" className="absolute inset-y-0 left-0 z-10 w-1/2" onClick={showPreviousStory} />
                <button type="button" aria-label="Next story" className="absolute inset-y-0 right-0 z-10 w-1/2" onClick={showNextStory} />

                {currentStory.imageUrl ? (
                  <div className="flex h-full items-center justify-center p-3">
                    <img src={currentStory.imageUrl} className="h-full w-full rounded-[1.5rem] object-contain" alt="Story" />
                  </div>
                ) : (
                  <div className="flex h-full items-center justify-center p-8">
                    <p className="max-w-[18rem] text-center text-xl font-semibold leading-tight text-foreground">{currentStory.caption}</p>
                  </div>
                )}
              </div>

              {currentStory.caption && currentStory.imageUrl && (
                <div className="border-t border-border px-4 py-3">
                  <p className="text-sm text-foreground">{currentStory.caption}</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function formatTimeAgo(date: Date) {
  const mins = Math.floor((Date.now() - date.getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
