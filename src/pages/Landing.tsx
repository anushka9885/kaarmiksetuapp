import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { checkCurrentUserIsAdmin } from "@/lib/adminService";
import { resolvePostAuthRoute } from "@/lib/adminAuth";
import { motion } from "framer-motion";
import { Search, ArrowRight, ShieldCheck } from "lucide-react";
import LanguageSelector from "@/components/LanguageSelector";
import InstallPWA from "@/components/InstallPWA";
import Footer from "@/components/Footer";
import kaamsetuLogo from "@/assets/kaamsetu-logo.png";
import workerIcon from "@/assets/worker-icon.png";

const Landing = () => {
  const navigate = useNavigate();
  const { setSelectedRole, user, isAuthenticated, loading } = useAuth();
  const { t } = useLanguage();

  useEffect(() => {
    if (!loading && isAuthenticated && user) {
      (async () => {
        const isAdmin = await checkCurrentUserIsAdmin(user.id);
        const target = resolvePostAuthRoute({ isAdmin, userRole: user.role });
        navigate(target, { replace: true });
      })();
    }
  }, [loading, isAuthenticated, user, navigate]);

  // Show loading while checking auth to prevent flash of landing page
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  // If authenticated, don't render landing (redirect is happening)
  if (isAuthenticated && user) {
    return null;
  }

  const handleRole = (role: "worker" | "customer") => {
    setSelectedRole(role);
    navigate("/auth/signin");
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4 relative">
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <InstallPWA />
        <LanguageSelector compact />
      </div>

      <motion.div
        initial={{ opacity: 0, y: -30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="text-center mb-12"
      >
        <div className="flex items-center justify-center gap-3 mb-4">
          <img src={kaamsetuLogo} alt="KaarmikSetu Logo" className="w-14 h-14 rounded-2xl shadow-md" />
          <h1 className="text-5xl md:text-7xl font-heading font-bold text-primary tracking-tight">
            KaarmikSetu
          </h1>
        </div>
        <p className="text-muted-foreground text-lg md:text-xl max-w-md mx-auto">
          {t("landing.tagline")}
        </p>
      </motion.div>

      <div className="flex flex-col sm:flex-row gap-6 w-full max-w-lg">
        <motion.div
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="flex-1"
        >
          <button
            onClick={() => handleRole("worker")}
            className="w-full glass-card rounded-2xl p-8 text-center hover:scale-105 transition-transform duration-300 group cursor-pointer"
          >
            <div className="w-16 h-16 rounded-xl bg-primary mx-auto mb-4 flex items-center justify-center overflow-hidden">
              <img src={workerIcon} alt="Worker" className="w-full h-full object-cover" />
            </div>
            <h2 className="text-xl font-heading font-bold text-card-foreground mb-2">{t("landing.worker")}</h2>
            <p className="text-muted-foreground text-sm mb-4">{t("landing.workerDesc")}</p>
            <ArrowRight className="w-5 h-5 mx-auto text-primary group-hover:translate-x-1 transition-transform" />
          </button>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.4, duration: 0.5 }}
          className="flex-1"
        >
          <button
            onClick={() => handleRole("customer")}
            className="w-full glass-card rounded-2xl p-8 text-center hover:scale-105 transition-transform duration-300 group cursor-pointer"
          >
            <div className="w-16 h-16 rounded-xl gradient-accent mx-auto mb-4 flex items-center justify-center">
              <Search className="w-8 h-8 text-accent-foreground" />
            </div>
            <h2 className="text-xl font-heading font-bold text-card-foreground mb-2">{t("landing.customer")}</h2>
            <p className="text-muted-foreground text-sm mb-4">{t("landing.customerDesc")}</p>
            <ArrowRight className="w-5 h-5 mx-auto text-accent group-hover:translate-x-1 transition-transform" />
          </button>
        </motion.div>
      </div>

      <div className="mt-6">
        <button
          type="button"
          onClick={() => {
            setSelectedRole(null);
            navigate("/auth/signin");
          }}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-primary transition-colors cursor-pointer"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Admin Sign In</span>
        </button>
      </div>
      
      <div className="absolute bottom-0 w-full">
        <Footer />
      </div>
    </div>
  );
};

export default Landing;
