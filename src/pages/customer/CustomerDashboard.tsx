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
  Menu, Sun, Moon, Bell, Users, LogOut,
  Search, MapPin, Star, ArrowRight, MessageSquare,
  Settings, Phone, Heart, Shield, FileText, X, Wrench, History
} from "lucide-react";
import {
  Popover, PopoverContent, PopoverTrigger
} from "@/components/ui/popover";
import { motion } from "framer-motion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import CustomerAssistantChat from "@/components/CustomerAssistantChat";
import { useLastSeen } from "@/hooks/useLastSeen";
import { countUnreadItems, getMessageSeenKey, markSeen, readSeenAt } from "@/lib/unread";
import { getCombinedSkillOptions, useSkillCategories } from "@/lib/skillCategories";
import { parseWorkSkills, WorkSkillIcon } from "@/lib/workSymbols";
import { recordCallHistory } from "@/lib/recentContacts";
import { formatTelLink } from "@/lib/customerPhone";
import { fetchAllMessagesForUser, subscribeFirestoreMessagesForUser } from "@/lib/firestoreMessages";
import { auth } from "@/lib/firebase";
import { toast } from "sonner";

interface RecentMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: Date;
}

const CustomerDashboard = () => {
  const { user, logout, getAllWorkers } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { t } = useLanguage();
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
  const [recentMessages, setRecentMessages] = useState<RecentMessage[]>([]);
  const [lastSeenMsgAt, setLastSeenMsgAt] = useState(0);

  const messageSeenKey = user?.id ? getMessageSeenKey("customer", user.id) : null;

  const fetchRecentMessages = useCallback(async () => {
    if (!user?.id) return;
    const allMsgs = await fetchAllMessagesForUser(user.id);
    const incoming = allMsgs.filter((m) => m.receiverId === user.id && m.senderId !== user.id);

    if (incoming.length === 0) {
      setRecentMessages([]);
      return;
    }

    const senderIds = [...new Set(incoming.map((m) => m.senderId))];
    const { data: profiles } = await supabase
      .from("profiles_public")
      .select("user_id, name")
      .in("user_id", senderIds);

    const nameMap = new Map((profiles || []).map((p) => [p.user_id, p.name]));

    const latestBySender = new Map<string, RecentMessage>();
    incoming.forEach((m) => {
      if (!latestBySender.has(m.senderId)) {
        latestBySender.set(m.senderId, {
          id: m.id,
          senderId: m.senderId,
          senderName: nameMap.get(m.senderId) || m.senderName || "Worker",
          text: m.text,
          timestamp: m.timestamp,
        });
      }
    });

    setRecentMessages(Array.from(latestBySender.values()).slice(0, 5));
  }, [user?.id]);

  useEffect(() => {
    getAllWorkers().then(setAllWorkers);
    if (user?.id) {
      void fetchRecentMessages();
    }
  }, [getAllWorkers, user?.id, fetchRecentMessages]);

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
    }, 10000);
    return () => clearInterval(interval);
  }, [user?.id, fetchRecentMessages]);

  const unseenMsgs = countUnreadItems(recentMessages, lastSeenMsgAt, (message) => message.timestamp);
  const totalNotifications = unseenMsgs;

  const handleOpenNotifications = () => {
    if (!messageSeenKey) return;
    const now = new Date();
    markSeen(messageSeenKey, now);
    setLastSeenMsgAt(now.getTime());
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
        if (!workerSkills.includes(workQ)) return false;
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
    { icon: MessageSquare, label: t("common.messages"), path: "/customer/messages", badge: unseenMsgs },
    { icon: Phone, label: "Calls", path: "/customer/calls" },
    { icon: Heart, label: "Liked Workers", path: "/customer/saved" },
    { icon: Users, label: t("common.contacts"), path: "/customer/contacts" },
    { icon: History, label: t("common.history"), path: "/customer/history" },
    { icon: Settings, label: t("common.settings"), path: "/customer/settings" },
    { icon: Shield, label: "Privacy", path: "/privacy" },
    { icon: FileText, label: "Terms", path: "/terms" },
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
            <p className="font-medium text-foreground text-sm">{user?.name || "Customer"}</p>
            <p className="text-xs text-muted-foreground">{user?.email}</p>
          </div>
        </div>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {sidebarItems.map(item => (
          <button key={item.label} onClick={() => { navigate(item.path); setSidebarOpen(false); }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-foreground hover:bg-muted transition-colors active:scale-[0.98]">
            <item.icon className="w-4 h-4 text-muted-foreground" />
            <span className="flex-1 text-left">{item.label}</span>
            {(item.badge ?? 0) > 0 && (
              <span className="w-5 h-5 rounded-full bg-destructive text-destructive-foreground text-[10px] flex items-center justify-center">{item.badge}</span>
            )}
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
              <h4 className="font-medium text-foreground truncate">{w.name}</h4>
              <p className="text-xs text-muted-foreground capitalize">{w.status || "offline"}</p>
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
                  <span>{skill}</span>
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
            <MessageSquare className="w-3.5 h-3.5" /> Message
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
                <Phone className="w-3.5 h-3.5" /> Call
              </a>
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              className="flex-1 gap-1.5 text-muted-foreground"
              onClick={(e) => {
                e.stopPropagation();
                toast.info("Worker phone number is not available.");
              }}
            >
              <Phone className="w-3.5 h-3.5" /> Call
            </Button>
          )}
        </div>
      </motion.div>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-md border-b border-border px-4 py-3">
        <div className="flex items-center justify-between max-w-5xl mx-auto">
          <div className="flex items-center gap-3">
            <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
              <SheetTrigger asChild><Button variant="ghost" size="icon"><Menu className="w-5 h-5" /></Button></SheetTrigger>
              <SheetContent side="left" className="w-64 p-0"><SidebarContent /></SheetContent>
            </Sheet>
            <div className="flex items-center gap-2">
              <Avatar className="w-8 h-8">
                {user?.avatar ? <AvatarImage src={user.avatar} alt={user.name} /> : null}
                <AvatarFallback className="gradient-accent text-accent-foreground text-xs">{user?.name?.[0] || "C"}</AvatarFallback>
              </Avatar>
              <span className="font-heading font-semibold text-foreground hidden sm:block">{user?.name}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={toggleTheme}>
              {theme === "light" ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
            </Button>
            <Popover onOpenChange={(open) => { if (open) handleOpenNotifications(); }}>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" className="relative">
                  <Bell className="w-5 h-5" />
                  {totalNotifications > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-5 h-5 rounded-full bg-destructive text-destructive-foreground text-[10px] flex items-center justify-center font-bold">
                      {totalNotifications > 9 ? "9+" : totalNotifications}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80 p-0" align="end">
                <div className="p-3 border-b border-border">
                  <h4 className="font-heading font-semibold text-foreground text-sm">{t("dash.notifications")}</h4>
                </div>
                <div className="max-h-64 overflow-y-auto">
                  {recentMessages.map(m => (
                    <button key={m.id} onClick={() => handleOpenMessages(m.senderId)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-muted/50 text-left border-b border-border/50">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <MessageSquare className="w-4 h-4 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{m.senderName}</p>
                        <p className="text-xs text-muted-foreground truncate">{m.text}</p>
                      </div>
                    </button>
                  ))}
                  {totalNotifications === 0 && recentMessages.length === 0 && (
                    <div className="p-6 text-center text-muted-foreground text-sm">{t("dash.noNotifications")}</div>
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
              className="gap-1.5 text-destructive hover:text-destructive hover:bg-destructive/10 px-2 sm:px-3"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">{t("common.logout")}</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 space-y-6">

        {/* Search Workers */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="glass-card rounded-2xl p-6 space-y-4">
          <h2 className="font-heading font-bold text-foreground text-xl">{t("dash.searchWorkers")}</h2>
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="relative">
              <Wrench className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              <Input
                value={workFilter}
                onChange={e => setWorkFilter(e.target.value)}
                placeholder={`${t("dash.searchByWork")} (e.g., Plumber)`}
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
                  <span>{skill}</span>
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
    </div>
  );
};

export default CustomerDashboard;
