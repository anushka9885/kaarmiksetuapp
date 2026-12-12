import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useRequests } from "@/contexts/RequestContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { motion } from "framer-motion";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Check, X, MapPin, Wrench, Calendar, Clock, Play, Phone } from "lucide-react";
import { toast } from "sonner";
import type { JobRequest } from "@/contexts/RequestContext";
import { haptic } from "@/lib/haptics";
import { parseBookingSchedule } from "@/lib/bookingSchedule";
import { fetchConnectedCustomerPhones, initiateCustomerCall, resolveCustomerPhone } from "@/lib/customerPhone";

const STATUS_LABEL: Record<string, string> = {
  pending: "Requested",
  accepted: "Accepted",
  in_progress: "Accepted",
  completed: "Completed",
  rejected: "Rejected",
};

const STATUS_VARIANT: Record<string, any> = {
  pending: "default",
  accepted: "secondary",
  in_progress: "default",
  completed: "secondary",
  rejected: "destructive",
};

const WorkerRequests = () => {
  const { user } = useAuth();
  const { getRequestsForUser, acceptRequest, rejectRequest, startRequest } = useRequests();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [requests, setRequests] = useState<JobRequest[]>([]);
  const [customerPhones, setCustomerPhones] = useState<Record<string, string>>({});

  const loadRequests = async () => {
    if (user?.id) {
      const data = await getRequestsForUser(user.id, "worker");
      setRequests(data);
      const activeCustomerIds = data
        .filter((r) => r.status === "accepted" || r.status === "in_progress")
        .map((r) => r.customerId);
      if (activeCustomerIds.length > 0) {
        const phones = await fetchConnectedCustomerPhones(user.id, activeCustomerIds);
        setCustomerPhones((prev) => ({ ...prev, ...phones }));
      }
    }
  };

  const handleCallCustomer = async (customerId: string, customerName: string, requestId?: string) => {
    let phone = customerPhones[customerId];
    if (!phone && user?.id) {
      phone = (await resolveCustomerPhone(user.id, customerId, requestId)) || undefined;
      if (phone) {
        setCustomerPhones((prev) => ({ ...prev, [customerId]: phone! }));
      }
    }
    initiateCustomerCall(phone, customerName);
  };

  useEffect(() => { loadRequests(); }, [user?.id]);

  const handleAccept = async (id: string) => {
    haptic(20);
    await acceptRequest(id);
    toast.success("Request accepted!");
    loadRequests();
  };

  const handleReject = async (id: string) => {
    await rejectRequest(id);
    toast.info("Request rejected");
    loadRequests();
  };

  const handleStart = async (id: string) => {
    haptic(20);
    await startRequest(id);
    toast.success("Job marked as In Progress");
    loadRequests();
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-md border-b border-border px-4 py-3">
        <div className="flex items-center gap-3 max-w-2xl mx-auto">
          <Button variant="ghost" size="icon" onClick={() => navigate("/worker/dashboard")}><ArrowLeft className="w-5 h-5" /></Button>
          <h1 className="font-heading font-bold text-foreground">{t("requests.title")}</h1>
        </div>
      </header>
      <main className="max-w-2xl mx-auto p-4 space-y-4">
        {requests.length === 0 ? (
          <div className="text-center py-16"><p className="text-muted-foreground">{t("requests.noRequests")}</p></div>
        ) : (
          requests.map((r, i) => (
            <motion.div key={r.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              className="glass-card rounded-2xl p-5">
              <div className="flex items-start gap-4">
                <Avatar className="w-12 h-12"><AvatarFallback className="bg-secondary text-secondary-foreground">{r.customerName[0]}</AvatarFallback></Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-medium text-foreground">{r.customerName}</h3>
                    <Badge variant={STATUS_VARIANT[r.status]} className="capitalize text-xs">{STATUS_LABEL[r.status] || r.status}</Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground mb-2">
                    <span className="flex items-center gap-1"><Wrench className="w-3.5 h-3.5" />{r.workType}</span>
                    <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{r.location}</span>
                  </div>
                  {(r.scheduledDate || r.scheduledTime) && (() => {
                    const sched = parseBookingSchedule(r.scheduledDate, r.scheduledTime);
                    return (
                      <div className="flex flex-wrap items-center gap-2 text-sm text-foreground bg-primary/5 border border-primary/10 rounded-lg px-3 py-2 mb-2">
                        {sched.displayDuration && (
                          <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 text-xs font-semibold">
                            {sched.displayDuration}
                          </Badge>
                        )}
                        {sched.displayDates && (
                          <span className="flex items-center gap-1.5 font-medium">
                            <Calendar className="w-3.5 h-3.5 text-primary" />
                            {sched.displayDates}
                          </span>
                        )}
                        {sched.displayTime && (
                          <span className="flex items-center gap-1.5 text-muted-foreground">
                            <Clock className="w-3.5 h-3.5 text-primary" />
                            {sched.displayTime}
                          </span>
                        )}
                      </div>
                    );
                  })()}
                  <p className="text-sm text-muted-foreground">{r.message}</p>
                  {r.status === "pending" && (
                    <div className="flex gap-2 mt-3">
                      <Button size="sm" onClick={() => handleAccept(r.id)} className="gradient-primary text-primary-foreground gap-1"><Check className="w-4 h-4" /> {t("requests.accept")}</Button>
                      <Button size="sm" variant="outline" onClick={() => handleReject(r.id)} className="gap-1"><X className="w-4 h-4" /> {t("requests.reject")}</Button>
                    </div>
                  )}
                  {(r.status === "accepted" || r.status === "in_progress") && (
                    <div className="flex flex-wrap items-center gap-2 mt-3">
                      <Button size="sm" variant="outline" onClick={() => navigate(`/worker/messages?user=${r.customerId}`)}>{t("requests.message")}</Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className={
                          customerPhones[r.customerId]
                            ? "gap-1.5 text-green-600 border-green-500/40 hover:bg-green-500/10"
                            : "gap-1.5 text-muted-foreground border-border hover:bg-muted/50"
                        }
                        onClick={() => handleCallCustomer(r.customerId, r.customerName, r.id)}
                        title={customerPhones[r.customerId] ? `Call ${r.customerName}` : "Customer phone not available"}
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>Call Customer</span>
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          ))
        )}
      </main>
    </div>
  );
};

export default WorkerRequests;
