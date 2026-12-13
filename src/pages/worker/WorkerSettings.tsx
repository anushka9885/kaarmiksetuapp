import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { deleteUser } from "firebase/auth";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";
import { supabase } from "@/integrations/supabase/client";
import { auth } from "@/lib/firebase";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  ChevronRight,
  FileText,
  Loader2,
  Moon,
  Shield,
  Sun,
  Trash2,
  User,
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import LanguageSelector from "@/components/LanguageSelector";
import ChangePasswordDialog from "@/components/ChangePasswordDialog";
import { haptic } from "@/lib/haptics";
import WorkerAndroidBottomNav from "@/components/worker/WorkerAndroidBottomNav";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function WorkerSettings() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const [deleting, setDeleting] = useState(false);

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      if (auth.currentUser) {
        await deleteUser(auth.currentUser);
      } else {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session) {
          const { error } = await supabase.functions.invoke("delete-account", {
            headers: { Authorization: `Bearer ${session.access_token}` },
          });
          if (error) throw error;
        }
      }
      toast.success("Account deleted");
      await logout();
      navigate("/", { replace: true });
    } catch (e: unknown) {
      const code =
        typeof e === "object" && e !== null && "code" in e
          ? String((e as { code: unknown }).code)
          : "";
      if (code === "auth/requires-recent-login") {
        toast.error("Please sign out and sign in again before deleting your account.");
      } else {
        toast.error(e instanceof Error ? e.message : "Failed to delete account");
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 h-14 bg-card/90 backdrop-blur-lg border-b border-border/80 px-4">
        <div className="h-full flex items-center gap-3 max-w-2xl mx-auto">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("common.back")}
            onClick={() => navigate(-1)}
            className="rounded-xl"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="font-heading font-bold text-foreground text-lg">
            {t("common.settings")}
          </h1>
        </div>
      </header>

      <main className="max-w-2xl mx-auto p-4 space-y-4 pb-24">
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl bg-card border border-border/80 shadow-sm p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar className="w-12 h-12 ring-2 ring-primary/15 shrink-0">
                {user?.avatar ? <AvatarImage src={user.avatar} alt={user.name} /> : null}
                <AvatarFallback className="gradient-primary text-primary-foreground font-semibold">
                  {user?.name?.[0] || "W"}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <h2 className="font-heading font-semibold text-foreground text-base truncate">
                  {user?.name || t("common.worker")}
                </h2>
                <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
              </div>
            </div>
            <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-primary/10 text-primary shrink-0">
              {user?.role === "customer" ? t("common.customer") : t("common.worker")}
            </span>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => {
              haptic(10);
              navigate("/worker/profile");
            }}
            className="w-full justify-between rounded-2xl h-11 font-medium"
          >
            <span className="flex items-center gap-2">
              <User className="w-4 h-4 text-primary" />
              <span>{t("profile.update")}</span>
            </span>
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          </Button>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="rounded-3xl bg-card border border-border/80 shadow-sm p-5 space-y-4"
        >
          <h3 className="font-heading font-semibold text-foreground text-sm">
            {t("settings.appPreferences")}
          </h3>

          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-foreground">{t("settings.appearance")}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                haptic(10);
                toggleTheme();
              }}
              className="gap-2 rounded-xl"
            >
              {theme === "light" ? (
                <>
                  <Moon className="w-4 h-4" />
                  <span>{t("settings.darkMode")}</span>
                </>
              ) : (
                <>
                  <Sun className="w-4 h-4" />
                  <span>{t("settings.lightMode")}</span>
                </>
              )}
            </Button>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-foreground">
              {t("common.language")}
            </span>
            <LanguageSelector compact />
          </div>

          <div className="pt-1">
            <ChangePasswordDialog />
          </div>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="rounded-3xl bg-card border border-border/80 shadow-sm p-2"
        >
          <button
            type="button"
            onClick={() => navigate("/privacy")}
            className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl hover:bg-muted text-left transition-colors"
          >
            <Shield className="w-4 h-4 text-muted-foreground" />
            <span className="flex-1 text-sm font-medium text-foreground">
              {t("auth.privacyPolicy")}
            </span>
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          </button>
          <button
            type="button"
            onClick={() => navigate("/terms")}
            className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl hover:bg-muted text-left transition-colors"
          >
            <FileText className="w-4 h-4 text-muted-foreground" />
            <span className="flex-1 text-sm font-medium text-foreground">
              {t("auth.termsConditions")}
            </span>
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          </button>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="rounded-3xl bg-card border border-destructive/30 shadow-sm p-5"
        >
          <h3 className="font-heading font-semibold text-destructive mb-2 text-sm">
            {t("settings.dangerZone")}
          </h3>
          <p className="text-xs text-muted-foreground mb-3">
            {t("settings.deleteConfirm")}
          </p>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" className="w-full gap-2 rounded-2xl">
                <Trash2 className="w-4 h-4" />
                {t("settings.deleteAccount")}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("settings.deleteAccount")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t("settings.deleteConfirm")}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDeleteAccount}
                  disabled={deleting}
                  className="bg-destructive hover:bg-destructive/90"
                >
                  {deleting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    t("settings.deleteAccount")
                  )}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </motion.section>
      </main>
      <WorkerAndroidBottomNav />
    </div>
  );
}
