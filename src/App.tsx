import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { AnimatePresence, MotionConfig } from "framer-motion";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { RequestProvider } from "@/contexts/RequestContext";
import { LanguageProvider } from "@/contexts/LanguageContext";
import SplashScreen from "@/components/SplashScreen";
import OfflineBanner from "@/components/OfflineBanner";
import ErrorBoundary from "@/components/ErrorBoundary";

import Landing from "./pages/Landing";
import Signup from "./pages/auth/Signup";
import Signin from "./pages/auth/Signin";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";
import WorkerDashboard from "./pages/worker/WorkerDashboard";
import WorkerProfile from "./pages/worker/WorkerProfile";
import WorkerRequests from "./pages/worker/WorkerRequests";
import WorkerCalls from "./pages/worker/WorkerCalls";
import WorkerMessages from "./pages/worker/WorkerMessages";
import WorkerHistory from "./pages/worker/WorkerHistory";
import WorkerContacts from "./pages/worker/WorkerContacts";
import WorkerSettings from "./pages/worker/WorkerSettings";
import CustomerDashboard from "./pages/customer/CustomerDashboard";
import VisitWorkerProfile from "./pages/customer/VisitWorkerProfile";
import CustomerMessages from "./pages/customer/CustomerMessages";
import CustomerHistory from "./pages/customer/CustomerHistory";
import CustomerContacts from "./pages/customer/CustomerContacts";
import CustomerSettings from "./pages/customer/CustomerSettings";
import CustomerProfile from "./pages/customer/CustomerProfile";
import CustomerCalls from "./pages/customer/CustomerCalls";
import CustomerSavedWorkers from "./pages/customer/CustomerSavedWorkers";
import AdminDashboard from "./pages/admin/AdminDashboard";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

function ProtectedRoute({ children, role }: { children: React.ReactNode; role?: "worker" | "customer" }) {
  const { isAuthenticated, user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center bg-background"><p className="text-muted-foreground">Loading...</p></div>;
  if (!isAuthenticated) return <Navigate to="/" replace />;
  if (role && user?.role !== role) return <Navigate to="/" replace />;
  return <>{children}</>;
}

const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<Landing />} />
    <Route path="/auth/signup" element={<Signup />} />
    <Route path="/auth/signin" element={<Signin />} />
    <Route path="/auth/forgot-password" element={<ForgotPassword />} />
    <Route path="/reset-password" element={<ResetPassword />} />
    <Route path="/privacy" element={<Privacy />} />
    <Route path="/terms" element={<Terms />} />

    {/* Worker routes */}
    <Route path="/worker/dashboard" element={<ProtectedRoute role="worker"><WorkerDashboard /></ProtectedRoute>} />
    <Route path="/worker/profile" element={<ProtectedRoute role="worker"><WorkerProfile /></ProtectedRoute>} />
    <Route path="/worker/requests" element={<ProtectedRoute role="worker"><WorkerRequests /></ProtectedRoute>} />
    <Route path="/worker/calls" element={<ProtectedRoute role="worker"><WorkerCalls /></ProtectedRoute>} />
    <Route path="/worker/messages" element={<ProtectedRoute role="worker"><WorkerMessages /></ProtectedRoute>} />
    <Route path="/worker/history" element={<ProtectedRoute role="worker"><WorkerHistory /></ProtectedRoute>} />
    <Route path="/worker/contacts" element={<ProtectedRoute role="worker"><WorkerContacts /></ProtectedRoute>} />
    <Route path="/worker/settings" element={<ProtectedRoute role="worker"><WorkerSettings /></ProtectedRoute>} />

    {/* Customer routes */}
    <Route path="/customer/dashboard" element={<ProtectedRoute role="customer"><CustomerDashboard /></ProtectedRoute>} />
    <Route path="/customer/worker/:workerId" element={<ProtectedRoute role="customer"><VisitWorkerProfile /></ProtectedRoute>} />
    <Route path="/customer/messages" element={<ProtectedRoute role="customer"><CustomerMessages /></ProtectedRoute>} />
    <Route path="/customer/history" element={<ProtectedRoute role="customer"><CustomerHistory /></ProtectedRoute>} />
    <Route path="/customer/contacts" element={<ProtectedRoute role="customer"><CustomerContacts /></ProtectedRoute>} />
    <Route path="/customer/settings" element={<ProtectedRoute role="customer"><CustomerSettings /></ProtectedRoute>} />
    <Route path="/customer/profile" element={<ProtectedRoute role="customer"><CustomerProfile /></ProtectedRoute>} />
    <Route path="/customer/calls" element={<ProtectedRoute role="customer"><CustomerCalls /></ProtectedRoute>} />
    <Route path="/customer/saved" element={<ProtectedRoute role="customer"><CustomerSavedWorkers /></ProtectedRoute>} />

    {/* Admin */}
    <Route path="/admin/dashboard" element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>} />

    <Route path="*" element={<NotFound />} />
  </Routes>
);

const shouldShowInitialSplash = () => {
  if (typeof window === "undefined") return false;
  if (new URLSearchParams(window.location.search).get("autostart") === "1") return false;
  try {
    if (sessionStorage.getItem("ks_splash_seen") === "1") return false;
    sessionStorage.setItem("ks_splash_seen", "1");
    return true;
  } catch {
    return false;
  }
};

const App = () => {
  const [showSplash, setShowSplash] = useState(shouldShowInitialSplash);
  useEffect(() => {
    if (!showSplash) return;
    const t = setTimeout(() => setShowSplash(false), 450);
    return () => clearTimeout(t);
  }, [showSplash]);
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <LanguageProvider>
            <MotionConfig reducedMotion="user">
              <BrowserRouter>
                <AuthProvider>
                  <RequestProvider>
                    <TooltipProvider>
                      <AnimatePresence>
                        {showSplash && <SplashScreen key="app-splash" />}
                      </AnimatePresence>
                      <OfflineBanner />
                      <Toaster />
                      <Sonner />
                      <AppRoutes />
                    </TooltipProvider>
                  </RequestProvider>
                </AuthProvider>
              </BrowserRouter>
            </MotionConfig>
          </LanguageProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
};

export default App;
