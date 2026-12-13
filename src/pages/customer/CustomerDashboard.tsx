import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, type User as AppUser } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  Menu, Sun, Moon, Users, LogOut,
  Search, MapPin, Star, ArrowRight, MessageSquare,
  Settings, Phone, Heart, Shield, FileText, X, Wrench, History
} from "lucide-react";
import { motion } from "framer-motion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import CustomerAssistantChat from "@/components/CustomerAssistantChat";
import CustomerAndroidBottomNav from "@/components/customer/CustomerAndroidBottomNav";
import NotificationsPopover from "@/components/NotificationsPopover";
import { useLastSeen } from "@/hooks/useLastSeen";
import { countUnreadItems, getMessageSeenKey, markSeen, readSeenAt } from "@/lib/unread";
import { getCombinedSkillOptions, useSkillCategories } from "@/lib/skillCategories";
import { parseWorkSkills, WorkSkillIcon } from "@/lib/workSymbols";
import { recordCallHistory } from "@/lib/recentContacts";
import { formatTelLink } from "@/lib/customerPhone";
import { fetchAllMessagesForUser, subscribeFirestoreMessagesForUser } from "@/lib/firestoreMessages";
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
import { toast } from "sonner";

const CustomerDashboard = () => {
  const { user, logout, getAllWorkers } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { t, tSkill } = useLanguage();
  const navigate = useNavigate();
  useLastSeen();
  const adminCats = useSkillCategories();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [workFilter, setWorkFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [_showResults, setShowResults] = useState(false);
  const [allWorkers, setAllWorkers] = useState<AppUser[]>([]);
  const SKILLS = useMemo(() => {
    const workerDefinedSkills = allWorkers.flatMap((w) => parseWorkSkills(w.skill));
    return getCombinedSkillOptions(adminCats, workerDefinedSkills);
  }, [adminCats, allWorkers]);
  const [allNotifications, setAllNotifications] = useState<UserNotificationItem[]>([]);
  const [lastSeenMsgAt, setLastSeenMsgAt] = useState(0);

  const messageSeenKey = user?.id ? getMessageSeenKey("customer", user.id) : null;

  const fetchNotifications = useCallback(async () => {
    if (!user?.id) return;
    const [allMsgs, storedNotifications, deletedNotificationIds] = await Promise.all([
      fetchAllMessagesForUser(user.id),
      fetchFirestoreNotifications(user.id),
      fetchFirestoreDeletedNotificationIds(user.id),
    ]);

    const incoming = allMsgs
      .filter((m) => m.receiverId === user.id && m.senderId !== user.id)
      .map((m) => ({
        id: m.id,
        senderId: m.senderId,
        receiverId: m.receiverId,
        text: m.text,
        ts: m.timestamp.getTime(),
        senderName: m.senderName,
      }));

    const senderIds = Array.from(
      new Set([
        ...incoming.map((m) => m.senderId),
        ...storedNotifications.map((n) => n.senderId),
      ].filter(Boolean))
    );

    let publicProfiles: Array<{ user_id: string; name?: string | null }> = [];
    if (senderIds.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles_public")
        .select("user_id, name")
        .in("user_id", senderIds);
      publicProfiles = (profiles || []) as typeof publicProfiles;
    }

    const items = buildAllNotificationsFromMessages({
      userId: user.id,
      messages: incoming,
      storedNotifications,
      publicProfiles,
      deletedIds: deletedNotificationIds,
      fallbackSenderLabel: t("common.worker"),
    });

    setAllNotifications(items);
  }, [user?.id, t]);

  useEffect(() => {
    getAllWorkers().then(setAllWorkers);
    if (user?.id) {
      void fetchNotifications();
    }
  }, [getAllWorkers, user?.id, fetchNotifications]);

  useEffect(() => {
    if (!messageSeenKey) return;
    setLastSeenMsgAt(readSeenAt(messageSeenKey));
  }, [messageSeenKey]);

  useEffect(() => {
    if (!user?.id) return;
    const handleRefresh = () => {
      void fetchNotifications();
    };
    window.addEventListener("focus", handleRefresh);
    window.addEventListener("storage", handleRefresh);

    if (auth.currentUser?.uid === user.id) {
      const unsubMessages = subscribeFirestoreMessagesForUser(user.id, () => {
        void fetchNotifications();
      });
      const unsubNotifications = subscribeFirestoreNotificationsForUser(user.id, () => {
        void fetchNotifications();
      });
      return () => {
        window.removeEventListener("focus", handleRefresh);
        window.removeEventListener("storage", handleRefresh);
        unsubMessages();
        unsubNotifications();
      };
    }
    const interval = setInterval(() => {
      void fetchNotifications();
    }, 10000);
    return () => {
      window.removeEventListener("focus", handleRefresh);
      window.removeEventListener("storage", handleRefresh);
      clearInterval(interval);
    };
  }, [user?.id, fetchNotifications]);

  const unseenMsgs = countUnreadItems(
    allNotifications,
    lastSeenMsgAt,
    (notification) => notification.timestamp
  );
  const totalNotifications = unseenMsgs;

  const formatTimeAgo = (date: Date) => {
    const mins = Math.floor((Date.now() - date.getTime()) / 60000);
    if (mins < 1) return t("time.justNow");
    if (mins < 60) return `${mins}${t("time.mAgo")}`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}${t("time.hAgo")}`;
    return `${Math.floor(hrs / 24)}${t("time.dAgo")}`;
  };

  const handleOpenNotifications = () => {
    if (!messageSeenKey) return;
    const now = new Date();
    markSeen(messageSeenKey, now);
    setLastSeenMsgAt(now.getTime());
  };

  const handleDeleteNotifications = async (ids: string[]) => {
    if (!user?.id || ids.length === 0) return;
    const { deletedIds } = await permanentlyDeleteNotifications(user.id, ids);
    setAllNotifications((prev) => applyNotificationDeletion(prev, deletedIds));
    toast.success(
      ids.length === 1
        ? "1 notification deleted permanently."
        : `${ids.length} notifications deleted permanently.`
    );
  };

  const handleOpenMessages = (workerId?: string) => {
    if (messageSeenKey) {
      const now = new Date();
      markSeen(messageSeenKey, now);
      setLastSeenMsgAt(now.getTime());
    }

    navigate(workerId ? `/customer/messages?user=${workerId}` : "/customer/messages");
  };

  const applyFilters = (workers: AppUser[]) => {
    const workQ = workFilter.trim().toLowerCase();
    const locQ = locationFilter.trim().toLowerCase();
    return workers.filter(w => {
      if (workQ) {
        const workerSkills = (w.skill || "").toLowerCase();
        const matchesCanonical = workerSkills.includes(workQ);
        const matchesTranslated = parseWorkSkills(w.skill).some((skill) =>
          tSkill(skill).toLowerCase().includes(workQ)
        );
        if (!matchesCanonical && !matchesTranslated) return false;
      }
      if (locQ && !(w.location || "").trim().toLowerCase().includes(locQ)) return false;
      return true;
    });
  };

  const availableWorkers = applyFilters(allWorkers.filter(w => w.status === "available"));
  const busyWorkers = applyFilters(allWorkers.filter(w => w.status === "busy"));
  const offlineWorkers = applyFilters(allWorkers.filter(w => w.status === "offline" || !w.status));

  const handleSearch = () => {
    getAllWorkers().then(setAllWorkers);
    setShowResults(true);
  };

  const sidebarItems = [
    { icon: Heart, label: t("common.likedWorkers"), path: "/customer/saved" },
    { icon: Users, label: t("common.contacts"), path: "/customer/contacts" },
    { icon: History, label: t("common.history"), path: "/customer/history" },
    { icon: Settings, label: t("common.settings"), path: "/customer/settings" },
    { icon: Shield, label: t("common.privacy"), path: "/privacy" },
    { icon: FileText, label: t("common.terms"), path: "/terms" },
  ];

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-border">
        <div className="flex items-center gap-3">
          <Avatar className="w-10 h-10">
            {user?.avatar ? <AvatarImage src={user.avatar} alt={user.name} /> : null}
            <AvatarFallback className="gradient-accent text-accent-foreground">{user?.name?.[0] || "C"}</AvatarFallback>
          </Avatar>
          <div>
            <p className="font-medium text-foreground text-sm">{user?.name || t("common.customer")}</p>
            <p className="text-xs text-muted-foreground">{user?.email}</p>
          </div>
        </div>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {sidebarItems.map(item => (
          <button key={item.path} onClick={() => { navigate(item.path); setSidebarOpen(false); }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-foreground hover:bg-muted transition-colors active:scale-[0.98]">
            <item.icon className="w-4 h-4 text-muted-foreground" />
            <span className="flex-1 text-left">{item.label}</span>
          </button>
        ))}
      </nav>
      <div className="p-3 border-t border-border">
        <button onClick={() => logout()} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-destructive hover:bg-destructive/10 transition-colors">
          <LogOut className="w-4 h-4" />{t("common.logout")}
        </button>
      </div>
    </div>
  );

  const WorkerCard = ({ w, i }: { w: AppUser; i: number }) => {
    const workerSkills = parseWorkSkills(w.skill);
    return (
      <motion.div key={w.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
        onClick={() => navigate(`/customer/worker/${w.id}`)}
        className="glass-card rounded-2xl p-5 cursor-pointer hover:border-primary/30 hover:shadow-xl transition-all group flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3 mb-3">
            <Avatar className="w-12 h-12">
              {w.avatar ? <AvatarImage src={w.avatar} alt={w.name} /> : null}
              <AvatarFallback className="gradient-primary text-primary-foreground">{w.name[0]}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <h4 className="font-medium text-foreground truncate">
                {w.name && w.name !== "Worker" ? w.name : t("common.worker")}
              </h4>
              <p className="text-xs text-muted-foreground">{t(`status.${w.status || "offline"}`)}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
          </div>
          {workerSkills.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {workerSkills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/10 text-primary text-xs font-medium"
                >
                  <WorkSkillIcon skill={skill} className="w-3 h-3 shrink-0" />
                  <span>{tSkill(skill)}</span>
                </span>
              ))}
            </div>
          )}
          <div className="space-y-1 text-sm text-muted-foreground">
            <p className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 shrink-0" /><span className="truncate">{w.location}</span></p>
            <p className="flex items-center gap-1.5"><Star className="w-3.5 h-3.5 shrink-0" />{w.experience} {t("dash.yrsExp")}</p>
          </div>
        </div>
        <div className="mt-4 pt-3 border-t border-border/60 flex gap-2">
          <Button
            size="sm"
            className="flex-1 gradient-primary text-primary-foreground gap-1.5"
            onClick={(e) => {
              e.stopPropagation();
              handleOpenMessages(w.id);
            }}
          >
            <MessageSquare className="w-3.5 h-3.5" /> {t("common.message")}
          </Button>
          {w.phone ? (
            <Button
              size="sm"
              className="flex-1 gap-1.5 bg-green-600 hover:bg-green-700 text-white"
              asChild
            >
              <a
                href={formatTelLink(w.phone) || `tel:${w.phone.trim()}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (user?.id) {
                    recordCallHistory(user.id, { id: w.id, name: w.name, phone: w.phone });
                  }
                }}
              >
                <Phone className="w-3.5 h-3.5" /> {t("common.call")}
              </a>
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              className="flex-1 gap-1.5 text-muted-foreground"
              onClick={(e) => {
                e.stopPropagation();
                toast.info(t("dash.workerPhoneUnavailable"));
              }}
            >
              <Phone className="w-3.5 h-3.5" /> {t("common.call")}
            </Button>
          )}
        </div>
      </motion.div>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-md border-b border-border px-4 py-3">
        <div className="flex items-center justify-between max-w-5xl mx-auto gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Open navigation drawer" className="shrink-0">
                  <Menu className="w-5 h-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0"><SidebarContent /></SheetContent>
            </Sheet>
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar className="w-8 h-8 shrink-0">
                {user?.avatar ? <AvatarImage src={user.avatar} alt={user.name} /> : null}
                <AvatarFallback className="gradient-accent text-accent-foreground text-xs">{user?.name?.[0] || "C"}</AvatarFallback>
              </Avatar>
              <span className="font-heading font-semibold text-foreground text-sm sm:text-base leading-tight truncate">
                {user?.name || t("common.customer")}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <Button variant="ghost" size="icon" onClick={toggleTheme}>
              {theme === "light" ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
            </Button>
            <NotificationsPopover
              notifications={allNotifications}
              unseenCount={totalNotifications}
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
              className="gap-1.5 text-destructive hover:text-destructive hover:bg-destructive/10 px-2 sm:px-3"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">{t("common.logout")}</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 pb-24 space-y-6">

        {/* Search Workers */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="glass-card rounded-2xl p-6 space-y-4">
          <h2 className="font-heading font-bold text-foreground text-xl">{t("dash.searchWorkers")}</h2>
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="relative">
              <Wrench className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              <Input
                value={workFilter}
                onChange={e => setWorkFilter(e.target.value)}
                placeholder={t("dash.searchByWorkPlaceholder")}
                aria-label={t("dash.searchByWork")}
                className="pl-9 pr-8"
              />
              {workFilter && (
                <button
                  type="button"
                  onClick={() => setWorkFilter("")}
                  aria-label="Clear work search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              <Input
                value={locationFilter}
                onChange={e => setLocationFilter(e.target.value)}
                placeholder={t("dash.searchByLocation")}
                aria-label={t("dash.searchByLocation")}
                className="pl-9 pr-8"
              />
              {locationFilter && (
                <button
                  type="button"
                  onClick={() => setLocationFilter("")}
                  aria-label="Clear location search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <Button onClick={handleSearch} className="gradient-primary text-primary-foreground gap-2">
              <Search className="w-4 h-4" /> {t("common.search")}
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setWorkFilter("")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                !workFilter.trim()
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-muted/60 text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span>{t("common.all")}</span>
            </button>
            {SKILLS.map((skill) => {
              const isSelected = workFilter.trim().toLowerCase() === skill.toLowerCase();
              return (
                <button
                  key={skill}
                  type="button"
                  onClick={() => setWorkFilter(isSelected ? "" : skill)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    isSelected
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-muted/60 text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
                  }`}
                >
                  <WorkSkillIcon skill={skill} className="w-3.5 h-3.5 shrink-0" />
                  <span>{tSkill(skill)}</span>
                </button>
              );
            })}
          </div>
        </motion.div>

        <Tabs defaultValue="available" className="w-full">
          <TabsList className="w-full grid grid-cols-3">
            <TabsTrigger value="available" className="gap-1.5"><span className="w-2 h-2 rounded-full bg-green-500" />{t("dash.available")} ({availableWorkers.length})</TabsTrigger>
            <TabsTrigger value="busy" className="gap-1.5"><span className="w-2 h-2 rounded-full bg-yellow-500" />{t("dash.busy")} ({busyWorkers.length})</TabsTrigger>
            <TabsTrigger value="offline" className="gap-1.5"><span className="w-2 h-2 rounded-full bg-muted-foreground/50" />{t("dash.offline")} ({offlineWorkers.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="available">
            {availableWorkers.length === 0 ? <p className="text-center text-muted-foreground py-12">{t("dash.noWorkersFound")}</p> : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">{availableWorkers.map((w, i) => <WorkerCard key={w.id} w={w} i={i} />)}</div>
            )}
          </TabsContent>
          <TabsContent value="busy">
            {busyWorkers.length === 0 ? <p className="text-center text-muted-foreground py-12">{t("dash.noWorkersFound")}</p> : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">{busyWorkers.map((w, i) => <WorkerCard key={w.id} w={w} i={i} />)}</div>
            )}
          </TabsContent>
          <TabsContent value="offline">
            {offlineWorkers.length === 0 ? <p className="text-center text-muted-foreground py-12">{t("dash.noWorkersFound")}</p> : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">{offlineWorkers.map((w, i) => <WorkerCard key={w.id} w={w} i={i} />)}</div>
            )}
          </TabsContent>
        </Tabs>
      </main>

      {/* Customer AI Assistant */}
      <CustomerAssistantChat workers={allWorkers} />
      <CustomerAndroidBottomNav
        unreadMessages={unseenMsgs}
        onOpenMessages={() => handleOpenMessages()}
      />
    </div>
  );
};

export default CustomerDashboard;
