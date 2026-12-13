import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ArrowLeft,
  Phone,
  Check,
  AlertCircle,
  Save,
  Loader2,
  Heart,
  History,
  Settings,
  LogOut,
  Mail,
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { validateIndianMobile } from "@/lib/phoneValidation";
import CustomerAndroidBottomNav from "@/components/customer/CustomerAndroidBottomNav";

export default function CustomerProfile() {
  const navigate = useNavigate();
  const { user, logout, updateProfile } = useAuth();
  const { t } = useLanguage();

  const [displayName, setDisplayName] = useState(user?.name || "");
  const [nameError, setNameError] = useState("");
  const [isSavingName, setIsSavingName] = useState(false);

  const [phone, setPhone] = useState(user?.phone || "");
  const [phoneError, setPhoneError] = useState("");
  const [isSavingPhone, setIsSavingPhone] = useState(false);

  useEffect(() => {
    if (user?.name) setDisplayName(user.name);
    if (user?.phone) setPhone(user.phone);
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

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-md border-b border-border px-4 py-3">
        <div className="flex items-center gap-3 max-w-2xl mx-auto">
          <Button variant="ghost" size="icon" onClick={() => navigate("/customer/dashboard")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="font-heading font-bold text-foreground text-lg">
            {t("common.profile")}
          </h1>
        </div>
      </header>

      <main className="max-w-2xl mx-auto p-4 pb-24 space-y-4">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-2xl p-5 flex items-center gap-4"
        >
          <Avatar className="w-16 h-16 ring-2 ring-primary/15 shrink-0">
            {user?.avatar ? <AvatarImage src={user.avatar} alt={user.name} /> : null}
            <AvatarFallback className="gradient-accent text-accent-foreground text-xl font-bold">
              {user?.name?.[0] || "C"}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-heading font-bold text-foreground text-lg truncate">
                {user?.name || t("common.customer")}
              </h2>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
                {user?.role === "worker" ? t("common.worker") : t("common.customer")}
              </span>
            </div>
            {user?.email && (
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5 truncate">
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{user.email}</span>
              </p>
            )}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.04 }}
          className="glass-card rounded-2xl p-5 space-y-4"
        >
          <h3 className="font-heading font-semibold text-foreground text-base">
            {t("settings.personalDetails")}
          </h3>

          <form onSubmit={handleSaveName} className="space-y-2">
            <Label htmlFor="customer-profile-name" className="text-xs font-medium block">
              {t("settings.displayName")}
            </Label>
            <div className="flex gap-2">
              <Input
                id="customer-profile-name"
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

          <form onSubmit={handleSavePhone} className="space-y-2 pt-1">
            <Label
              htmlFor="customer-profile-phone"
              className="text-xs font-medium flex items-center justify-between"
            >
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
                id="customer-profile-phone"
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
              <p className="text-[11px] text-muted-foreground">
                {t("settings.phoneHelper")}
              </p>
            )}
          </form>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="glass-card rounded-2xl p-2"
        >
          <button
            type="button"
            onClick={() => navigate("/customer/saved")}
            className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-muted text-left transition-colors"
          >
            <Heart className="w-4 h-4 text-primary" />
            <span className="flex-1 text-sm font-medium text-foreground">{t("common.likedWorkers")}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate("/customer/history")}
            className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-muted text-left transition-colors"
          >
            <History className="w-4 h-4 text-muted-foreground" />
            <span className="flex-1 text-sm font-medium text-foreground">
              {t("common.history")}
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigate("/customer/settings")}
            className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-muted text-left transition-colors"
          >
            <Settings className="w-4 h-4 text-muted-foreground" />
            <span className="flex-1 text-sm font-medium text-foreground">
              {t("common.settings")}
            </span>
          </button>
        </motion.div>

        <Button
          type="button"
          variant="outline"
          onClick={() => logout()}
          className="w-full gap-2 text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive rounded-xl"
        >
          <LogOut className="w-4 h-4" />
          <span>{t("common.logout")}</span>
        </Button>
      </main>

      <CustomerAndroidBottomNav />
    </div>
  );
}
