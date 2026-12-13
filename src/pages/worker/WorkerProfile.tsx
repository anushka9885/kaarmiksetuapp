import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "framer-motion";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Camera, Pencil, MapPin, Wrench, Star, Phone, User, Loader2, Settings, Plus } from "lucide-react";
import { toast } from "sonner";
import WorkAssistantChat from "@/components/WorkAssistantChat";
import ChangePasswordDialog from "@/components/ChangePasswordDialog";
import LanguageSelector from "@/components/LanguageSelector";
import WorkerGallery from "@/components/WorkerGallery";
import { getCombinedSkillOptions, mergeCustomSkills, useSkillCategories } from "@/lib/skillCategories";
import { parseWorkSkills, WorkSkillIcon } from "@/lib/workSymbols";
import { extractWorkerPhoneInput } from "@/lib/workerPhone";
import WorkerAndroidBottomNav from "@/components/worker/WorkerAndroidBottomNav";

const parseSkills = parseWorkSkills;

const WorkerProfile = () => {
  const { user, updateProfile } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const ALL_SKILLS = useSkillCategories();
  const [isEditing, setIsEditing] = useState(!user?.profileCompleted);
  const [saving, setSaving] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | undefined>(user?.avatar);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showOtherSkillInput, setShowOtherSkillInput] = useState(false);
  const [otherSkillInput, setOtherSkillInput] = useState("");
  const [form, setForm] = useState({
    name: user?.name || "",
    skills: parseSkills(user?.skill),
    location: user?.location || "",
    experience: user?.experience?.toString() || "",
    description: user?.description || "",
    phone: extractWorkerPhoneInput(user?.phone),
  });

  useEffect(() => {
    if (!user || isEditing) return;
    setAvatarPreview(user.avatar);
    setForm({
      name: user.name || "",
      skills: parseSkills(user.skill),
      location: user.location || "",
      experience: user.experience?.toString() || "",
      description: user.description || "",
      phone: extractWorkerPhoneInput(user.phone),
    });
  }, [user, isEditing]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setAvatarPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const toggleSkill = (skill: string) => {
    setForm(p => ({
      ...p,
      skills: p.skills.includes(skill) ? p.skills.filter(s => s !== skill) : [...p.skills, skill],
    }));
  };

  const handleAddOtherSkills = () => {
    const result = mergeCustomSkills(form.skills, otherSkillInput, ALL_SKILLS);
    if (result.error) {
      toast.error(result.error);
      return;
    }
    if (result.addedCount === 0 && otherSkillInput.trim()) {
      toast.info("That skill is already selected.");
      setOtherSkillInput("");
      return;
    }
    if (result.addedCount > 0) {
      setForm((p) => ({ ...p, skills: result.nextSkills }));
      setOtherSkillInput("");
    }
  };

  const handleSave = async () => {
    if (!user) return;

    let finalSkills = form.skills;
    if (otherSkillInput.trim()) {
      const merged = mergeCustomSkills(finalSkills, otherSkillInput, ALL_SKILLS);
      if (merged.error) {
        toast.error(merged.error);
        return;
      }
      finalSkills = merged.nextSkills;
      setForm((p) => ({ ...p, skills: finalSkills }));
      setOtherSkillInput("");
    }

    if (finalSkills.length === 0) {
      toast.error("Please select at least one skill");
      return;
    }
    if (!form.phone || form.phone.length !== 10) {
      toast.error("Please enter a valid 10-digit phone number.");
      return;
    }
    setSaving(true);
    try {
      let avatarUrl = user.avatar;
      if (avatarFile) {
        const fileExt = avatarFile.name.split('.').pop();
        const filePath = `${user.id}/avatar.${fileExt}`;
        const { error: uploadError } = await supabase.storage.from('avatars').upload(filePath, avatarFile, { upsert: true });
        if (!uploadError) {
          const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(filePath);
          avatarUrl = publicUrl;
        }
      }
      await updateProfile({
        name: form.name.trim() || user.name,
        skill: finalSkills.join(", "),
        location: form.location.trim(),
        experience: parseInt(form.experience) || 0,
        description: form.description.trim(),
        phone: form.phone.trim(),
        avatar: avatarUrl,
      });
      toast.success("Profile saved successfully!");
      setIsEditing(false);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to save profile";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const skillOptions = getCombinedSkillOptions(ALL_SKILLS, form.skills);

  const displaySkills = parseSkills(user?.skill);

  // View Mode
  if (!isEditing && user?.profileCompleted) {
    return (
      <div className="min-h-screen bg-background">
        <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-md border-b border-border px-4 py-3">
          <div className="flex items-center justify-between max-w-2xl mx-auto">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="w-5 h-5" /></Button>
              <h1 className="font-heading font-bold text-foreground">{t("common.profile")}</h1>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" onClick={() => setShowSettings(!showSettings)}>
                <Settings className="w-5 h-5" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => {
                  setForm({
                    name: user.name || "",
                    skills: parseSkills(user.skill),
                    location: user.location || "",
                    experience: user.experience?.toString() || "",
                    description: user.description || "",
                    phone: extractWorkerPhoneInput(user.phone),
                  });
                  setIsEditing(true);
                }}
              >
                <Pencil className="w-4 h-4" /> {t("profile.update")}
              </Button>
            </div>
          </div>
        </header>
        <main className="max-w-2xl mx-auto p-4 pb-24 space-y-4">
          {showSettings && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="glass-card rounded-2xl p-5 space-y-4">
              <h3 className="font-heading font-semibold text-foreground">{t("common.settings")}</h3>
              <div className="flex items-center justify-between">
                <span className="text-sm text-foreground">{t("common.language")}</span>
                <LanguageSelector compact />
              </div>
              <ChangePasswordDialog />
              <div className="pt-2 border-t border-border">
                <Button
                  variant="destructive"
                  className="w-full gap-2"
                  onClick={async () => {
                    if (!confirm(t("settings.deleteConfirm") || "Are you sure you want to delete your account? This action cannot be undone.")) return;
                    try {
                      const { data: { session } } = await supabase.auth.getSession();
                      if (!session) throw new Error("Not authenticated");
                      const res = await supabase.functions.invoke("delete-account", {
                        headers: { Authorization: `Bearer ${session.access_token}` },
                      });
                      if (res.error) throw res.error;
                      // User is already deleted from auth, just clear local session and redirect
                      try {
                        await supabase.auth.signOut({ scope: 'local' });
                      } catch {
                        // Ignore local signOut errors after account deletion
                      }
                      localStorage.clear();
                      window.location.href = "/";
                    } catch (err: unknown) {
                      const message = err instanceof Error ? err.message : "Failed to delete account";
                      toast.error(message);
                    }
                  }}
                >
                  {t("settings.deleteAccount") || "Delete Account"}
                </Button>
              </div>
            </motion.div>
          )}

          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass-card rounded-2xl p-6">
            <div className="flex flex-col items-center text-center mb-6">
              <Avatar className="w-24 h-24 mb-3">
                {user.avatar ? <AvatarImage src={user.avatar} alt={user.name} /> : null}
                <AvatarFallback className="gradient-primary text-primary-foreground text-3xl">{user.name?.[0] || "W"}</AvatarFallback>
              </Avatar>
              <h2 className="text-2xl font-heading font-bold text-foreground">{user.name}</h2>
              <div className="flex items-center gap-1 mt-1">
                <span className={`w-2.5 h-2.5 rounded-full ${user.status === "available" ? "bg-green-500" : user.status === "busy" ? "bg-yellow-500" : "bg-muted-foreground/50"}`} />
                <span className="text-sm text-muted-foreground capitalize">{user.status || "offline"}</span>
              </div>
            </div>
            <div className="space-y-3">
              {displaySkills.length > 0 && (
                <div className="flex items-start gap-3 p-3 rounded-xl bg-muted/50">
                  <Wrench className="w-5 h-5 text-primary mt-0.5" />
                  <div>
                    <p className="text-xs text-muted-foreground">{t("profile.skill")}</p>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {displaySkills.map(s => (
                        <Badge key={s} variant="secondary" className="text-xs inline-flex items-center gap-1">
                          <WorkSkillIcon skill={s} className="w-3 h-3 shrink-0" />
                          <span>{s}</span>
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {user.location && (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/50">
                  <MapPin className="w-5 h-5 text-primary" /><div><p className="text-xs text-muted-foreground">{t("profile.location")}</p><p className="font-medium text-foreground">{user.location}</p></div>
                </div>
              )}
              {user.experience !== undefined && (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/50">
                  <Star className="w-5 h-5 text-primary" /><div><p className="text-xs text-muted-foreground">{t("profile.experience")}</p><p className="font-medium text-foreground">{user.experience} {t("profile.years")}</p></div>
                </div>
              )}
              {user.phone && (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/50">
                  <Phone className="w-5 h-5 text-primary" /><div><p className="text-xs text-muted-foreground">{t("profile.phone")}</p><p className="font-medium text-foreground">{user.phone}</p></div>
                </div>
              )}
              {user.email && (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/50">
                  <User className="w-5 h-5 text-primary" /><div><p className="text-xs text-muted-foreground">{t("auth.email")}</p><p className="font-medium text-foreground">{user.email}</p></div>
                </div>
              )}
            </div>
            {user.description && (
              <div className="mt-4 p-3 rounded-xl bg-muted/50">
                <p className="text-xs text-muted-foreground mb-1">{t("profile.about")}</p>
                <p className="text-sm text-foreground">{user.description}</p>
              </div>
            )}
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="glass-card rounded-2xl p-5">
            <WorkerGallery workerId={user.id} editable />
          </motion.div>
        </main>
        <WorkAssistantChat />
        <WorkerAndroidBottomNav />
      </div>
    );
  }

  // Edit Mode
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-md border-b border-border px-4 py-3">
        <div className="flex items-center gap-3 max-w-2xl mx-auto">
          <Button variant="ghost" size="icon" onClick={() => user?.profileCompleted ? setIsEditing(false) : navigate(-1)}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="font-heading font-bold text-foreground">
            {user?.profileCompleted ? t("profile.update") : t("profile.createProfile")}
          </h1>
        </div>
      </header>
      <main className="max-w-2xl mx-auto p-4 pb-24">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass-card rounded-2xl p-6 space-y-6">
          <div className="flex justify-center">
            <div className="relative">
              <Avatar className="w-24 h-24 cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                {avatarPreview ? <AvatarImage src={avatarPreview} alt="Profile" /> : null}
                <AvatarFallback className="gradient-primary text-primary-foreground text-2xl">{form.name?.[0] || "W"}</AvatarFallback>
              </Avatar>
              <button onClick={() => fileInputRef.current?.click()}
                className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-md">
                <Camera className="w-4 h-4" />
              </button>
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
            </div>
          </div>
          <p className="text-center text-xs text-muted-foreground">{t("profile.tapUpload")}</p>
          <div className="space-y-4">
            <div><Label>{t("auth.name")}</Label><Input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} /></div>
            <div>
              <Label>{t("profile.skill")} ({form.skills.length} selected)</Label>
              <div className="flex flex-wrap gap-2 mt-2">
                {skillOptions.map(skill => (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => toggleSkill(skill)}
                    className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors inline-flex items-center gap-1.5 ${
                      form.skills.includes(skill)
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-muted text-muted-foreground border-border hover:border-primary/50"
                    }`}
                  >
                    {form.skills.includes(skill) && <span>✓</span>}
                    <WorkSkillIcon skill={skill} className="w-3.5 h-3.5 shrink-0" />
                    <span>{skill}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowOtherSkillInput((prev) => !prev)}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium border border-dashed transition-colors inline-flex items-center gap-1 ${
                    showOtherSkillInput
                      ? "bg-primary/10 text-primary border-primary"
                      : "bg-background text-primary border-primary/40 hover:border-primary hover:bg-primary/5"
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Other Skills</span>
                </button>
              </div>
              {showOtherSkillInput && (
                <div className="mt-3 flex gap-2">
                  <Input
                    value={otherSkillInput}
                    onChange={(e) => setOtherSkillInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddOtherSkills();
                      }
                    }}
                    placeholder="Enter other skill(s), e.g., Welder, Gardener"
                    maxLength={100}
                    aria-label="Add other skills"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleAddOtherSkills}
                    disabled={!otherSkillInput.trim()}
                    className="shrink-0"
                  >
                    Add
                  </Button>
                </div>
              )}
              {form.skills.length === 0 && !otherSkillInput.trim() && (
                <p className="text-xs text-destructive mt-1">Select at least one skill</p>
              )}
            </div>
            <div><Label>{t("profile.location")}</Label><Input value={form.location} onChange={e => setForm(p => ({ ...p, location: e.target.value }))} placeholder="e.g., Mumbai" /></div>
            <div><Label>{t("profile.experience")} (years)</Label><Input type="number" value={form.experience} onChange={e => setForm(p => ({ ...p, experience: e.target.value }))} /></div>
            <div>
              <Label>{t("profile.phone")}</Label>
              <Input 
                value={form.phone} 
                onChange={e => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                  setForm(p => ({ ...p, phone: val }));
                }} 
                maxLength={10} 
                placeholder="9876543210" 
              />
              {form.phone.length > 0 && form.phone.length < 10 && (
                <p className="text-xs text-destructive mt-1">Please enter a valid 10-digit phone number.</p>
              )}
            </div>
            <div><Label>{t("profile.about")}</Label><Textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} rows={3} placeholder={t("profile.tellCustomers")} /></div>
          </div>
          <Button onClick={handleSave} className="w-full gradient-primary text-primary-foreground gap-2" disabled={saving || (form.skills.length === 0 && !otherSkillInput.trim()) || !form.phone || form.phone.length !== 10}>
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : t("common.save")}
          </Button>
        </motion.div>
      </main>
      <WorkAssistantChat />
      <WorkerAndroidBottomNav />
    </div>
  );
};

export default WorkerProfile;
