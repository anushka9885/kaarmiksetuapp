import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { checkCurrentUserIsAdmin } from "@/lib/adminService";
import { resolvePostAuthRoute } from "@/lib/adminAuth";
import { useLanguage } from "@/contexts/LanguageContext";
import { motion } from "framer-motion";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, Wrench, Loader2, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import LanguageSelector from "@/components/LanguageSelector";
import Footer from "@/components/Footer";
import GoogleAuthButton from "@/components/GoogleAuthButton";

const Signin = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { login, user, isAuthenticated, selectedRole, logout } = useAuth();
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await login(email, password);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Invalid email or password";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="flex-1 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-2xl p-8 w-full max-w-md"
        >
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={() => navigate("/")}><ArrowLeft className="w-5 h-5" /></Button>
            <Wrench className="w-6 h-6 text-primary" />
            <span className="text-xl font-heading font-bold text-foreground">KaarmikSetu</span>
          </div>
          <LanguageSelector compact />
        </div>
        <h2 className="text-2xl font-heading font-bold text-foreground mb-1">{t("auth.signin")}</h2>
        <p className="text-muted-foreground text-sm mb-6">
          {selectedRole === "worker" ? t("auth.signinWorker") : selectedRole === "customer" ? t("auth.signinCustomer") : t("auth.welcomeBack")}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="email">{t("auth.email")}</Label>
            <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required />
          </div>
          <div className="relative">
            <Label htmlFor="password">{t("auth.password")}</Label>
            <Input id="password" type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" required />
            <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-8 text-muted-foreground">
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <Button type="submit" className="w-full gradient-primary text-primary-foreground" disabled={isLoading}>
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : t("auth.signin")}
          </Button>
        </form>

        <GoogleAuthButton mode="signin" disabled={isLoading} />

        <div className="flex items-center justify-between text-sm mt-4 gap-2">
          <Link to="/auth/forgot-password" className="text-muted-foreground hover:text-primary hover:underline">{t("auth.forgot")}</Link>
          <Link to="/auth/signup" className="text-primary font-medium hover:underline">{t("auth.createAccount")}</Link>
        </div>
        </motion.div>
      </div>
      <Footer />
    </div>
  );
};

export default Signin;
