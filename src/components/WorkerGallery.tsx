import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Plus, X, Camera, Loader2, Trash2, Play, Video } from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

interface GalleryItem {
  id: string;
  imageUrl: string;
  caption?: string;
  createdAt: Date;
  isVideo: boolean;
}

export default function WorkerGallery({ workerId, editable = false }: { workerId: string; editable?: boolean }) {
  const { user } = useAuth();
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [caption, setCaption] = useState("");
  const [uploading, setUploading] = useState(false);
  const [viewItem, setViewItem] = useState<GalleryItem | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const VIDEO_EXTENSIONS = ["mp4", "mov", "avi", "webm", "mkv"];

  const isVideoUrl = (url: string) => {
    const ext = url.split(".").pop()?.toLowerCase().split("?")[0] || "";
    return VIDEO_EXTENSIONS.includes(ext);
  };

  const fetchGallery = async () => {
    const { data } = await supabase
      .from("worker_gallery")
      .select("*")
      .eq("user_id", workerId)
      .order("created_at", { ascending: false });

    setItems((data || []).map(g => ({
      id: g.id,
      imageUrl: g.image_url,
      caption: g.caption || undefined,
      createdAt: new Date(g.created_at),
      isVideo: isVideoUrl(g.image_url),
    })));
  };

  useEffect(() => { fetchGallery(); }, [workerId]);

  const handleUpload = async (file: File) => {
    if (!user) return;
    setUploading(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${user.id}/${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("gallery").upload(path, file, { upsert: true });
      if (error) throw error;
      const { data: { publicUrl } } = supabase.storage.from("gallery").getPublicUrl(path);

      await supabase.from("worker_gallery").insert({
        user_id: user.id,
        image_url: publicUrl,
        caption: caption || null,
      });

      const isVid = VIDEO_EXTENSIONS.includes(ext);
      toast.success(isVid ? "Video added to gallery!" : "Photo added to gallery!");
      setShowAdd(false);
      setCaption("");
      fetchGallery();
    } catch (err: any) {
      toast.error(err.message || "Failed to upload");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    await supabase.from("worker_gallery").delete().eq("id", id);
    toast.success("Removed from gallery");
    setViewItem(null);
    fetchGallery();
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-heading font-semibold text-foreground">Work Gallery</h3>
        {editable && (
          <Button size="sm" variant="outline" className="gap-1" onClick={() => setShowAdd(true)}>
            <Plus className="w-3.5 h-3.5" /> Add
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">No gallery items yet</p>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {items.map((item, i) => (
            <motion.button
              key={item.id}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.05 }}
              onClick={() => setViewItem(item)}
              className="aspect-square rounded-xl overflow-hidden relative group"
            >
              {item.isVideo ? (
                <>
                  <video src={item.imageUrl} className="w-full h-full object-cover" muted preload="metadata" />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                    <Play className="w-8 h-8 text-white fill-white" />
                  </div>
                </>
              ) : (
                <img src={item.imageUrl} alt={item.caption || "Work"} className="w-full h-full object-cover" />
              )}
              {item.caption && (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <p className="text-white text-[10px] truncate">{item.caption}</p>
                </div>
              )}
            </motion.button>
          ))}
        </div>
      )}

      {/* Add Media Dialog */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="sm:max-w-md">
          <h3 className="font-heading font-bold text-foreground mb-4">Add Photo / Video</h3>
          <Input placeholder="Caption (optional)" value={caption} onChange={e => setCaption(e.target.value)} className="mb-3" />
          <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={e => { if (e.target.files?.[0]) handleUpload(e.target.files[0]); }} />
          <Button onClick={() => fileRef.current?.click()} className="w-full gradient-primary text-primary-foreground gap-2" disabled={uploading}>
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Camera className="w-4 h-4" /> Choose Photo or Video</>}
          </Button>
        </DialogContent>
      </Dialog>

      {/* View Media Dialog */}
      <AnimatePresence>
        {viewItem && (
          <Dialog open={!!viewItem} onOpenChange={() => setViewItem(null)}>
            <DialogContent className="sm:max-w-lg p-0 overflow-hidden">
              {viewItem.isVideo ? (
                <video src={viewItem.imageUrl} controls className="w-full max-h-[70vh] bg-black" />
              ) : (
                <img src={viewItem.imageUrl} alt={viewItem.caption || "Work"} className="w-full max-h-[70vh] object-contain bg-black" />
              )}
              <div className="p-4">
                {viewItem.caption && <p className="text-sm text-foreground mb-2">{viewItem.caption}</p>}
                <p className="text-xs text-muted-foreground">{viewItem.createdAt.toLocaleDateString()}</p>
                {editable && (
                  <Button variant="destructive" size="sm" className="mt-3 gap-1" onClick={() => handleDelete(viewItem.id)}>
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </Button>
                )}
              </div>
            </DialogContent>
          </Dialog>
        )}
      </AnimatePresence>
    </div>
  );
}
