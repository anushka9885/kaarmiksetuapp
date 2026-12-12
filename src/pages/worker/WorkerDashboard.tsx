import { useState, useEffect, useCallback, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth, type WorkerStatus } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useRequests, type JobRequest } from "@/contexts/RequestContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  Menu,
  Sun,
  Moon,
  Bell,
  LayoutDashboard,
  History,
  MessageSquare,
  Users,
  LogOut,
  User,
  CheckCircle2,
  Star,
  Shield,
  FileText,
  Phone,
  ArrowUpRight,
  ChevronRight,
  MapPin,
  Wrench,
  Clock3,
  CircleSlash,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AnimatePresence, motion } from "framer-motion";
import WorkAssistantChat from "@/components/WorkAssistantChat";
import WorkerStatusSegmentedControl from "@/components/worker/WorkerStatusSegmentedControl";
import WorkerAndroidBottomNav from "@/components/worker/WorkerAndroidBottomNav";
import { useLastSeen } from "@/hooks/useLastSeen";
import {
  countUnreadItems,
  getMessageSeenKey,
  markSeen,
  readSeenAt,
} from "@/lib/unread";
import {
  fetchConnectedCustomerPhones,
  initiateCustomerCall,
  resolveCustomerPhone,
} from "@/lib/customerPhone";
import {
  fetchAllMessagesForUser,
  subscribeFirestoreMessagesForUser,
} from "@/lib/firestoreMessages";
import {
  buildWorkerRecentMessagesFromData,
  type WorkerRecentMessageItem,
} from "@/lib/workerMessageContacts";
import {
  computeWorkerDashboardMetrics,
  getWorkerStatusOption,
} from "@/lib/workerDashboardMetrics";
import { auth } from "@/lib/firebase";
import { haptic } from "@/lib/haptics";

const STATUS_BADGE_META: Record<
  WorkerStatus,
  { icon: typeof CheckCircle2; textClass: string; bgClass: string }
> = {
  available: {
    icon: CheckCircle2,
    textClass: "text-emerald-700 dark:text-emerald-300",
    bgClass: "bg-emerald-500/12 border-emerald-500/25",
  },
  busy: {
    icon: Clock3,
    textClass: "text-amber-700 dark:text-amber-300",
    bgClass: "bg-amber-500/12 border-amber-500/25",
  },
  offline: {
    icon: CircleSlash,
    textClass: "text-muted-foreground",
    bgClass: "bg-muted border-border",
  },
};

const WorkerDashboard = () => {
  const { user, logout, setWorkerStatus } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { getRequestsForUser } = useRequests();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useLastSeen();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [requests, setRequests] = useState<JobRequest[]>([]);
  const [recentMessages, setRecentMessages] = useState<WorkerRecentMessageItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [lastSeenMsgAt, setLastSeenMsgAt] = useState(0);
  const [customerPhones, setCustomerPhones] = useState<Record<string, string>>({});

  const messageSeenKey = user?.id ? getMessageSeenKey("worker", user.id) : null;
  const currentStatus: WorkerStatus = user?.status || "offline";
  const statusOption = getWorkerStatusOption(currentStatus);
  const statusMeta = STATUS_BADGE_META[currentStatus];
  const StatusIcon = statusMeta.icon;

  const fetchRecentMessages = useCallback(async () => {
    if (!user?.id) {
      setLoadingMessages(false);
      return;
    }

    try {
      const allMsgs = await fetchAllMessagesForUser(user.id);
      const incomingMsgs = allMsgs
        .filter((m) => m.receiverId === user.id && m.senderId !== user.id)
        .map((m) => ({
          id: m.id,
          senderId: m.senderId,
          receiverId: m.receiverId,
          text: m.text,
          ts: m.timestamp.getTime(),
          senderName: m.senderName,
          senderPhone: m.senderPhone,
          senderAvatar: m.senderAvatar,
        }));

      if (incomingMsgs.length === 0) {
        setRecentMessages([]);
        return;
      }

      const senderIds = [...new Set(incomingMsgs.map((m) => m.senderId).filter(Boolean))];
      const [publicRes, connectedRes, phoneMap] = await Promise.all([
        supabase
          .from("profiles_public")
          .select("user_id, name")
          .in("user_id", senderIds),
        !isSupabaseConfigured
          ? supabase
              .from("connected_customer_profiles")
              .select("user_id, name, phone")
              .in("user_id", senderIds)
          : Promise.resolve({ data: [] }),
        fetchConnectedCustomerPhones(user.id, senderIds),
      ]);

      const items = buildWorkerRecentMessagesFromData({
        messages: incomingMsgs,
        publicProfiles: (publicRes.data || []) as Array<{ user_id: string; name?: string | null }>,
        connectedProfiles: (connectedRes.data || []) as Array<{
          user_id: string;
          name?: string | null;
          phone?: string | null;
        }>,
        connectedPhones: phoneMap,
        maxSenders: 5,
      });

      setRecentMessages(items);
      if (Object.keys(phoneMap).length > 0) {
        setCustomerPhones((prev) => ({ ...prev, ...phoneMap }));
      }
    } catch {
      // Keep existing state on transient network failure so dashboard never blocks
    } finally {
      setLoadingMessages(false);
    }
  }, [user?.id]);

  const loadCompletedHistoryStats = useCallback(async () => {
    if (!user?.id) return;
    try {
      const reqs = await getRequestsForUser(user.id, "worker");
      setRequests(reqs);
    } catch {
      // Non-blocking fallback
    }
  }, [user?.id, getRequestsForUser]);

  useEffect(() => {
    if (!user?.id) {
      setLoadingMessages(false);
      return;
    }

    void Promise.allSettled([loadCompletedHistoryStats(), fetchRecentMessages()]);
  }, [user?.id, loadCompletedHistoryStats, fetchRecentMessages]);

  useEffect(() => {
    if (!messageSeenKey) return;
    setLastSeenMsgAt(readSeenAt(messageSeenKey));
  }, [messageSeenKey]);

  useEffect(() => {
    if (!user?.id) return;
    if (auth.currentUser?.uid === user.id) {
      return subscribeFirestoreMessagesForUser(user.id, () => {
        void fetchRecentMessages();
      });
    }
    const interval = setInterval(() => {
      void fetchRecentMessages();
    }, 15000);
    return () => clearInterval(interval);
  }, [user?.id, fetchRecentMessages]);

  const handleCallCustomer = async (customerId: string, customerName: string) => {
    haptic(15);
    let phone = customerPhones[customerId];
    if (!phone && user?.id) {
      phone = (await resolveCustomerPhone(user.id, customerId)) || "";
      if (phone) {
        setCustomerPhones((prev) => ({ ...prev, [customerId]: phone }));
      }
    }
    initiateCustomerCall(phone || undefined, customerName);
  };

  const handleStatusChange = (status: WorkerStatus) => {
    void setWorkerStatus(status);
  };

  const unseenMsgs = countUnreadItems(
    recentMessages,
    lastSeenMsgAt,
    (message) => message.timestamp
  );

  const handleOpenNotifications = () => {
    if (!messageSeenKey) return;
    const now = new Date();
    markSeen(messageSeenKey, now);
    setLastSeenMsgAt(now.getTime());
  };

  const handleOpenMessages = (customerId?: string) => {
    haptic(10);
    if (messageSeenKey) {
      const now = new Date();
      markSeen(messageSeenKey, now);
      setLastSeenMsgAt(now.getTime());
    }
    navigate(customerId ? `/worker/messages?user=${customerId}` : "/worker/messages");
  };

  const metrics = useMemo(
    () =>
      computeWorkerDashboardMetrics({
        requests,
        recentMessages,
      }),
    [requests, recentMessages]
  );

  const formatTimeAgo = (date: Date) => {
    const mins = Math.floor((Date.now() - date.getTime()) / 60000);
    if (mins < 1) return t("time.justNow");
    if (mins < 60) return `${mins}${t("time.mAgo")}`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}${t("time.hAgo")}`;
    return `${Math.floor(hrs / 24)}${t("time.dAgo")}`;
  };

  const sidebarItems = [
    { icon: LayoutDashboard, label: t("dash.myDashboard"), path: "/worker/dashboard" },
    { icon: MessageSquare, label: t("common.messages"), path: "/worker/messages", badge: unseenMsgs },
    { icon: Phone, label: "Calls", path: "/worker/calls" },
    { icon: Users, label: t("common.contacts"), path: "/worker/contacts" },
    { icon: History, label: t("common.history"), path: "/worker/history" },
    { icon: User, label: t("common.profile"), path: "/worker/profile" },
    { icon: Shield, label: "Privacy Policy", path: "/privacy" },
    { icon: FileText, label: "Terms & Conditions", path: "/terms" },
  ];

  const metricTiles = [
    {
      key: "messages",
      icon: MessageSquare,
      label: t("common.messages"),
      value: metrics.messageThreadsCount,
      iconClass: "text-blue-600 dark:text-blue-400",
      tileBg: "bg-blue-500/10",
      onClick: () => handleOpenMessages(),
    },
    {
      key: "completed",
      icon: CheckCircle2,
      label: t("dash.completed"),
      value: metrics.completedJobsCount,
      iconClass: "text-emerald-600 dark:text-emerald-400",
      tileBg: "bg-emerald-500/10",
      onClick: () => {
        haptic(10);
        navigate("/worker/history");
      },
    },
    {
      key: "rating",
      icon: Star,
      label: t("dash.rating"),
      value: metrics.averageRating,
      iconClass: "text-amber-600 dark:text-amber-400",
      tileBg: "bg-amber-500/10",
      onClick: () => {
        haptic(10);
        navigate("/worker/history");
      },
    },
    {
      key: "calls",
      icon: Phone,
      label: "Direct Calls",
      value: metrics.callableThreadsCount,
      iconClass: "text-green-600 dark:text-green-400",
      tileBg: "bg-green-500/10",
      onClick: () => {
        haptic(10);
        navigate("/worker/calls");
      },
    },
  ];

  const quickShortcuts = [
    {
      icon: MessageSquare,
      label: "Messages",
      subtitle: unseenMsgs > 0 ? `${unseenMsgs} unread` : "Customer chats",
      path: "/worker/messages",
      badge: unseenMsgs,
      iconBg: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
    },
    {
      icon: Phone,
      label: "Calls",
      subtitle: "Recent call log",
      path: "/worker/calls",
      iconBg: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    },
    {
      icon: Users,
      label: "Contacts",
      subtitle: "Customer people",
      path: "/worker/contacts",
      iconBg: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
    },
    {
      icon: History,
      label: "History",
      subtitle: "Completed work",
      path: "/worker/history",
      iconBg: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    },
  ];

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-border bg-muted/30">
        <div className="flex items-center gap-3">
          <Avatar className="w-11 h-11 ring-2 ring-primary/15">
            {user?.avatar ? <AvatarImage src={user.avatar} alt={user.name} /> : null}
            <AvatarFallback className="gradient-primary text-primary-foreground font-semibold">
              {user?.name?.[0] || "W"}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="font-heading font-semibold text-foreground text-sm truncate">
              {user?.name || "Worker"}
            </p>
            <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
          </div>
        </div>
      </div>
      <nav aria-label="Worker menu" className="flex-1 p-3 space-y-1">
        {sidebarItems.map((item) => {
          const isActive = pathname === item.path;
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => {
                haptic(10);
                if (item.path === "/worker/messages") {
                  handleOpenMessages();
                } else {
                  navigate(item.path);
                }
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-colors ${
                isActive
                  ? "bg-primary/12 text-primary font-semibold"
                  : "text-foreground hover:bg-muted font-medium"
              }`}
            >
              <item.icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? "text-primary" : "text-muted-foreground"
                }`}
              />
              <span className="flex-1 text-left truncate">{item.label}</span>
              {(item.badge ?? 0) > 0 && (
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
      <div className="p-3 border-t border-border">
        <button
          type="button"
          onClick={() => logout()}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          {t("common.logout")}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Android Material 3 Top App Bar */}
      <header className="sticky top-0 z-30 h-14 bg-card/90 backdrop-blur-lg border-b border-border/80 px-3 sm:px-4">
        <div className="h-full flex items-center justify-between max-w-6xl mx-auto gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Open navigation drawer"
                  className="rounded-xl shrink-0"
                >
                  <Menu className="w-5 h-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0">
                <SidebarContent />
              </SheetContent>
            </Sheet>
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar className="w-8 h-8 ring-1 ring-border shrink-0">
                {user?.avatar ? <AvatarImage src={user.avatar} alt={user.name} /> : null}
                <AvatarFallback className="gradient-primary text-primary-foreground text-xs font-semibold">
                  {user?.name?.[0] || "W"}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="font-heading font-semibold text-foreground text-sm sm:text-base leading-tight truncate">
                  {user?.name || "Worker"}
                </p>
                <p className="text-[11px] text-muted-foreground leading-tight flex items-center gap-1 truncate">
                  <StatusIcon className={`w-3 h-3 shrink-0 ${statusMeta.textClass}`} />
                  <span>{statusOption.label}</span>
                  {user?.skill ? <span>· {user.skill}</span> : null}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="rounded-xl"
            >
              {theme === "light" ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
            </Button>

            <Popover
              onOpenChange={(open) => {
                if (open) handleOpenNotifications();
              }}
            >
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Notifications"
                  className="relative rounded-xl"
                >
                  <Bell className="w-5 h-5" />
                  {unseenMsgs > 0 && (
                    <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] flex items-center justify-center font-bold tabular-nums">
                      {unseenMsgs > 9 ? "9+" : unseenMsgs}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80 p-0 rounded-2xl" align="end">
                <div className="p-3 border-b border-border flex items-center justify-between">
                  <h4 className="font-heading font-semibold text-foreground text-sm">
                    {t("dash.notifications")}
                  </h4>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {recentMessages.length} recent
                  </span>
                </div>
                <div className="max-h-64 overflow-y-auto">
                  {recentMessages.length > 0 ? (
                    recentMessages.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleOpenMessages(m.senderId)}
                        className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-muted/60 text-left border-b border-border/50 last:border-0 transition-colors"
                      >
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                          <MessageSquare className="w-4 h-4 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {m.senderName}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">{m.text}</p>
                        </div>
                        <span className="text-[11px] text-muted-foreground shrink-0 tabular-nums">
                          {formatTimeAgo(m.timestamp)}
                        </span>
                      </button>
                    ))
                  ) : (
                    <div className="p-6 text-center text-muted-foreground text-sm">
                      {t("dash.noNotifications")}
                    </div>
                  )}
                </div>
              </PopoverContent>
            </Popover>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => logout()}
              aria-label={t("common.logout")}
              title={t("common.logout")}
              className="gap-1.5 text-destructive hover:text-destructive hover:bg-destructive/10 px-2.5 rounded-xl"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">{t("common.logout")}</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-4 pb-24 md:pb-8 space-y-5">
        {/* Availability Hero Card with Material 3 Segmented Control */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          className="rounded-3xl bg-card border border-border/80 shadow-sm p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h1 className="font-heading font-bold text-foreground text-lg sm:text-xl tracking-tight">
                  {t("dash.status")}
                </h1>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-xs font-semibold ${statusMeta.bgClass} ${statusMeta.textClass}`}
                >
                  <StatusIcon className="w-3.5 h-3.5" />
                  {statusOption.label}
                </span>
              </div>
              <p className="text-muted-foreground text-xs sm:text-sm">
                {statusOption.helper}
              </p>
            </div>
            {(user?.skill || user?.location) && (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5 sm:text-right">
                {user?.skill && <span className="font-medium text-foreground">{user.skill}</span>}
                {user?.skill && user?.location && <span>·</span>}
                {user?.location && <span>{user.location}</span>}
              </p>
            )}
          </div>

          <WorkerStatusSegmentedControl
            value={currentStatus}
            onChange={handleStatusChange}
          />
        </motion.section>

        {/* Android Metric Strip */}
        <section aria-label="Worker activity overview" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {metricTiles.map((tile, idx) => {
            const Icon = tile.icon;
            return (
              <motion.button
                key={tile.key}
                type="button"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: idx * 0.04, ease: "easeOut" }}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={tile.onClick}
                className="rounded-2xl bg-card border border-border/80 hover:border-primary/35 shadow-sm p-4 text-left flex items-center gap-3.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${tile.tileBg}`}
                >
                  <Icon className={`w-5 h-5 ${tile.iconClass}`} />
                </div>
                <div className="min-w-0">
                  <p className="text-xl sm:text-2xl font-heading font-bold text-foreground leading-none tabular-nums">
                    {tile.value}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1 truncate">
                    {tile.label}
                  </p>
                </div>
              </motion.button>
            );
          })}
        </section>

        {/* Main Android Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Customer Messages Inbox */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: 0.08, ease: "easeOut" }}
            className="lg:col-span-7 rounded-3xl bg-card border border-border/80 shadow-sm overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-border/70 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-heading font-semibold text-foreground text-base leading-tight">
                    Customer Messages
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Tap a customer to reply or call directly
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {unseenMsgs > 0 && (
                  <Badge variant="destructive" className="tabular-nums">
                    {unseenMsgs} new
                  </Badge>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleOpenMessages()}
                  className="gap-1 text-primary hover:text-primary rounded-xl"
                >
                  <span>Inbox</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <div className="p-3 sm:p-4">
              {loadingMessages && recentMessages.length === 0 ? (
                <div className="space-y-2.5" aria-busy="true" aria-label="Loading messages">
                  {[0, 1, 2].map((skeletonIdx) => (
                    <div
                      key={skeletonIdx}
                      className="h-16 rounded-2xl bg-muted/60 border border-border/40"
                    />
                  ))}
                </div>
              ) : recentMessages.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-muted mx-auto flex items-center justify-center text-muted-foreground">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-foreground">
                      {t("dash.noMessages")}
                    </p>
                    <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                      Stay marked Available so nearby customers can message and call you directly.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleOpenMessages()}
                    className="rounded-xl"
                  >
                    Open Messages
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <AnimatePresence initial={false}>
                    {recentMessages.slice(0, 5).map((m, index) => (
                      <motion.div
                        key={m.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18, delay: index * 0.03 }}
                        className="flex items-center gap-3 p-2.5 sm:p-3 rounded-2xl bg-muted/35 hover:bg-muted/70 border border-border/50 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenMessages(m.senderId)}
                          className="flex items-center gap-3 flex-1 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl"
                        >
                          <Avatar className="w-10 h-10 shrink-0">
                            <AvatarFallback className="bg-primary/12 text-primary font-semibold text-sm">
                              {m.senderName[0] || "C"}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-semibold text-foreground truncate">
                                {m.senderName}
                              </p>
                              <span className="text-[11px] text-muted-foreground shrink-0 tabular-nums">
                                {formatTimeAgo(m.timestamp)}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground truncate mt-0.5">
                              {m.text}
                            </p>
                          </div>
                        </button>

                        {m.senderPhone ? (
                          <Button
                            size="sm"
                            className="h-9 px-3 gap-1.5 rounded-xl bg-green-600 hover:bg-green-700 text-white shrink-0"
                            asChild
                          >
                            <a
                              href={`tel:${m.senderPhone}`}
                              aria-label={`Call ${m.senderName}`}
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span className="text-xs font-medium">Call</span>
                            </a>
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-9 px-3 gap-1.5 rounded-xl shrink-0"
                            onClick={() => void handleCallCustomer(m.senderId, m.senderName)}
                            aria-label={`Call ${m.senderName}`}
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span className="text-xs font-medium">Call</span>
                          </Button>
                        )}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </motion.section>

          {/* Android App Shortcuts + Profile Summary */}
          <div className="lg:col-span-5 space-y-5">
            <motion.section
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: 0.12, ease: "easeOut" }}
              className="rounded-3xl bg-card border border-border/80 shadow-sm p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-heading font-semibold text-foreground text-base">
                  Quick Shortcuts
                </h2>
                <span className="text-xs text-muted-foreground">Tap to open</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {quickShortcuts.map((shortcut) => {
                  const Icon = shortcut.icon;
                  return (
                    <motion.button
                      key={shortcut.path}
                      type="button"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.97 }}
                      transition={{ duration: 0.14 }}
                      onClick={() => {
                        haptic(10);
                        if (shortcut.path === "/worker/messages") {
                          handleOpenMessages();
                        } else {
                          navigate(shortcut.path);
                        }
                      }}
                      className="relative rounded-2xl bg-muted/40 hover:bg-muted/80 border border-border/60 p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center mb-2.5 ${shortcut.iconBg}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <p className="text-sm font-semibold text-foreground leading-tight">
                        {shortcut.label}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                        {shortcut.subtitle}
                      </p>
                      {(shortcut.badge ?? 0) > 0 && (
                        <span className="absolute top-2.5 right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center tabular-nums">
                          {shortcut.badge}
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </motion.section>

            <motion.section
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: 0.16, ease: "easeOut" }}
              className="rounded-3xl bg-card border border-border/80 shadow-sm p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center gap-3">
                <Avatar className="w-12 h-12 ring-2 ring-primary/15 shrink-0">
                  {user?.avatar ? <AvatarImage src={user.avatar} alt={user.name} /> : null}
                  <AvatarFallback className="gradient-primary text-primary-foreground font-semibold">
                    {user?.name?.[0] || "W"}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <h2 className="font-heading font-semibold text-foreground text-base truncate">
                    {user?.name || "Worker Profile"}
                  </h2>
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5 truncate">
                    <Wrench className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span className="truncate">{user?.skill || "Add your trade skills"}</span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-2xl bg-muted/40 border border-border/50 p-2.5 flex items-center gap-2 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  <span className="text-foreground truncate">
                    {user?.location || "Set location"}
                  </span>
                </div>
                <div className="rounded-2xl bg-muted/40 border border-border/50 p-2.5 flex items-center gap-2 min-w-0">
                  <Phone className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  <span className="text-foreground truncate tabular-nums">
                    {user?.phone || "Add phone"}
                  </span>
                </div>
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
                <span>My Profile &amp; Mobile Number</span>
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </Button>
            </motion.section>
          </div>
        </div>
      </main>

      <WorkAssistantChat />
      <WorkerAndroidBottomNav
        unreadMessages={unseenMsgs}
        onOpenMessages={() => handleOpenMessages()}
      />
    </div>
  );
};

export default WorkerDashboard;
