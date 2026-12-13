import { isDesignatedAdminEmail } from "@/lib/adminAuth";

type Row = Record<string, unknown>;

interface MockAuthUser {
  id: string;
  email: string;
  password: string;
  user_metadata: Record<string, unknown>;
}

interface MockSession {
  access_token: string;
  user: {
    id: string;
    email: string;
    user_metadata: Record<string, unknown>;
  };
}

interface MockDbState {
  users: MockAuthUser[];
  profiles: Row[];
  worker_profiles: Row[];
  job_requests: Row[];
  chat_messages: Row[];
  worker_gallery: Row[];
  worker_stories: Row[];
  saved_workers: Row[];
  job_reports: Row[];
  user_roles: Row[];
  storage: Record<string, string>;
}

const DB_KEY = "kaarmiksetu_mock_db_v1";
const SESSION_KEY = "kaarmiksetu_mock_session_v1";

function nowIso(): string {
  return new Date().toISOString();
}

function genId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function ensureDesignatedAdminRole(db: MockDbState, userId: string, email: string): void {
  if (!isDesignatedAdminEmail(email)) return;
  const alreadyAdmin = db.user_roles.some((r) => r.user_id === userId && r.role === "admin");
  if (!alreadyAdmin) {
    db.user_roles.push({
      id: genId(),
      user_id: userId,
      role: "admin",
      created_at: nowIso(),
    });
  }
}

function isMockAdmin(db: MockDbState, userId: string | undefined): boolean {
  if (!userId) return false;
  return db.user_roles.some((r) => r.user_id === userId && r.role === "admin");
}

function createSeedState(): MockDbState {
  const ts = nowIso();
  const w1 = "11111111-1111-4111-8111-111111111101";
  const w2 = "11111111-1111-4111-8111-111111111102";
  const w3 = "11111111-1111-4111-8111-111111111103";
  const w4 = "11111111-1111-4111-8111-111111111104";

  return {
    users: [
      { id: w1, email: "rajesh@kaarmiksetu.demo", password: "password123", user_metadata: { name: "Rajesh Kumar", role: "worker", phone: "9876543210" } },
      { id: w2, email: "suresh@kaarmiksetu.demo", password: "password123", user_metadata: { name: "Suresh Yadav", role: "worker", phone: "9876543211" } },
      { id: w3, email: "ramesh@kaarmiksetu.demo", password: "password123", user_metadata: { name: "Ramesh Verma", role: "worker", phone: "9876543212" } },
      { id: w4, email: "anita@kaarmiksetu.demo", password: "password123", user_metadata: { name: "Anita Devi", role: "worker", phone: "9876543213" } },
    ],
    profiles: [
      { id: genId(), user_id: w1, name: "Rajesh Kumar", email: "rajesh@kaarmiksetu.demo", role: "worker", phone: "9876543210", avatar_url: null, blocked: false, language: "en", last_seen: ts, created_at: ts, updated_at: ts },
      { id: genId(), user_id: w2, name: "Suresh Yadav", email: "suresh@kaarmiksetu.demo", role: "worker", phone: "9876543211", avatar_url: null, blocked: false, language: "en", last_seen: ts, created_at: ts, updated_at: ts },
      { id: genId(), user_id: w3, name: "Ramesh Verma", email: "ramesh@kaarmiksetu.demo", role: "worker", phone: "9876543212", avatar_url: null, blocked: false, language: "en", last_seen: ts, created_at: ts, updated_at: ts },
      { id: genId(), user_id: w4, name: "Anita Devi", email: "anita@kaarmiksetu.demo", role: "worker", phone: "9876543213", avatar_url: null, blocked: false, language: "en", last_seen: ts, created_at: ts, updated_at: ts },
    ],
    worker_profiles: [
      { id: genId(), user_id: w1, skill: "Plumber", location: "Mumbai", experience: 8, description: "Experienced residential and commercial plumber for pipe repairs, bathroom fittings, and leak fixes.", status: "available", profile_completed: true, completed_jobs: 24, profile_views: 42, created_at: ts, updated_at: ts },
      { id: genId(), user_id: w2, skill: "Electrician, AC Repair", location: "Delhi", experience: 6, description: "Certified electrician handling wiring, inverter setup, fan/light installation, and AC servicing.", status: "available", profile_completed: true, completed_jobs: 18, profile_views: 31, created_at: ts, updated_at: ts },
      { id: genId(), user_id: w3, skill: "Carpenter, Painter", location: "Bengaluru", experience: 10, description: "Custom furniture repair, door/window fitting, and interior wall painting.", status: "available", profile_completed: true, completed_jobs: 35, profile_views: 56, created_at: ts, updated_at: ts },
      { id: genId(), user_id: w4, skill: "Cleaner", location: "Pune", experience: 5, description: "Deep home cleaning, kitchen & bathroom sanitization.", status: "busy", profile_completed: true, completed_jobs: 15, profile_views: 19, created_at: ts, updated_at: ts },
    ],
    job_requests: [],
    chat_messages: [],
    worker_gallery: [],
    worker_stories: [],
    saved_workers: [],
    job_reports: [],
    user_roles: [],
    storage: {},
  };
}

let memoryDb: MockDbState | null = null;
let memorySession: MockSession | null = null;
let storageWriteFailed = false;

function normalizeDbState(parsed: Partial<MockDbState>): MockDbState {
  const seed = createSeedState();
  return {
    users: Array.isArray(parsed.users) ? parsed.users : seed.users,
    profiles: Array.isArray(parsed.profiles) ? parsed.profiles : seed.profiles,
    worker_profiles: Array.isArray(parsed.worker_profiles) ? parsed.worker_profiles : seed.worker_profiles,
    job_requests: Array.isArray(parsed.job_requests) ? parsed.job_requests : [],
    chat_messages: Array.isArray(parsed.chat_messages) ? parsed.chat_messages : [],
    worker_gallery: Array.isArray(parsed.worker_gallery) ? parsed.worker_gallery : [],
    worker_stories: Array.isArray(parsed.worker_stories) ? parsed.worker_stories : [],
    saved_workers: Array.isArray(parsed.saved_workers) ? parsed.saved_workers : [],
    job_reports: Array.isArray(parsed.job_reports) ? parsed.job_reports : [],
    user_roles: Array.isArray(parsed.user_roles) ? parsed.user_roles : [],
    storage: parsed.storage && typeof parsed.storage === "object" ? parsed.storage : {},
  };
}

function readDb(): MockDbState {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (storageWriteFailed && memoryDb && raw !== null) {
      return memoryDb;
    }
    if (raw) {
      const normalized = normalizeDbState(JSON.parse(raw) as Partial<MockDbState>);
      memoryDb = normalized;
      storageWriteFailed = false;
      return normalized;
    }
    const seeded = createSeedState();
    memoryDb = seeded;
    storageWriteFailed = false;
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(seeded));
    } catch {
      storageWriteFailed = true;
    }
    return seeded;
  } catch {
    if (!memoryDb) memoryDb = createSeedState();
    return memoryDb;
  }
}

function writeDb(db: MockDbState): void {
  memoryDb = db;
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
    storageWriteFailed = false;
  } catch {
    storageWriteFailed = true;
  }
}

function readSession(): MockSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as MockSession) : null;
  } catch {
    return memorySession;
  }
}

function writeSession(session: MockSession | null): void {
  memorySession = session;
  try {
    if (session) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore
  }
}

export interface LocalGoogleAccountSummary {
  name: string;
  email: string;
  role: string;
  provider?: string;
}

export function listLocalGoogleAccounts(): LocalGoogleAccountSummary[] {
  const db = readDb();
  return db.profiles
    .map((p) => {
      const authUser = db.users.find((u) => u.id === p.user_id);
      return {
        name: String(p.name || "User"),
        email: String(p.email || ""),
        role: String(p.role || "customer"),
        provider: typeof authUser?.user_metadata?.provider === "string" ? authUser.user_metadata.provider : undefined,
      };
    })
    .filter((a) => Boolean(a.email));
}

export function syncFirebaseUserToMockDb(params: {
  uid: string;
  name: string;
  email: string;
  role: "worker" | "customer";
  avatar?: string | null;
  phone?: string | null;
  skill?: string | null;
  location?: string | null;
  experience?: number | null;
  description?: string | null;
  status?: string | null;
  profileCompleted?: boolean;
}): void {
  const db = readDb();
  const ts = nowIso();
  const cleanEmail = params.email.trim().toLowerCase();

  let existingUser = db.users.find((u) => u.id === params.uid);
  const userId = params.uid;
  const meta: Record<string, unknown> = {
    name: params.name,
    full_name: params.name,
    role: params.role,
    provider: "google",
    avatar_url: params.avatar ?? null,
    phone: params.phone ?? null,
  };

  if (!existingUser) {
    existingUser = {
      id: userId,
      email: cleanEmail || `${userId}@firebase.local`,
      password: "",
      user_metadata: meta,
    };
    db.users.push(existingUser);
  } else {
    existingUser.user_metadata = { ...existingUser.user_metadata, ...meta };
  }

  let prof = db.profiles.find((p) => p.user_id === userId);
  if (!prof) {
    prof = {
      id: genId(),
      user_id: userId,
      name: params.name,
      email: cleanEmail || existingUser.email,
      role: params.role,
      phone: params.phone ?? null,
      avatar_url: params.avatar ?? null,
      blocked: false,
      language: "en",
      last_seen: ts,
      created_at: ts,
      updated_at: ts,
    };
    db.profiles.push(prof);
  } else {
    if (params.name) prof.name = params.name;
    if (params.avatar) prof.avatar_url = params.avatar;
    if (params.phone !== undefined && params.phone !== null) prof.phone = params.phone;
    prof.updated_at = ts;
  }

  if ((prof.role || params.role) === "worker") {
    let wp = db.worker_profiles.find((w) => w.user_id === userId);
    if (!wp) {
      wp = {
        id: genId(),
        user_id: userId,
        skill: params.skill ?? null,
        location: params.location ?? null,
        experience: params.experience ?? null,
        description: params.description ?? null,
        status: params.status || "available",
        profile_completed: Boolean(params.profileCompleted),
        completed_jobs: 0,
        profile_views: 0,
        created_at: ts,
        updated_at: ts,
      };
      db.worker_profiles.push(wp);
    } else {
      if (params.skill !== undefined) wp.skill = params.skill;
      if (params.location !== undefined) wp.location = params.location;
      if (params.experience !== undefined) wp.experience = params.experience;
      if (params.description !== undefined) wp.description = params.description;
      if (params.status) wp.status = params.status;
      if (params.profileCompleted !== undefined) wp.profile_completed = params.profileCompleted;
      wp.updated_at = ts;
    }
  }

  ensureDesignatedAdminRole(db, userId, cleanEmail || existingUser.email);
  writeDb(db);
  writeSession({
    access_token: `firebase-bridge-${userId}`,
    user: { id: userId, email: existingUser.email, user_metadata: existingUser.user_metadata },
  });
}

function getTableRows(db: MockDbState, table: string): Row[] {
  if (table === "profiles_public") {
    return db.profiles.map((p) => ({
      user_id: p.user_id,
      name: p.name,
      avatar_url: p.avatar_url,
      role: p.role,
    }));
  }
  if (table === "worker_profiles_public") {
    return db.worker_profiles.map((wp) => {
      const prof = db.profiles.find((p) => p.user_id === wp.user_id);
      return {
        user_id: wp.user_id,
        name: prof?.name ?? "Worker",
        avatar_url: prof?.avatar_url ?? null,
        phone: prof?.phone ?? null,
        skill: wp.skill,
        location: wp.location,
        experience: wp.experience,
        description: wp.description,
        status: wp.status,
        profile_completed: wp.profile_completed,
        completed_jobs: wp.completed_jobs ?? 0,
      };
    });
  }
  if (table === "connected_customer_profiles") {
    return db.profiles.map((p) => {
      const authUser = db.users.find((u) => u.id === p.user_id);
      const fallbackPhone =
        typeof authUser?.user_metadata?.phone === "string" ? authUser.user_metadata.phone : null;
      return {
        user_id: p.user_id,
        phone: p.phone || fallbackPhone,
        name: p.name,
        avatar_url: p.avatar_url,
      };
    });
  }
  const tableData = db[table as keyof MockDbState];
  return Array.isArray(tableData) ? [...(tableData as Row[])] : [];
}

type Predicate = (row: Row) => boolean;

function splitTopLevelCommas(expr: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of expr) {
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function evalOrExpr(expr: string, row: Row): boolean {
  const branches = splitTopLevelCommas(expr);
  return branches.some((branch) => {
    if (branch.startsWith("and(") && branch.endsWith(")")) {
      const inner = branch.slice(4, -1);
      return splitTopLevelCommas(inner).every((sub) => evalOrExpr(sub, row));
    }
    const parts = branch.split(".");
    if (parts.length >= 3) {
      const col = parts[0];
      const op = parts[1];
      const val = parts.slice(2).join(".");
      const rowVal = row[col];
      if (op === "eq") return String(rowVal) === val;
      if (op === "neq") return String(rowVal) !== val;
    }
    return false;
  });
}

function createQueryBuilder(table: string) {
  let operation: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  let payload: Row | Row[] | null = null;
  const predicates: Predicate[] = [];
  let orderCol: string | null = null;
  let orderAsc = true;
  let limitCount: number | null = null;
  let singleMode: "none" | "single" | "maybeSingle" = "none";

  const execute = async (): Promise<{ data: unknown; error: { message: string } | null }> => {
    const db = readDb();

    if (operation === "select") {
      let rows = getTableRows(db, table).filter((r) => predicates.every((p) => p(r)));
      if (orderCol) {
        const col = orderCol;
        rows.sort((a, b) => {
          const av = String(a[col] ?? "");
          const bv = String(b[col] ?? "");
          return orderAsc ? av.localeCompare(bv) : bv.localeCompare(av);
        });
      }
      if (limitCount !== null) {
        rows = rows.slice(0, limitCount);
      }
      if (singleMode === "single") {
        if (rows.length === 0) return { data: null, error: { message: "Row not found" } };
        return { data: rows[0], error: null };
      }
      if (singleMode === "maybeSingle") {
        return { data: rows[0] ?? null, error: null };
      }
      return { data: rows, error: null };
    }

    const writableTables = new Set([
      "profiles",
      "worker_profiles",
      "job_requests",
      "chat_messages",
      "worker_gallery",
      "worker_stories",
      "saved_workers",
      "job_reports",
      "user_roles",
    ]);

    if (!writableTables.has(table)) {
      return { data: null, error: null };
    }

    const list = db[table as keyof MockDbState] as Row[];
    const ts = nowIso();

    if (operation === "insert" || operation === "upsert") {
      const items = Array.isArray(payload) ? payload : payload ? [payload] : [];
      const inserted = items.map((item) => {
        const row: Row = {
          id: item.id ?? genId(),
          created_at: item.created_at ?? ts,
          updated_at: item.updated_at ?? ts,
          ...item,
        };
        if (table === "worker_stories" && !row.expires_at) {
          row.expires_at = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        }
        list.push(row);
        return row;
      });
      writeDb(db);
      if (singleMode === "single" || singleMode === "maybeSingle") {
        return { data: inserted[0] ?? null, error: null };
      }
      return { data: inserted, error: null };
    }

    if (operation === "update") {
      const updates = (payload as Row) || {};
      const updatedRows: Row[] = [];
      for (let i = 0; i < list.length; i++) {
        if (predicates.every((p) => p(list[i]))) {
          list[i] = { ...list[i], ...updates, updated_at: ts };
          updatedRows.push(list[i]);
        }
      }
      writeDb(db);
      if (singleMode === "single" || singleMode === "maybeSingle") {
        return { data: updatedRows[0] ?? null, error: null };
      }
      return { data: updatedRows, error: null };
    }

    if (operation === "delete") {
      const remaining: Row[] = [];
      const deleted: Row[] = [];
      for (const row of list) {
        if (predicates.every((p) => p(row))) {
          deleted.push(row);
        } else {
          remaining.push(row);
        }
      }
      (db as unknown as Record<string, unknown>)[table] = remaining;
      writeDb(db);
      return { data: deleted, error: null };
    }

    return { data: null, error: null };
  };

  const builder = {
    select: (_columns?: string) => {
      if (operation !== "insert" && operation !== "update" && operation !== "upsert" && operation !== "delete") {
        operation = "select";
      }
      return builder;
    },
    insert: (values: Row | Row[]) => {
      operation = "insert";
      payload = values;
      return builder;
    },
    update: (values: Row) => {
      operation = "update";
      payload = values;
      return builder;
    },
    upsert: (values: Row | Row[]) => {
      operation = "upsert";
      payload = values;
      return builder;
    },
    delete: () => {
      operation = "delete";
      return builder;
    },
    eq: (col: string, val: unknown) => {
      predicates.push((r) => r[col] === val);
      return builder;
    },
    neq: (col: string, val: unknown) => {
      predicates.push((r) => r[col] !== val);
      return builder;
    },
    in: (col: string, vals: unknown[]) => {
      predicates.push((r) => vals.includes(r[col]));
      return builder;
    },
    gte: (col: string, val: unknown) => {
      predicates.push((r) => String(r[col] ?? "") >= String(val ?? ""));
      return builder;
    },
    lte: (col: string, val: unknown) => {
      predicates.push((r) => String(r[col] ?? "") <= String(val ?? ""));
      return builder;
    },
    gt: (col: string, val: unknown) => {
      predicates.push((r) => String(r[col] ?? "") > String(val ?? ""));
      return builder;
    },
    lt: (col: string, val: unknown) => {
      predicates.push((r) => String(r[col] ?? "") < String(val ?? ""));
      return builder;
    },
    not: (col: string, op: string, val: unknown) => {
      predicates.push((r) => {
        if (op === "is" && val === null) return r[col] !== null && r[col] !== undefined;
        return r[col] !== val;
      });
      return builder;
    },
    or: (expr: string) => {
      predicates.push((r) => evalOrExpr(expr, r));
      return builder;
    },
    order: (col: string, opts?: { ascending?: boolean }) => {
      orderCol = col;
      orderAsc = opts?.ascending !== false;
      return builder;
    },
    limit: (n: number) => {
      limitCount = n;
      return builder;
    },
    single: () => {
      singleMode = "single";
      return execute();
    },
    maybeSingle: () => {
      singleMode = "maybeSingle";
      return execute();
    },
    then: <TResult1 = { data: unknown; error: { message: string } | null }, TResult2 = never>(
      onfulfilled?: ((value: { data: unknown; error: { message: string } | null }) => TResult1 | PromiseLike<TResult1>) | null,
      onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
    ) => execute().then(onfulfilled, onrejected),
  };

  return builder;
}

type AuthCallback = (event: string, session: MockSession | null) => void;
const authListeners = new Set<AuthCallback>();

function notifyAuth(event: string, session: MockSession | null): void {
  authListeners.forEach((cb) => {
    try {
      cb(event, session);
    } catch {
      // ignore listener errors
    }
  });
}

export function createMockSupabaseClient() {
  console.warn("[AI Studio] Supabase env vars not configured — running with local in-browser fallback storage.");

  return {
    auth: {
      onAuthStateChange: (callback: AuthCallback) => {
        authListeners.add(callback);
        return {
          data: {
            subscription: {
              unsubscribe: () => {
                authListeners.delete(callback);
              },
            },
          },
        };
      },
      getSession: async () => ({
        data: { session: readSession() },
        error: null,
      }),
      signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
        const db = readDb();
        const found = db.users.find(
          (u) => u.email.toLowerCase() === email.toLowerCase() && u.password === password
        );
        if (!found) {
          return { data: { user: null, session: null }, error: { message: "Invalid email or password" } };
        }
        const prof = db.profiles.find((p) => p.user_id === found.id);
        if (prof?.blocked) {
          return { data: { user: null, session: null }, error: { message: "This account has been blocked" } };
        }
        ensureDesignatedAdminRole(db, found.id, found.email);
        writeDb(db);
        const session: MockSession = {
          access_token: `mock-token-${found.id}`,
          user: { id: found.id, email: found.email, user_metadata: found.user_metadata },
        };
        writeSession(session);
        notifyAuth("SIGNED_IN", session);
        return { data: { user: session.user, session }, error: null };
      },
      signUp: async ({
        email,
        password,
        options,
      }: {
        email: string;
        password: string;
        options?: { data?: Record<string, unknown> };
      }) => {
        const db = readDb();
        if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
          return { data: { user: null, session: null }, error: { message: "An account with this email already exists" } };
        }
        const meta = options?.data || {};
        const role = String(meta.role || "customer");
        const name = String(meta.name || email.split("@")[0]);
        const phone = (meta.phone as string | null) ?? null;
        const userId = genId();
        const ts = nowIso();

        const newUser: MockAuthUser = { id: userId, email, password, user_metadata: meta };
        db.users.push(newUser);
        db.profiles.push({
          id: genId(),
          user_id: userId,
          name,
          email,
          role,
          phone,
          avatar_url: null,
          blocked: false,
          language: "en",
          last_seen: ts,
          created_at: ts,
          updated_at: ts,
        });
        if (role === "worker") {
          db.worker_profiles.push({
            id: genId(),
            user_id: userId,
            skill: null,
            location: null,
            experience: null,
            description: null,
            status: "available",
            profile_completed: false,
            completed_jobs: 0,
            profile_views: 0,
            created_at: ts,
            updated_at: ts,
          });
        }
        ensureDesignatedAdminRole(db, userId, email);
        writeDb(db);

        const session: MockSession = {
          access_token: `mock-token-${userId}`,
          user: { id: userId, email, user_metadata: meta },
        };
        writeSession(session);
        notifyAuth("SIGNED_IN", session);
        return { data: { user: session.user, session }, error: null };
      },
      signOut: async () => {
        writeSession(null);
        notifyAuth("SIGNED_OUT", null);
        return { error: null };
      },
      updateUser: async ({ password }: { password?: string }) => {
        const session = readSession();
        if (!session) return { data: { user: null }, error: { message: "Not authenticated" } };
        if (password) {
          const db = readDb();
          const u = db.users.find((x) => x.id === session.user.id);
          if (u) {
            u.password = password;
            writeDb(db);
          }
        }
        return { data: { user: session.user }, error: null };
      },
      resetPasswordForEmail: async () => ({ data: {}, error: null }),
      setSession: async () => ({ data: { session: readSession(), user: readSession()?.user ?? null }, error: null }),
      signInWithOAuth: async ({
        provider,
        options,
      }: {
        provider: string;
        options?: {
          redirectTo?: string;
          queryParams?: Record<string, string>;
          data?: {
            email?: string;
            name?: string;
            role?: string;
            avatar_url?: string | null;
          };
        };
      }) => {
        if (provider !== "google") {
          return { data: { provider, url: null }, error: { message: `Unsupported OAuth provider: ${provider}` } };
        }

        const db = readDb();
        const inputData = options?.data || {};
        const rawEmail = (inputData.email || "google.user@kaarmiksetu.demo").trim().toLowerCase();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(rawEmail)) {
          return { data: { provider, url: null }, error: { message: "Please enter a valid Google email address" } };
        }

        const existing = db.users.find((u) => u.email.toLowerCase() === rawEmail);
        if (existing) {
          const prof = db.profiles.find((p) => p.user_id === existing.id);
          if (prof?.blocked) {
            return { data: { provider, url: null }, error: { message: "This account has been blocked" } };
          }
          ensureDesignatedAdminRole(db, existing.id, existing.email);
          writeDb(db);
          const session: MockSession = {
            access_token: `mock-google-token-${existing.id}`,
            user: { id: existing.id, email: existing.email, user_metadata: existing.user_metadata },
          };
          writeSession(session);
          notifyAuth("SIGNED_IN", session);
          return { data: { provider, url: null }, error: null };
        }

        const role = String(inputData.role || "customer");
        const fallbackName = rawEmail.split("@")[0];
        const name = (inputData.name || fallbackName).trim() || fallbackName;
        const avatarUrl = inputData.avatar_url ?? null;
        const userId = genId();
        const ts = nowIso();
        const meta: Record<string, unknown> = {
          name,
          full_name: name,
          role,
          provider: "google",
          avatar_url: avatarUrl,
          phone: null,
        };

        const newUser: MockAuthUser = { id: userId, email: rawEmail, password: "", user_metadata: meta };
        db.users.push(newUser);
        db.profiles.push({
          id: genId(),
          user_id: userId,
          name,
          email: rawEmail,
          role,
          phone: null,
          avatar_url: avatarUrl,
          blocked: false,
          language: "en",
          last_seen: ts,
          created_at: ts,
          updated_at: ts,
        });
        if (role === "worker") {
          db.worker_profiles.push({
            id: genId(),
            user_id: userId,
            skill: null,
            location: null,
            experience: null,
            description: null,
            status: "available",
            profile_completed: false,
            completed_jobs: 0,
            profile_views: 0,
            created_at: ts,
            updated_at: ts,
          });
        }
        ensureDesignatedAdminRole(db, userId, rawEmail);
        writeDb(db);

        const session: MockSession = {
          access_token: `mock-google-token-${userId}`,
          user: { id: userId, email: rawEmail, user_metadata: meta },
        };
        writeSession(session);
        notifyAuth("SIGNED_IN", session);
        return { data: { provider, url: null }, error: null };
      },
    },

    from: (table: string) => createQueryBuilder(table),

    rpc: async (fn: string, args: Record<string, unknown> = {}) => {
      const db = readDb();
      const session = readSession();
      const currentUserId = session?.user?.id;
      const ts = nowIso();

      switch (fn) {
        case "has_role": {
          const uid = String(args._user_id || "");
          const role = String(args._role || "");
          const has = db.user_roles.some((r) => r.user_id === uid && r.role === role);
          return { data: has, error: null };
        }
        case "is_admin": {
          const has = !!currentUserId && db.user_roles.some((r) => r.user_id === currentUserId && r.role === "admin");
          return { data: has, error: null };
        }
        case "worker_accept_request": {
          const req = db.job_requests.find((r) => r.id === args._request_id);
          if (req) {
            req.status = "accepted";
            req.updated_at = ts;
            writeDb(db);
          }
          return { data: null, error: null };
        }
        case "worker_reject_request": {
          const req = db.job_requests.find((r) => r.id === args._request_id);
          if (req) {
            req.status = "rejected";
            req.updated_at = ts;
            writeDb(db);
          }
          return { data: null, error: null };
        }
        case "worker_start_request": {
          const req = db.job_requests.find((r) => r.id === args._request_id);
          if (req) {
            req.status = "in_progress";
            req.updated_at = ts;
            writeDb(db);
          }
          return { data: null, error: null };
        }
        case "customer_complete_request": {
          const req = db.job_requests.find((r) => r.id === args._request_id);
          if (req) {
            req.status = "completed";
            req.updated_at = ts;
            const wp = db.worker_profiles.find((w) => w.user_id === req.worker_id);
            if (wp) wp.completed_jobs = Number(wp.completed_jobs || 0) + 1;
            writeDb(db);
          }
          return { data: null, error: null };
        }
        case "customer_rate_request": {
          const req = db.job_requests.find((r) => r.id === args._request_id);
          if (req) {
            req.rating = args._rating;
            req.review = args._review ?? null;
            req.updated_at = ts;
            writeDb(db);
          }
          return { data: null, error: null };
        }
        case "record_profile_view": {
          const wp = db.worker_profiles.find((w) => w.user_id === args._worker_id);
          if (wp) {
            wp.profile_views = Number(wp.profile_views || 0) + 1;
            writeDb(db);
          }
          return { data: null, error: null };
        }
        case "toggle_saved_worker": {
          const customerId = currentUserId || (typeof args._customer_id === "string" ? args._customer_id : "");
          if (!customerId) return { data: false, error: null };
          const wid = String(args._worker_id || "");
          const idx = db.saved_workers.findIndex(
            (s) => s.customer_id === customerId && s.worker_id === wid
          );
          if (idx >= 0) {
            db.saved_workers.splice(idx, 1);
            writeDb(db);
            return { data: false, error: null };
          }
          db.saved_workers.push({
            id: genId(),
            customer_id: customerId,
            worker_id: wid,
            created_at: ts,
          });
          writeDb(db);
          return { data: true, error: null };
        }
        case "get_connected_customer_phone": {
          const cid = String(args._customer_id || "");
          const connected = db.job_requests.some(
            (r) =>
              r.worker_id === currentUserId &&
              r.customer_id === cid &&
              (r.status === "accepted" || r.status === "in_progress")
          );
          if (!connected) return { data: null, error: null };
          const prof = db.profiles.find((p) => p.user_id === cid);
          const authUser = db.users.find((u) => u.id === cid);
          const fallbackPhone =
            typeof authUser?.user_metadata?.phone === "string" ? authUser.user_metadata.phone : null;
          return { data: prof?.phone || fallbackPhone || null, error: null };
        }
        case "get_customer_phone_for_request": {
          const req = db.job_requests.find((r) => r.id === args._request_id);
          if (!req || (req.status !== "accepted" && req.status !== "in_progress")) {
            return { data: null, error: null };
          }
          const prof = db.profiles.find((p) => p.user_id === req.customer_id);
          const authUser = db.users.find((u) => u.id === req.customer_id);
          const fallbackPhone =
            typeof authUser?.user_metadata?.phone === "string" ? authUser.user_metadata.phone : null;
          return { data: prof?.phone || fallbackPhone || null, error: null };
        }
        case "admin_get_stats": {
          if (!isMockAdmin(db, currentUserId)) {
            return { data: null, error: { message: "Only admins can view stats" } };
          }
          const workers = db.profiles.filter((p) => p.role === "worker").length;
          const customers = db.profiles.filter((p) => p.role === "customer").length;
          return {
            data: {
              total_users: db.profiles.length,
              active_users: db.profiles.filter((p) => !p.blocked).length,
              total_workers: workers,
              total_customers: customers,
              jobs_completed: db.job_requests.filter((j) => j.status === "completed").length,
              jobs_pending: db.job_requests.filter((j) => j.status === "pending").length,
              jobs_active: db.job_requests.filter((j) => j.status === "accepted" || j.status === "in_progress").length,
            },
            error: null,
          };
        }
        case "admin_block_user": {
          if (!isMockAdmin(db, currentUserId)) {
            return { data: null, error: { message: "Only admins can block users" } };
          }
          const prof = db.profiles.find((p) => p.user_id === args._user_id);
          if (prof) {
            prof.blocked = !!args._blocked;
            writeDb(db);
          }
          return { data: null, error: null };
        }
        case "admin_delete_user": {
          if (!isMockAdmin(db, currentUserId)) {
            return { data: null, error: { message: "Only admins can delete users" } };
          }
          const uid = String(args._user_id || "");
          db.users = db.users.filter((u) => u.id !== uid);
          db.profiles = db.profiles.filter((p) => p.user_id !== uid);
          db.worker_profiles = db.worker_profiles.filter((w) => w.user_id !== uid);
          writeDb(db);
          return { data: null, error: null };
        }
        default:
          return { data: null, error: null };
      }
    },

    storage: {
      from: (bucket: string) => ({
        upload: async (path: string, file: File) => {
          const dataUrl = await new Promise<string>((resolve) => {
            if (typeof FileReader === "undefined") {
              resolve(`/placeholder.svg`);
              return;
            }
            const reader = new FileReader();
            reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : "/placeholder.svg");
            reader.onerror = () => resolve("/placeholder.svg");
            reader.readAsDataURL(file);
          });
          const db = readDb();
          db.storage[`${bucket}/${path}`] = dataUrl;
          writeDb(db);
          return { data: { path }, error: null };
        },
        getPublicUrl: (path: string) => {
          const db = readDb();
          const url = db.storage[`${bucket}/${path}`] || "/placeholder.svg";
          return { data: { publicUrl: url } };
        },
      }),
    },

    functions: {
      invoke: async (name: string) => {
        if (name === "delete-account") {
          const session = readSession();
          if (session?.user?.id) {
            const db = readDb();
            const uid = session.user.id;
            db.users = db.users.filter((u) => u.id !== uid);
            db.profiles = db.profiles.filter((p) => p.user_id !== uid);
            db.worker_profiles = db.worker_profiles.filter((w) => w.user_id !== uid);
            writeDb(db);
            writeSession(null);
            notifyAuth("SIGNED_OUT", null);
          }
          return { data: { success: true }, error: null };
        }
        return { data: null, error: { message: "Backend function is not configured in local mode." } };
      },
    },
  };
}
