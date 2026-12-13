import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { checkCurrentUserIsAdmin } from "@/lib/adminService";
import { resolvePostAuthRoute } from "@/lib/adminAuth";
import { motion } from "framer-motion";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Eye, EyeOff, Wrench, Loader2, ArrowLeft, Phone } from "lucide-react";
import { toast } from "sonner";
import LanguageSelector from "@/components/LanguageSelector";
import TermsDialog from "@/components/TermsDialog";
import Footer from "@/components/Footer";
import GoogleAuthButton from "@/components/GoogleAuthButton";
import { validateIndianMobile } from "@/lib/phoneValidation";

const Signup = () => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const { signup, selectedRole, user, isAuthenticated, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated && user) {
      (async () => {
        const isAdmin = await checkCurrentUserIsAdmin(user.id);
        if (isAdmin) {
          navigate("/admin/dashboard", { replace: true });
          return;
        }
        if (selectedRole && user.role !== selectedRole) {
          logout();
          const expectedLabel = selectedRole === "worker" ? "worker" : "customer";
          toast.error(`This account is not a ${expectedLabel} account. Please use the correct login option.`);
          return;
        }
        navigate(resolvePostAuthRoute({ isAdmin: false, userRole: user.role }), { replace: true });
      })();
    }
  }, [isAuthenticated, user, navigate, selectedRole, logout]);

  const handleBeforeGoogleSignup = () => {
    if (!acceptedTerms) {
      toast.error(t("auth.acceptTerms"));
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptedTerms) {
      toast.error(t("auth.acceptTerms"));
      return;
    }

    const validation = validateIndianMobile(phone);
    if (!validation.isValid) {
      setPhoneError(validation.error || "Please enter a valid mobile number.");
      toast.error(validation.error || "Please enter a valid mobile number.");
      return;
    }
    setPhoneError("");

    setIsLoading(true);
    try {
      await signup(name, email, password, validation.normalized);
      toast.success("Account created successfully! Welcome to KaarmikSetu!");
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Signup failed";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="flex-1 flex items-center justify-center p-4">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-card rounded-2xl p-8 w-full max-w-md">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={() => navigate("/")}><ArrowLeft className="w-5 h-5" /></Button>
            <Wrench className="w-6 h-6 text-primary" />
            <span className="text-xl font-heading font-bold text-foreground">KaarmikSetu</span>
          </div>
          <LanguageSelector compact />
        </div>
        <h2 className="text-2xl font-heading font-bold text-foreground mb-1">{t("auth.signup")}</h2>
        <p className="text-muted-foreground text-sm mb-6">
          {selectedRole === "worker" ? t("auth.signupWorker") : t("auth.signupCustomer")}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="name">{t("auth.name")}</Label>
            <Input id="name" value={name} onChange={e => setName(e.target.value)} placeholder={t("auth.fullName")} required />
          </div>
          <div>
            <Label htmlFor="email">{t("auth.email")}</Label>
            <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required />
          </div>
          <div>
            <Label htmlFor="phone" className="flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-primary" />
              <span>Mobile Number</span>
              <span className="text-destructive">*</span>
            </Label>
            <Input
              id="phone"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (phoneError) setPhoneError("");
              }}
              placeholder="e.g. 98765 43210 or +91 9876543210"
              required
              className={phoneError ? "border-destructive focus-visible:ring-destructive" : ""}
            />
            {phoneError ? (
              <p className="text-xs text-destructive mt-1">{phoneError}</p>
            ) : (
              <p className="text-[11px] text-muted-foreground mt-1">
                Required for worker callbacks after your service request is accepted.
              </p>
            )}
          </div>
          <div className="relative">
            <Label htmlFor="password">{t("auth.password")} ({t("auth.minChars")})</Label>
            <Input id="password" type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" required minLength={6} />
            <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-8 text-muted-foreground">
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <div className="flex items-start gap-2">
            <Checkbox id="terms" checked={acceptedTerms} onCheckedChange={(checked) => setAcceptedTerms(checked === true)} className="mt-1" />
            <label htmlFor="terms" className="text-sm text-muted-foreground leading-tight">
              {t("auth.terms").split("Terms & Conditions")[0]}
              <TermsDialog>
                <button type="button" className="text-primary font-medium hover:underline">{t("auth.termsConditions")}</button>
              </TermsDialog>
              {" " + t("auth.and") + " "}
              <TermsDialog>
                <button type="button" className="text-primary font-medium hover:underline">{t("auth.privacyPolicy")}</button>
              </TermsDialog>
            </label>
          </div>

          <Button type="submit" className="w-full gradient-primary text-primary-foreground" disabled={isLoading || !acceptedTerms}>
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : t("auth.signup")}
          </Button>
        </form>

        <GoogleAuthButton mode="signup" disabled={isLoading} onBeforeAuth={handleBeforeGoogleSignup} />

        <p className="text-center text-sm text-muted-foreground mt-4">
          {t("auth.already")} <Link to="/auth/signin" className="text-primary font-medium hover:underline">{t("auth.signin")}</Link>
        </p>
        </motion.div>
      </div>
      <Footer />
    </div>
  );
};

export default Signup;
