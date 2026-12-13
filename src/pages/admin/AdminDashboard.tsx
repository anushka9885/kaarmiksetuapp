import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, doc, getDoc, getDocs, limit, query } from "firebase/firestore";
import { supabase } from "@/integrations/supabase/client";
import { auth, db } from "@/lib/firebase";
import { checkCurrentUserIsAdmin } from "@/lib/adminService";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Users, UserCheck, Wrench, ShoppingBag, CheckCircle2, Search,
  Ban, Trash2, LogOut, Loader2, ShieldAlert, Star, Calendar,
  Settings as SettingsIcon, LayoutDashboard, Briefcase, UserPlus,
  Tag, Sun, Moon, Bell, Lock, Plus, X, Download, Flag
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger
} from "@/components/ui/alert-dialog";
import { DEFAULT_SKILL_CATEGORIES, saveSkillCategories, useSkillCategories } from "@/lib/skillCategories";

interface Stats {
  total_users: number;
  active_users: number;
  total_workers: number;
  total_customers: number;
  jobs_completed: number;
  jobs_pending: number;
  jobs_active: number;
}

interface ProfileRow {
  user_id: string;
  name: string;
  email: string;
  role: string;
  avatar_url: string | null;
  blocked: boolean;
  created_at: string;
  last_seen: string | null;
}

interface JobRow {
  id: string;
  work_type: string;
  status: string;
  rating: number | null;
  review: string | null;
  created_at: string;
  updated_at: string;
  customer_id: string;
  worker_id: string;
  customer_name?: string;
  worker_name?: string;
}

interface ReportRow {
  id: string;
  reason: string | null;
  details: string | null;
  created_at: string;
  customer_id: string;
  worker_id: string;
  customer_name?: string;
  worker_name?: string;
}

const DEFAULT_CATEGORIES = DEFAULT_SKILL_CATEGORIES;
const ONLINE_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { logout, user } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState<Stats | null>(null);
  const [users, setUsers] = useState<ProfileRow[]>([]);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);

  const [tab, setTab] = useState("overview");

  // Users
  const [userSearch, setUserSearch] = useState("");
  const [userRole, setUserRole] = useState<"all" | "worker" | "customer" | "admin">("all");
  const [userStatus, setUserStatus] = useState<"all" | "online" | "offline">("all");

  // Jobs
  const [jobSearch, setJobSearch] = useState("");
  const [jobStatus, setJobStatus] = useState<"all" | "completed" | "pending" | "accepted">("completed");
  const [jobFromDate, setJobFromDate] = useState("");
  const [jobToDate, setJobToDate] = useState("");

  // Settings
  const [newPassword, setNewPassword] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const sharedCategories = useSkillCategories();
  const [categories, setCategories] = useState<string[]>(sharedCategories);
  useEffect(() => { setCategories(sharedCategories); }, [sharedCategories]);
  const [newCategory, setNewCategory] = useState("");
  const [notifyOnNewUser, setNotifyOnNewUser] = useState(() => localStorage.getItem("ks.admin.notify.newUser") !== "false");
  const [notifyOnNewJob, setNotifyOnNewJob] = useState(() => localStorage.getItem("ks.admin.notify.newJob") !== "false");

  useEffect(() => {
    let active = true;
    const check = async () => {
      if (!user?.id) {
        if (active) {
          setIsAdmin(false);
          setLoading(false);
        }
        return;
      }
      const allowed = await checkCurrentUserIsAdmin(user.id);
      if (!active) return;
      setIsAdmin(allowed);
      if (allowed) await loadAll();
      if (active) setLoading(false);
    };
    check();
    return () => {
      active = false;
    };
  }, [user?.id]);

  const loadAll = async () => {
    const [statsRes, usersRes, jobsRes, reportsRes] = await Promise.all([
      supabase.rpc("admin_get_stats"),
      supabase.from("profiles").select("user_id, name, email, role, avatar_url, blocked, created_at, last_seen").order("created_at", { ascending: false }),
      supabase.from("job_requests").select("id, work_type, status, rating, review, created_at, updated_at, customer_id, worker_id").order("updated_at", { ascending: false }),
      supabase.from("job_reports").select("*").order("created_at", { ascending: false }),
    ]);

    const profileMap = new Map<string, ProfileRow>();
    for (const p of (usersRes.data || []) as ProfileRow[]) {
      profileMap.set(p.user_id, p);
    }

    // Merge live Firestore users when authenticated via Firebase Admin session
    if (auth.currentUser) {
      try {
        const snap = await getDocs(query(collection(db, "users"), limit(100)));
        await Promise.all(
          snap.docs.map(async (docSnap) => {
            const data = docSnap.data() as Record<string, unknown>;
            const uid = docSnap.id;
            let email = "";
            try {
              const contactSnap = await getDoc(doc(db, "users", uid, "private", "contact"));
              if (contactSnap.exists()) {
                const contactData = contactSnap.data() as Record<string, unknown>;
                if (typeof contactData.email === "string") email = contactData.email;
              }
            } catch {
              // Ignore if contact subdocument is absent
            }
            const createdRaw = data.createdAt as { toDate?: () => Date } | undefined;
            const updatedRaw = data.updatedAt as { toDate?: () => Date } | undefined;
            const createdIso = createdRaw?.toDate ? createdRaw.toDate().toISOString() : new Date().toISOString();
            const updatedIso = updatedRaw?.toDate ? updatedRaw.toDate().toISOString() : createdIso;
            const existing = profileMap.get(uid);
            profileMap.set(uid, {
              user_id: uid,
              name: typeof data.name === "string" && data.name ? data.name : existing?.name || "User",
              email: email || existing?.email || "",
              role: typeof data.role === "string" ? data.role : existing?.role || "customer",
              avatar_url: typeof data.avatarUrl === "string" ? data.avatarUrl : existing?.avatar_url ?? null,
              blocked: existing?.blocked ?? false,
              created_at: existing?.created_at || createdIso,
              last_seen: existing?.last_seen || updatedIso,
            });
          })
        );
      } catch (err) {
        console.warn("Could not load Firestore users for admin view:", err);
      }
    }

    const profiles = Array.from(profileMap.values());
    setUsers(profiles);

    const nameMap = new Map(profiles.map(p => [p.user_id, p.name]));
    const enrichedJobs: JobRow[] = (jobsRes.data || []).map(j => ({
      ...j,
      customer_name: nameMap.get(j.customer_id) || "Unknown",
      worker_name: nameMap.get(j.worker_id) || "Unknown",
    }));
    setJobs(enrichedJobs);

    const rawReports = (reportsRes.data as ReportRow[] | null) || [];
    const enrichedReports: ReportRow[] = rawReports.map(r => ({
      ...r,
      customer_name: nameMap.get(r.customer_id) || "Unknown",
      worker_name: nameMap.get(r.worker_id) || "Unknown",
    }));
    setReports(enrichedReports);

    const rpcStats = statsRes.data as unknown as Stats | null;
    if (rpcStats) {
      setStats({
        ...rpcStats,
        total_users: Math.max(rpcStats.total_users, profiles.length),
        total_workers: Math.max(rpcStats.total_workers, profiles.filter(p => p.role === "worker").length),
        total_customers: Math.max(rpcStats.total_customers, profiles.filter(p => p.role === "customer").length),
      });
    } else {
      setStats({
        total_users: profiles.length,
        active_users: profiles.filter(p => !p.blocked).length,
        total_workers: profiles.filter(p => p.role === "worker").length,
        total_customers: profiles.filter(p => p.role === "customer").length,
        jobs_completed: enrichedJobs.filter(j => j.status === "completed").length,
        jobs_pending: enrichedJobs.filter(j => j.status === "pending").length,
        jobs_active: enrichedJobs.filter(j => j.status === "accepted" || j.status === "in_progress").length,
      });
    }
  };

  const blockUser = async (uid: string, blocked: boolean) => {
    const { error } = await supabase.rpc("admin_block_user", { _user_id: uid, _blocked: !blocked });
    if (error) return toast.error(error.message);
    toast.success(blocked ? "User unblocked" : "User blocked");
    await loadAll();
  };

  const deleteUser = async (uid: string) => {
    const { error } = await supabase.rpc("admin_delete_user", { _user_id: uid });
    if (error) return toast.error(error.message);
    toast.success("User deleted");
    await loadAll();
  };

  const isOnline = (lastSeen: string | null) =>
    !!lastSeen && (Date.now() - new Date(lastSeen).getTime() < ONLINE_THRESHOLD_MS);

  const filteredUsers = useMemo(() => users.filter(u => {
    if (userSearch) {
      const q = userSearch.toLowerCase();
      if (!u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false;
    }
    if (userRole !== "all" && u.role !== userRole) return false;
    if (userStatus === "online" && !isOnline(u.last_seen)) return false;
    if (userStatus === "offline" && isOnline(u.last_seen)) return false;
    return true;
  }), [users, userSearch, userRole, userStatus]);

  const filteredJobs = useMemo(() => jobs.filter(j => {
    if (jobStatus !== "all" && j.status !== jobStatus) return false;
    if (jobSearch) {
      const q = jobSearch.toLowerCase();
      const matches = j.work_type?.toLowerCase().includes(q) ||
        j.customer_name?.toLowerCase().includes(q) ||
        j.worker_name?.toLowerCase().includes(q);
      if (!matches) return false;
    }
    if (jobFromDate && new Date(j.updated_at) < new Date(jobFromDate)) return false;
    if (jobToDate && new Date(j.updated_at) > new Date(jobToDate + "T23:59:59")) return false;
    return true;
  }), [jobs, jobSearch, jobStatus, jobFromDate, jobToDate]);

  const formatLastSeen = (ls: string | null) => {
    if (!ls) return "Never";
    const mins = Math.floor((Date.now() - new Date(ls).getTime()) / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  const persistCategories = (next: string[]) => {
    setCategories(next);
    saveSkillCategories(next);
  };

  const addCategory = () => {
    const v = newCategory.trim();
    if (!v) return;
    if (categories.includes(v)) return toast.error("Category already exists");
    persistCategories([...categories, v]);
    setNewCategory("");
    toast.success("Category added");
  };

  const removeCategory = (c: string) => persistCategories(categories.filter(x => x !== c));

  const changePassword = async () => {
    if (newPassword.length < 6) return toast.error("Password must be at least 6 characters");
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return toast.error(error.message);
    toast.success("Password updated");
    setNewPassword("");
  };

  const addAdmin = async () => {
    const email = newAdminEmail.trim().toLowerCase();
    if (!email) return;
    const target = users.find(u => u.email.toLowerCase() === email);
    if (!target) return toast.error("No user found with that email. They must sign up first.");
    const { error } = await supabase.from("user_roles").insert({ user_id: target.user_id, role: "admin" });
    if (error) return toast.error(error.message);
    toast.success(`${target.name} is now an admin`);
    setNewAdminEmail("");
  };

  const exportJobsCsv = () => {
    const header = ["Job ID", "Work Type", "Customer", "Worker", "Status", "Rating", "Review", "Created", "Completed"];
    const rows = filteredJobs.map(j => [
      j.id, j.work_type, j.customer_name || "", j.worker_name || "",
      j.status, j.rating ?? "", (j.review || "").replace(/[\r\n,]/g, " "),
      j.created_at, j.updated_at,
    ]);
    const csv = [header, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `kaarmiksetu-jobs-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-background"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  }

  if (isAdmin === false) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6">
        <div className="glass-card rounded-2xl p-8 text-center max-w-sm">
          <ShieldAlert className="w-12 h-12 text-destructive mx-auto mb-3" />
          <h2 className="font-heading font-bold text-foreground mb-2">Access Denied</h2>
          <p className="text-sm text-muted-foreground mb-4">You don't have admin privileges.</p>
          <Button onClick={() => navigate("/")} variant="outline" className="w-full">Go Home</Button>
        </div>
      </div>
    );
  }

  const onlineCount = users.filter(u => isOnline(u.last_seen) && !u.blocked).length;

  const statCards = [
    { label: "Total Users", value: stats?.total_users ?? 0, icon: Users, color: "text-primary", onClick: () => { setTab("users"); setUserRole("all"); setUserStatus("all"); } },
    { label: "Active Users", value: onlineCount, icon: UserCheck, color: "text-green-500", onClick: () => { setTab("users"); setUserStatus("online"); setUserRole("all"); } },
    { label: "Workers", value: stats?.total_workers ?? 0, icon: Wrench, color: "text-blue-500", onClick: () => { setTab("users"); setUserRole("worker"); setUserStatus("all"); } },
    { label: "Customers", value: stats?.total_customers ?? 0, icon: ShoppingBag, color: "text-purple-500", onClick: () => { setTab("users"); setUserRole("customer"); setUserStatus("all"); } },
    { label: "Jobs Completed", value: stats?.jobs_completed ?? 0, icon: CheckCircle2, color: "text-green-500", onClick: () => { setTab("jobs"); setJobStatus("completed"); } },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-md border-b border-border px-4 py-3">
        <div className="flex items-center justify-between max-w-5xl mx-auto">
          <h1 className="font-heading font-bold text-foreground">Admin Dashboard</h1>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={toggleTheme} title="Toggle theme" aria-label="Toggle theme">
              {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => logout()} className="gap-2">
              <LogOut className="w-4 h-4" /> Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4">
        <Tabs value={tab} onValueChange={setTab} className="w-full">
          <TabsList className="w-full grid grid-cols-5 mb-4">
            <TabsTrigger value="overview" className="gap-1.5"><LayoutDashboard className="w-4 h-4" /><span className="hidden sm:inline">Overview</span></TabsTrigger>
            <TabsTrigger value="users" className="gap-1.5"><Users className="w-4 h-4" /><span className="hidden sm:inline">Users</span></TabsTrigger>
            <TabsTrigger value="jobs" className="gap-1.5"><Briefcase className="w-4 h-4" /><span className="hidden sm:inline">Jobs</span></TabsTrigger>
            <TabsTrigger value="reports" className="gap-1.5 relative"><Flag className="w-4 h-4" /><span className="hidden sm:inline">Reports</span>{reports.length > 0 && <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-destructive text-destructive-foreground text-[9px] flex items-center justify-center">{reports.length}</span>}</TabsTrigger>
            <TabsTrigger value="settings" className="gap-1.5"><SettingsIcon className="w-4 h-4" /><span className="hidden sm:inline">Settings</span></TabsTrigger>
          </TabsList>

          {/* OVERVIEW */}
          <TabsContent value="overview" className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {statCards.map((s, i) => (
                <motion.button
                  key={s.label}
                  onClick={s.onClick}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.98 }}
                  className="glass-card rounded-2xl p-4 text-center hover:border-primary/30 hover:shadow-lg transition-all"
                >
                  <s.icon className={`w-6 h-6 mx-auto mb-1 ${s.color}`} />
                  <p className="text-2xl font-bold text-foreground">{s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </motion.button>
              ))}
            </div>

            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass-card rounded-2xl p-5">
              <h3 className="font-heading font-bold text-foreground mb-3">Recent Activity</h3>
              <div className="space-y-2">
                {jobs.slice(0, 5).map(j => (
                  <div key={j.id} className="flex items-center justify-between p-3 rounded-xl bg-muted/30">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{j.work_type}</p>
                      <p className="text-xs text-muted-foreground truncate">{j.customer_name} → {j.worker_name}</p>
                    </div>
                    <Badge variant="outline" className="capitalize text-[10px]">{j.status}</Badge>
                  </div>
                ))}
                {jobs.length === 0 && <p className="text-sm text-muted-foreground text-center py-6">No activity yet</p>}
              </div>
            </motion.div>
          </TabsContent>

          {/* USERS */}
          <TabsContent value="users" className="space-y-3">
            <div className="glass-card rounded-2xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
                  <Input value={userSearch} onChange={e => setUserSearch(e.target.value)} placeholder="Search by name or email..." className="pl-9" />
                </div>
                <Select value={userRole} onValueChange={(v) => setUserRole(v as typeof userRole)}>
                  <SelectTrigger className="sm:w-36"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Roles</SelectItem>
                    <SelectItem value="worker">Workers</SelectItem>
                    <SelectItem value="customer">Customers</SelectItem>
                    <SelectItem value="admin">Admins</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={userStatus} onValueChange={(v) => setUserStatus(v as typeof userStatus)}>
                  <SelectTrigger className="sm:w-36"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="online">Online</SelectItem>
                    <SelectItem value="offline">Offline</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <p className="text-xs text-muted-foreground">{filteredUsers.length} of {users.length} users</p>
            </div>

            <div className="space-y-2">
              {filteredUsers.map(u => {
                const online = isOnline(u.last_seen);
                return (
                  <motion.div key={u.user_id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
                    className="glass-card rounded-2xl p-3 flex items-center gap-3">
                    <div className="relative">
                      <Avatar className="w-10 h-10">
                        {u.avatar_url ? <AvatarImage src={u.avatar_url} alt={u.name} /> : null}
                        <AvatarFallback className="bg-primary/10 text-primary text-xs">{u.name?.[0] || "?"}</AvatarFallback>
                      </Avatar>
                      <span className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-card ${online ? "bg-green-500" : "bg-muted-foreground/40"}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium text-foreground truncate">{u.name}</p>
                        <Badge variant="outline" className="text-[10px] capitalize">{u.role}</Badge>
                        {u.blocked && <Badge variant="destructive" className="text-[10px]">Blocked</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                      <p className="text-[11px] text-muted-foreground">{online ? "Online now" : `Last active ${formatLastSeen(u.last_seen)}`}</p>
                    </div>
                    <Button size="icon" variant="ghost" onClick={() => blockUser(u.user_id, u.blocked)} title={u.blocked ? "Unblock" : "Disable user"} aria-label={u.blocked ? `Unblock ${u.name}` : `Disable ${u.name}`}>
                      <Ban className={`w-4 h-4 ${u.blocked ? "text-destructive" : "text-muted-foreground"}`} />
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button size="icon" variant="ghost" aria-label={`Delete ${u.name}`}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete user {u.name}?</AlertDialogTitle>
                          <AlertDialogDescription>This permanently removes their account and all related data.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => deleteUser(u.user_id)} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </motion.div>
                );
              })}
              {filteredUsers.length === 0 && <p className="text-center text-sm text-muted-foreground py-12">No users match these filters</p>}
            </div>
          </TabsContent>

          {/* JOBS */}
          <TabsContent value="jobs" className="space-y-3">
            <div className="glass-card rounded-2xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
                  <Input value={jobSearch} onChange={e => setJobSearch(e.target.value)} placeholder="Search by job, customer or worker..." className="pl-9" />
                </div>
                <Select value={jobStatus} onValueChange={(v) => setJobStatus(v as typeof jobStatus)}>
                  <SelectTrigger className="sm:w-40"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="accepted">Active</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="flex-1">
                  <Label className="text-xs text-muted-foreground">From</Label>
                  <Input type="date" value={jobFromDate} onChange={e => setJobFromDate(e.target.value)} />
                </div>
                <div className="flex-1">
                  <Label className="text-xs text-muted-foreground">To</Label>
                  <Input type="date" value={jobToDate} onChange={e => setJobToDate(e.target.value)} />
                </div>
                <div className="flex items-end">
                  <Button variant="outline" onClick={exportJobsCsv} className="gap-2"><Download className="w-4 h-4" /> Export CSV</Button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">{filteredJobs.length} of {jobs.length} jobs</p>
            </div>

            <div className="space-y-2">
              {filteredJobs.map(j => (
                <motion.div key={j.id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
                  className="glass-card rounded-2xl p-4">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="min-w-0">
                      <p className="font-medium text-foreground text-sm truncate">{j.work_type}</p>
                      <p className="text-xs text-muted-foreground">
                        <span className="text-foreground/80">{j.customer_name}</span>
                        <span className="mx-1">→</span>
                        <span className="text-foreground/80">{j.worker_name}</span>
                      </p>
                    </div>
                    <Badge variant={j.status === "completed" ? "default" : "outline"} className="capitalize text-[10px] flex-shrink-0">{j.status}</Badge>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(j.updated_at).toLocaleDateString()}</span>
                    {j.rating && (
                      <span className="flex items-center gap-1">
                        <Star className="w-3 h-3 fill-warning text-warning" />
                        {j.rating}/5
                      </span>
                    )}
                  </div>
                  {j.review && <p className="mt-2 text-xs text-muted-foreground italic">"{j.review}"</p>}
                </motion.div>
              ))}
              {filteredJobs.length === 0 && <p className="text-center text-sm text-muted-foreground py-12">No jobs match these filters</p>}
            </div>
          </TabsContent>

          {/* REPORTS */}
          <TabsContent value="reports" className="space-y-3">
            <div className="glass-card rounded-2xl p-4">
              <div className="flex items-center gap-2 mb-1">
                <Flag className="w-4 h-4 text-destructive" />
                <h3 className="font-heading font-bold text-foreground">Customer Reports</h3>
              </div>
              <p className="text-xs text-muted-foreground">{reports.length} report{reports.length === 1 ? "" : "s"} submitted</p>
            </div>
            <div className="space-y-2">
              {reports.map(r => {
                const reportedWorker = users.find(u => u.user_id === r.worker_id);
                const isBlocked = !!reportedWorker?.blocked;
                return (
                <motion.div key={r.id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
                  className="glass-card rounded-2xl p-4">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground capitalize">{(r.reason || "").replace(/_/g, " ")}</p>
                      <p className="text-xs text-muted-foreground">
                        <span className="text-foreground/80">{r.customer_name}</span>
                        <span className="mx-1">reported</span>
                        <span className="text-foreground/80">{r.worker_name}</span>
                      </p>
                    </div>
                    <Badge variant={isBlocked ? "outline" : "destructive"} className="text-[10px] flex-shrink-0">{isBlocked ? "Blocked" : "Report"}</Badge>
                  </div>
                  {r.details && <p className="text-xs text-muted-foreground italic mb-2">"{r.details}"</p>}
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] text-muted-foreground flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(r.created_at).toLocaleString()}</p>
                    <div className="flex gap-1">
                      <Button size="sm" variant={isBlocked ? "outline" : "destructive"} className="gap-1.5 h-8"
                        onClick={() => blockUser(r.worker_id, isBlocked)}>
                        <Ban className="w-3.5 h-3.5" />
                        {isBlocked ? "Unblock User" : "Block User"}
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button size="sm" variant="ghost" className="h-8 px-2"><Trash2 className="w-3.5 h-3.5 text-destructive" /></Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete reported user?</AlertDialogTitle>
                            <AlertDialogDescription>This permanently removes {r.worker_name} and all related data.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => deleteUser(r.worker_id)} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </motion.div>
                );
              })}
              {reports.length === 0 && <p className="text-center text-sm text-muted-foreground py-12">No reports yet</p>}
            </div>
          </TabsContent>

          {/* SETTINGS */}
          <TabsContent value="settings" className="space-y-4">
            {/* Change password */}
            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <Lock className="w-4 h-4 text-primary" />
                <h3 className="font-heading font-bold text-foreground">Change Password</h3>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="New password (min 6 chars)" />
                <Button onClick={changePassword} className="gradient-primary text-primary-foreground">Update</Button>
              </div>
            </div>

            {/* Add admin */}
            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <UserPlus className="w-4 h-4 text-primary" />
                <h3 className="font-heading font-bold text-foreground">Add Admin</h3>
              </div>
              <p className="text-xs text-muted-foreground mb-3">Grant admin privileges to an existing user by email.</p>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input value={newAdminEmail} onChange={e => setNewAdminEmail(e.target.value)} placeholder="user@example.com" />
                <Button onClick={addAdmin} className="gradient-primary text-primary-foreground gap-2"><UserPlus className="w-4 h-4" /> Make Admin</Button>
              </div>
            </div>

            {/* Categories */}
            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <Tag className="w-4 h-4 text-primary" />
                <h3 className="font-heading font-bold text-foreground">Manage Categories</h3>
              </div>
              <div className="flex gap-2 mb-3">
                <Input value={newCategory} onChange={e => setNewCategory(e.target.value)} placeholder="e.g. Welder" onKeyDown={e => e.key === "Enter" && addCategory()} />
                <Button onClick={addCategory} className="gap-2"><Plus className="w-4 h-4" /> Add</Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {categories.map(c => (
                  <Badge key={c} variant="secondary" className="gap-1.5 pl-2.5 pr-1.5 py-1">
                    {c}
                    <button onClick={() => removeCategory(c)} className="hover:text-destructive ml-0.5"><X className="w-3 h-3" /></button>
                  </Badge>
                ))}
              </div>
            </div>

            {/* Notifications */}
            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <Bell className="w-4 h-4 text-primary" />
                <h3 className="font-heading font-bold text-foreground">Notifications</h3>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-foreground">New user signups</p>
                    <p className="text-xs text-muted-foreground">Get notified when a new user joins</p>
                  </div>
                  <Switch checked={notifyOnNewUser} onCheckedChange={(v) => { setNotifyOnNewUser(v); localStorage.setItem("ks.admin.notify.newUser", String(v)); }} />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-foreground">New job requests</p>
                    <p className="text-xs text-muted-foreground">Get notified when a customer creates a request</p>
                  </div>
                  <Switch checked={notifyOnNewJob} onCheckedChange={(v) => { setNotifyOnNewJob(v); localStorage.setItem("ks.admin.notify.newJob", String(v)); }} />
                </div>
              </div>
            </div>

            {/* Theme */}
            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-3">
                {theme === "light" ? <Sun className="w-4 h-4 text-primary" /> : <Moon className="w-4 h-4 text-primary" />}
                <h3 className="font-heading font-bold text-foreground">App Theme</h3>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-foreground">Dark mode</p>
                  <p className="text-xs text-muted-foreground">Toggle between light and dark themes</p>
                </div>
                <Switch checked={theme === "dark"} onCheckedChange={toggleTheme} />
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
