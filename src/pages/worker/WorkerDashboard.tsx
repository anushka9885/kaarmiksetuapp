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
  LayoutDashboard,
  History,
  MessageSquare,
  Users,
  LogOut,
  CheckCircle2,
  Star,
  Shield,
  FileText,
  Phone,
  ArrowUpRight,
  Clock3,
  CircleSlash,
  Settings,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import WorkAssistantChat from "@/components/WorkAssistantChat";
import NotificationsPopover from "@/components/NotificationsPopover";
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
  WORKER_SIDEBAR_NAV_ITEMS,
} from "@/lib/workerDashboardMetrics";
import { parseWorkSkills } from "@/lib/workSymbols";
import { getWorkHistoryForWorker } from "@/lib/workHistory";
import {
  buildWorkerHistoryRecords,
  type WorkerHistoryRecord,
} from "@/lib/workerHistoryAggregator";
import {
  applyNotificationDeletion,
  buildAllNotificationsFromMessages,
  type UserNotificationItem,
} from "@/lib/notificationModel";
import {
  fetchFirestoreDeletedNotificationIds,
  fetchFirestoreNotifications,
  permanentlyDeleteNotifications,
  subscribeFirestoreNotificationsForUser,
} from "@/lib/notifications";
import { auth } from "@/lib/firebase";
import { haptic } from "@/lib/haptics";
import { toast } from "sonner";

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
  const { t, tSkill } = useLanguage();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useLastSeen();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [requests, setRequests] = useState<JobRequest[]>([]);
  const [historyRecords, setHistoryRecords] = useState<WorkerHistoryRecord[]>([]);
  const [recentMessages, setRecentMessages] = useState<WorkerRecentMessageItem[]>([]);
  const [allNotifications, setAllNotifications] = useState<UserNotificationItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [lastSeenMsgAt, setLastSeenMsgAt] = useState(0);
  const [customerPhones, setCustomerPhones] = useState<Record<string, string>>({});

  const messageSeenKey = user?.id ? getMessageSeenKey("worker", user.id) : null;
  const currentStatus: WorkerStatus = user?.status || "offline";
  const statusLabel = t(`status.${currentStatus}`);
  const statusHelper = t(
    currentStatus === "available"
      ? "dash.statusHelperAvailable"
      : currentStatus === "busy"
        ? "dash.statusHelperBusy"
        : "dash.statusHelperOffline"
  );
  const formattedWorkerSkills = useMemo(() => {
    if (!user?.skill) return "";
    return parseWorkSkills(user.skill).map((s) => tSkill(s)).join(", ");
  }, [user?.skill, tSkill]);
  const statusMeta = STATUS_BADGE_META[currentStatus];
  const StatusIcon = statusMeta.icon;

  const loadDashboardData = useCallback(async () => {
    if (!user?.id) {
      setLoadingMessages(false);
      return;
    }

    try {
      const [reqs, allMsgs, storedNotifications, deletedNotificationIds] = await Promise.all([
        getRequestsForUser(user.id, "worker").catch(() => [] as JobRequest[]),
        fetchAllMessagesForUser(user.id),
        fetchFirestoreNotifications(user.id),
        fetchFirestoreDeletedNotificationIds(user.id),
      ]);
      const directEntries = getWorkHistoryForWorker(user.id);

      setRequests(reqs);

      const normalizedAllMsgs = allMsgs.map((m) => ({
        id: m.id,
        senderId: m.senderId,
        receiverId: m.receiverId,
        text: m.text,
        ts: m.timestamp.getTime(),
        senderName: m.senderName,
        senderPhone: m.senderPhone,
        senderAvatar: m.senderAvatar,
      }));

      const incomingMsgs = normalizedAllMsgs.filter(
        (m) => m.receiverId === user.id && m.senderId !== user.id
      );

      const idSet = new Set<string>();
      for (const m of normalizedAllMsgs) {
        const pid = m.senderId === user.id ? m.receiverId : m.senderId;
        if (pid && pid !== user.id) idSet.add(pid);
      }
      for (const r of reqs) {
        if (r.customerId && r.customerId !== user.id) idSet.add(r.customerId);
      }
      for (const d of directEntries) {
        if (d.customerId && d.customerId !== user.id) idSet.add(d.customerId);
      }
      for (const n of storedNotifications) {
        if (n.senderId && n.senderId !== user.id) idSet.add(n.senderId);
      }

      const customerIds = Array.from(idSet);
      let publicProfiles: Array<{
        user_id: string;
        name?: string | null;
        avatar_url?: string | null;
      }> = [];
      let connectedProfiles: Array<{
        user_id: string;
        name?: string | null;
        phone?: string | null;
        avatar_url?: string | null;
      }> = [];
      let phoneMap: Record<string, string> = {};

      if (customerIds.length > 0) {
        const [publicRes, connectedRes, resolvedPhones] = await Promise.all([
          supabase
            .from("profiles_public")
            .select("user_id, name, avatar_url")
            .in("user_id", customerIds),
          !isSupabaseConfigured
            ? supabase
                .from("connected_customer_profiles")
                .select("user_id, name, phone, avatar_url")
                .in("user_id", customerIds)
            : Promise.resolve({ data: [] }),
          fetchConnectedCustomerPhones(user.id, customerIds),
        ]);
        publicProfiles = (publicRes.data || []) as typeof publicProfiles;
        connectedProfiles = (connectedRes.data || []) as typeof connectedProfiles;
        phoneMap = resolvedPhones;
      }

      const items =
        incomingMsgs.length > 0
          ? buildWorkerRecentMessagesFromData({
              messages: incomingMsgs,
              publicProfiles,
              connectedProfiles,
              connectedPhones: phoneMap,
              maxSenders: 5,
            })
          : [];

      const unifiedHistory = buildWorkerHistoryRecords({
        workerId: user.id,
        workerSkill: user.skill || "General Work",
        workerLocation: user.location || "",
        requests: reqs,
        messages: normalizedAllMsgs,
        directEntries,
        publicProfiles,
        connectedProfiles,
        connectedPhones: phoneMap,
      });

      const notificationItems = buildAllNotificationsFromMessages({
        userId: user.id,
        messages: incomingMsgs,
        storedNotifications,
        publicProfiles,
        connectedProfiles,
        deletedIds: deletedNotificationIds,
        fallbackSenderLabel: t("common.customer"),
      });

      setRecentMessages(items);
      setAllNotifications(notificationItems);
      setHistoryRecords(unifiedHistory);
      if (Object.keys(phoneMap).length > 0) {
        setCustomerPhones((prev) => ({ ...prev, ...phoneMap }));
      }
    } catch {
      // Keep existing state on transient network failure so dashboard never blocks
    } finally {
      setLoadingMessages(false);
    }
  }, [user?.id, user?.skill, user?.location, getRequestsForUser, t]);

  useEffect(() => {
    if (!user?.id) {
      setLoadingMessages(false);
      return;
    }

    void loadDashboardData();
  }, [user?.id, loadDashboardData]);

  useEffect(() => {
    if (!messageSeenKey) return;
    setLastSeenMsgAt(readSeenAt(messageSeenKey));
  }, [messageSeenKey]);

  useEffect(() => {
    if (!user?.id) return;

    const handleRefresh = () => {
      void loadDashboardData();
    };
    window.addEventListener("focus", handleRefresh);
    window.addEventListener("storage", handleRefresh);

    if (auth.currentUser?.uid === user.id) {
      const unsubMessages = subscribeFirestoreMessagesForUser(user.id, () => {
        void loadDashboardData();
      });
      const unsubNotifications = subscribeFirestoreNotificationsForUser(user.id, () => {
        void loadDashboardData();
      });
      return () => {
        window.removeEventListener("focus", handleRefresh);
        window.removeEventListener("storage", handleRefresh);
        unsubMessages();
        unsubNotifications();
      };
    }

    const interval = setInterval(() => {
      void loadDashboardData();
    }, 15000);
    return () => {
      window.removeEventListener("focus", handleRefresh);
      window.removeEventListener("storage", handleRefresh);
      clearInterval(interval);
    };
  }, [user?.id, loadDashboardData]);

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

  const unseenNotifications = countUnreadItems(
    allNotifications,
    lastSeenMsgAt,
    (notification) => notification.timestamp
  );

  const handleOpenNotifications = () => {
    if (!messageSeenKey) return;
    const now = new Date();
    markSeen(messageSeenKey, now);
    setLastSeenMsgAt(now.getTime());
  };

  const handleDeleteNotifications = async (ids: string[]) => {
    if (!user?.id || ids.length === 0) return;
    haptic(15);
    const { deletedIds } = await permanentlyDeleteNotifications(user.id, ids);
    setAllNotifications((prev) => applyNotificationDeletion(prev, deletedIds));
    toast.success(
      ids.length === 1
        ? "1 notification deleted permanently."
        : `${ids.length} notifications deleted permanently.`
    );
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
        historyRecords,
      }),
    [requests, recentMessages, historyRecords]
  );

  const formatTimeAgo = (date: Date) => {
    const mins = Math.floor((Date.now() - date.getTime()) / 60000);
    if (mins < 1) return t("time.justNow");
    if (mins < 60) return `${mins}${t("time.mAgo")}`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}${t("time.hAgo")}`;
    return `${Math.floor(hrs / 24)}${t("time.dAgo")}`;
  };

  const sidebarMeta = {
    dashboard: { icon: LayoutDashboard, label: t("dash.myDashboard") },
    contacts: { icon: Users, label: t("common.contacts") },
    history: { icon: History, label: t("common.history") },
    settings: { icon: Settings, label: t("common.settings") },
    privacy: { icon: Shield, label: t("auth.privacyPolicy") },
    terms: { icon: FileText, label: t("auth.termsConditions") },
  } as const;

  const sidebarItems = WORKER_SIDEBAR_NAV_ITEMS.map((item) => ({
    ...item,
    ...sidebarMeta[item.key],
  }));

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
      value: metrics.averageRating === "N/A" ? t("common.na") : metrics.averageRating,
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
      label: t("dash.directCalls"),
      value: metrics.callableThreadsCount,
      iconClass: "text-green-600 dark:text-green-400",
      tileBg: "bg-green-500/10",
      onClick: () => {
        haptic(10);
        navigate("/worker/calls");
      },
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
              {user?.name || t("common.worker")}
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
                navigate(item.path);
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
                  {user?.name || t("common.worker")}
                </p>
                <p className="text-[11px] text-muted-foreground leading-tight flex items-center gap-1 truncate">
                  <StatusIcon className={`w-3 h-3 shrink-0 ${statusMeta.textClass}`} />
                  <span>{statusLabel}</span>
                  {formattedWorkerSkills ? <span>· {formattedWorkerSkills}</span> : null}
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

            <NotificationsPopover
              notifications={allNotifications}
              unseenCount={unseenNotifications}
              lastSeenAt={lastSeenMsgAt}
              title={t("dash.notifications")}
              emptyText={t("dash.noNotifications")}
              formatTimeAgo={formatTimeAgo}
              onOpenNotifications={handleOpenNotifications}
              onSelectNotification={(item) => handleOpenMessages(item.senderId)}
              onDeleteNotifications={handleDeleteNotifications}
            />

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

      <main className="max-w-6xl mx-auto px-4 pt-4 pb-24 space-y-5">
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
                  {statusLabel}
                </span>
              </div>
              <p className="text-muted-foreground text-xs sm:text-sm">
                {statusHelper}
              </p>
            </div>
            {(formattedWorkerSkills || user?.location) && (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5 sm:text-right">
                {formattedWorkerSkills && <span className="font-medium text-foreground">{formattedWorkerSkills}</span>}
                {formattedWorkerSkills && user?.location && <span>·</span>}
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

        {/* Customer Messages Inbox */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.08, ease: "easeOut" }}
          className="rounded-3xl bg-card border border-border/80 shadow-sm overflow-hidden"
        >
            <div className="px-5 py-4 border-b border-border/70 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-heading font-semibold text-foreground text-base leading-tight">
                    {t("dash.customerMessages")}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {t("dash.customerMessagesSub")}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {unseenMsgs > 0 && (
                  <Badge variant="destructive" className="tabular-nums">
                    {unseenMsgs} {t("dash.new")}
                  </Badge>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleOpenMessages()}
                  className="gap-1 text-primary hover:text-primary rounded-xl"
                >
                  <span>{t("dash.inbox")}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <div className="p-3 sm:p-4">
              {loadingMessages && recentMessages.length === 0 ? (
                <div className="space-y-2.5" aria-busy="true" aria-label={t("common.loading")}>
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
                      {t("dash.stayAvailableHint")}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleOpenMessages()}
                    className="rounded-xl"
                  >
                    {t("dash.openMessages")}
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
                              aria-label={`${t("common.call")} ${m.senderName}`}
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span className="text-xs font-medium">{t("common.call")}</span>
                            </a>
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-9 px-3 gap-1.5 rounded-xl shrink-0"
                            onClick={() => void handleCallCustomer(m.senderId, m.senderName)}
                            aria-label={`${t("common.call")} ${m.senderName}`}
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span className="text-xs font-medium">{t("common.call")}</span>
                          </Button>
                        )}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </motion.section>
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
