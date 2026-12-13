import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Trash2, Loader2, FileText, Shield, Heart, Phone, Check, AlertCircle, Save } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import LanguageSelector from "@/components/LanguageSelector";
import ChangePasswordDialog from "@/components/ChangePasswordDialog";
import CustomerAndroidBottomNav from "@/components/customer/CustomerAndroidBottomNav";
import { validateIndianMobile } from "@/lib/phoneValidation";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger
} from "@/components/ui/alert-dialog";

export default function CustomerSettings() {
  const navigate = useNavigate();
  const { user, logout, updateProfile } = useAuth();
  const { t } = useLanguage();
  const [deleting, setDeleting] = useState(false);
  const [displayName, setDisplayName] = useState(user?.name || "");
  const [nameError, setNameError] = useState("");
  const [isSavingName, setIsSavingName] = useState(false);
  const [phone, setPhone] = useState(user?.phone || "");
  const [phoneError, setPhoneError] = useState("");
  const [isSavingPhone, setIsSavingPhone] = useState(false);

  useEffect(() => {
    if (user?.name) {
      setDisplayName(user.name);
    }
    if (user?.phone) {
      setPhone(user.phone);
    }
  }, [user?.name, user?.phone]);

  const handleSaveName = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = displayName.trim();
    if (!trimmed) {
      setNameError("Please enter your name.");
      toast.error("Please enter your name.");
      return;
    }

    setNameError("");
    setIsSavingName(true);
    try {
      await updateProfile({ name: trimmed });
      toast.success("Name updated successfully!");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update name");
    } finally {
      setIsSavingName(false);
    }
  };

  const handleSavePhone = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const validation = validateIndianMobile(phone);
    if (!validation.isValid) {
      setPhoneError(validation.error || "Please enter a valid Indian mobile number.");
      toast.error(validation.error || "Please enter a valid Indian mobile number.");
      return;
    }

    setPhoneError("");
    setIsSavingPhone(true);
    try {
      await updateProfile({ phone: validation.normalized });
      toast.success("Mobile number updated successfully!");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update mobile number");
    } finally {
      setIsSavingPhone(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const { error } = await supabase.functions.invoke("delete-account", {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (error) throw error;
      toast.success("Account deleted");
      await logout();
      navigate("/", { replace: true });
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to delete account");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-md border-b border-border px-4 py-3">
        <div className="flex items-center gap-3 max-w-2xl mx-auto">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="font-heading font-bold text-foreground text-lg">{t("common.settings")}</h1>
        </div>
      </header>
      <main className="max-w-2xl mx-auto p-4 pb-24 space-y-4">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading font-semibold text-foreground text-base">{t("settings.accountProfile")}</h2>
              <p className="text-xs text-muted-foreground">{user?.email}</p>
            </div>
            <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-primary/10 text-primary">
              {user?.role === "worker" ? t("common.worker") : t("common.customer")}
            </span>
          </div>

          <form onSubmit={handleSaveName} className="space-y-2 pt-1">
            <Label htmlFor="customer-name" className="text-xs font-medium block">
              {t("settings.displayName")}
            </Label>
            <div className="flex gap-2">
              <Input
                id="customer-name"
                type="text"
                value={displayName}
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  if (nameError) setNameError("");
                }}
                placeholder={t("auth.fullName")}
                maxLength={100}
                className={nameError ? "border-destructive focus-visible:ring-destructive" : ""}
              />
              <Button
                type="submit"
                variant="outline"
                disabled={isSavingName}
                className="gap-1.5 shrink-0"
              >
                {isSavingName ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>{t("common.save")}</span>
                  </>
                )}
              </Button>
            </div>
            {nameError && <p className="text-xs text-destructive mt-1">{nameError}</p>}
          </form>

          <form onSubmit={handleSavePhone} className="space-y-3 pt-1">
            <div>
              <Label htmlFor="customer-phone" className="text-xs font-medium flex items-center justify-between mb-1">
                <span className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-primary" />
                  {t("settings.mobileNumber")}
                </span>
                {user?.phone ? (
                  <span className="text-[11px] text-green-600 dark:text-green-400 font-medium flex items-center gap-1">
                    <Check className="w-3 h-3" /> {t("common.saved")}
                  </span>
                ) : (
                  <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {t("settings.actionRequired")}
                  </span>
                )}
              </Label>
              <div className="flex gap-2">
                <Input
                  id="customer-phone"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (phoneError) setPhoneError("");
                  }}
                  placeholder="98765 43210 / +91 9876543210"
                  className={phoneError ? "border-destructive focus-visible:ring-destructive" : ""}
                />
                <Button
                  type="submit"
                  disabled={isSavingPhone}
                  className="gap-1.5 shrink-0 gradient-primary text-primary-foreground"
                >
                  {isSavingPhone ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>{t("common.save")}</span>
                    </>
                  )}
                </Button>
              </div>
              {phoneError ? (
                <p className="text-xs text-destructive mt-1">{phoneError}</p>
              ) : (
                <p className="text-[11px] text-muted-foreground mt-1">
                  {t("settings.phoneCallbackHelper")}
                </p>
              )}
            </div>
          </form>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
          className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-foreground">{t("common.language")}</span>
            <LanguageSelector compact />
          </div>
          <ChangePasswordDialog />
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.07 }}
          className="glass-card rounded-2xl p-2">
          <button onClick={() => navigate("/customer/saved")} className="w-full flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-muted text-left">
            <Heart className="w-4 h-4 text-primary" /><span className="flex-1 text-sm font-medium text-foreground">{t("common.savedWorkers")}</span>
          </button>
          <button onClick={() => navigate("/privacy")} className="w-full flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-muted text-left">
            <Shield className="w-4 h-4 text-muted-foreground" /><span className="flex-1 text-sm font-medium text-foreground">{t("auth.privacyPolicy")}</span>
          </button>
          <button onClick={() => navigate("/terms")} className="w-full flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-muted text-left">
            <FileText className="w-4 h-4 text-muted-foreground" /><span className="flex-1 text-sm font-medium text-foreground">{t("auth.termsConditions")}</span>
          </button>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
          className="glass-card rounded-2xl p-5 border-destructive/30">
          <h3 className="font-heading font-semibold text-destructive mb-2 text-sm">{t("settings.dangerZone")}</h3>
          <p className="text-xs text-muted-foreground mb-3">{t("settings.deleteConfirm")}</p>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" className="w-full gap-2">
                <Trash2 className="w-4 h-4" /> {t("settings.deleteAccount")}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("settings.deleteAccount")}</AlertDialogTitle>
                <AlertDialogDescription>{t("settings.deleteConfirm")}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete} disabled={deleting}
                  className="bg-destructive hover:bg-destructive/90">
                  {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : t("settings.deleteAccount")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </motion.div>
      </main>
      <CustomerAndroidBottomNav />
    </div>
  );
}
