import { supabase } from "@/integrations/supabase/client";
import type { User as AppUser } from "@/contexts/AuthContext";
import { formatMessagePreview } from "@/lib/workStatusEvents";

const CALL_HISTORY_PREFIX = "ks.call_history.";
const MSG_HISTORY_PREFIX = "ks.msg_history.";

export interface CallLogEntry {
  id: string;
  userId: string;
  partnerId: string;
  partnerName?: string;
  partnerPhone?: string;
  timestamp: number;
}

export interface LocalMessageLogEntry {
  id: string;
  userId: string;
  partnerId: string;
  text: string;
  timestamp: number;
}

export interface RecentContact {
  id: string;
  name: string;
  avatar?: string;
  skill?: string;
  phone?: string;
  location?: string;
  status?: AppUser["status"];
  hasCall: boolean;
  hasMessage: boolean;
  lastCallAt?: number;
  lastMessageAt?: number;
  lastMessageText?: string;
  lastActivityAt: number;
  lastActivityType: "call" | "message";
}

function readJsonArray<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeJsonArray<T>(key: string, items: T[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export function getCallHistory(userId: string): CallLogEntry[] {
  if (!userId) return [];
  const entries = readJsonArray<CallLogEntry>(`${CALL_HISTORY_PREFIX}${userId}`);
  return entries.filter(
    (e) =>
      e &&
      typeof e.partnerId === "string" &&
      e.partnerId.length > 0 &&
      typeof e.timestamp === "number"
  );
}

export function recordCallHistory(
  userId: string,
  partner: { id: string; name?: string; phone?: string }
): void {
  if (!userId || !partner?.id || partner.id === userId) return;
  const key = `${CALL_HISTORY_PREFIX}${userId}`;
  const existing = getCallHistory(userId);
  const entry: CallLogEntry = {
    id: `call-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    userId,
    partnerId: partner.id,
    partnerName: partner.name,
    partnerPhone: partner.phone,
    timestamp: Date.now(),
  };
  writeJsonArray(key, [entry, ...existing].slice(0, 100));
}

export function getLocalMessageHistory(userId: string): LocalMessageLogEntry[] {
  if (!userId) return [];
  const entries = readJsonArray<LocalMessageLogEntry>(`${MSG_HISTORY_PREFIX}${userId}`);
  return entries.filter(
    (e) =>
      e &&
      typeof e.partnerId === "string" &&
      e.partnerId.length > 0 &&
      typeof e.timestamp === "number"
  );
}

export function recordMessageHistory(
  userId: string,
  partnerId: string,
  text: string
): void {
  if (!userId || !partnerId || partnerId === userId) return;
  const key = `${MSG_HISTORY_PREFIX}${userId}`;
  const existing = getLocalMessageHistory(userId);
  const entry: LocalMessageLogEntry = {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    userId,
    partnerId,
    text,
    timestamp: Date.now(),
  };
  writeJsonArray(key, [entry, ...existing].slice(0, 100));
}

export async function getRecentContacts(
  userId: string,
  workers: AppUser[]
): Promise<RecentContact[]> {
  if (!userId) return [];

  const workerMap = new Map<string, AppUser>();
  for (const w of workers) {
    if (w.id && w.id !== userId) {
      workerMap.set(w.id, w);
    }
  }

  const callEntries = getCallHistory(userId);
  const localMsgEntries = getLocalMessageHistory(userId);

  let remoteMessages: Array<{
    sender_id: string;
    receiver_id: string;
    text: string;
    created_at: string;
  }> = [];

  try {
    const { fetchAllMessagesForUser } = await import("@/lib/firestoreMessages");
    const allMsgs = await fetchAllMessagesForUser(userId);
    remoteMessages = allMsgs.map((m) => ({
      sender_id: m.senderId,
      receiver_id: m.receiverId,
      text: m.text,
      created_at: m.timestamp.toISOString(),
    }));
  } catch {
    // Fallback cleanly to local interaction history
  }

  type Aggregate = {
    partnerId: string;
    fallbackName?: string;
    fallbackPhone?: string;
    hasCall: boolean;
    hasMessage: boolean;
    lastCallAt?: number;
    lastMessageAt?: number;
    lastMessageText?: string;
  };

  const aggMap = new Map<string, Aggregate>();

  const ensureAgg = (partnerId: string): Aggregate => {
    let agg = aggMap.get(partnerId);
    if (!agg) {
      agg = {
        partnerId,
        hasCall: false,
        hasMessage: false,
      };
      aggMap.set(partnerId, agg);
    }
    return agg;
  };

  for (const call of callEntries) {
    if (call.partnerId === userId) continue;
    const agg = ensureAgg(call.partnerId);
    agg.hasCall = true;
    if (!agg.lastCallAt || call.timestamp > agg.lastCallAt) {
      agg.lastCallAt = call.timestamp;
      if (call.partnerName) agg.fallbackName = call.partnerName;
      if (call.partnerPhone) agg.fallbackPhone = call.partnerPhone;
    }
  }

  for (const msg of localMsgEntries) {
    if (msg.partnerId === userId) continue;
    const agg = ensureAgg(msg.partnerId);
    agg.hasMessage = true;
    if (!agg.lastMessageAt || msg.timestamp > agg.lastMessageAt) {
      agg.lastMessageAt = msg.timestamp;
      agg.lastMessageText = formatMessagePreview(msg.text);
    }
  }

  for (const msg of remoteMessages) {
    const partnerId = msg.sender_id === userId ? msg.receiver_id : msg.sender_id;
    if (!partnerId || partnerId === userId) continue;
    const ts = new Date(msg.created_at).getTime();
    if (!Number.isFinite(ts)) continue;
    const agg = ensureAgg(partnerId);
    agg.hasMessage = true;
    if (!agg.lastMessageAt || ts > agg.lastMessageAt) {
      agg.lastMessageAt = ts;
      agg.lastMessageText = formatMessagePreview(msg.text);
    }
  }

  if (aggMap.size === 0) return [];

  // Look up any partners not found in getAllWorkers
  const missingIds = Array.from(aggMap.keys()).filter((id) => !workerMap.has(id));
  const profileNameMap = new Map<string, { name: string; avatar?: string }>();
  if (missingIds.length > 0) {
    try {
      const { data: profiles } = await supabase
        .from("profiles_public")
        .select("user_id, name, avatar_url")
        .in("user_id", missingIds);
      for (const p of (profiles || []) as Array<{
        user_id: string;
        name: string;
        avatar_url?: string | null;
      }>) {
        profileNameMap.set(p.user_id, {
          name: p.name,
          avatar: p.avatar_url || undefined,
        });
      }
    } catch {
      // ignore fallback profile lookup failure
    }
  }

  const results: RecentContact[] = [];
  for (const agg of aggMap.values()) {
    const worker = workerMap.get(agg.partnerId);
    const prof = profileNameMap.get(agg.partnerId);
    const callTs = agg.lastCallAt || 0;
    const msgTs = agg.lastMessageAt || 0;
    const lastActivityAt = Math.max(callTs, msgTs);
    const lastActivityType: "call" | "message" = callTs >= msgTs ? "call" : "message";

    results.push({
      id: agg.partnerId,
      name: worker?.name || prof?.name || agg.fallbackName || "Worker",
      avatar: worker?.avatar || prof?.avatar,
      skill: worker?.skill,
      phone: worker?.phone || agg.fallbackPhone,
      location: worker?.location,
      status: worker?.status,
      hasCall: agg.hasCall,
      hasMessage: agg.hasMessage,
      lastCallAt: agg.lastCallAt,
      lastMessageAt: agg.lastMessageAt,
      lastMessageText: agg.lastMessageText,
      lastActivityAt,
      lastActivityType,
    });
  }

  return results.sort((a, b) => b.lastActivityAt - a.lastActivityAt);
}
