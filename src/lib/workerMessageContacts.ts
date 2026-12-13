import { formatMessagePreview } from "@/lib/workStatusEvents";

export interface WorkerMessageLike {
  id?: string;
  senderId: string;
  receiverId: string;
  text: string;
  ts: number;
  senderName?: string;
  senderPhone?: string;
  senderAvatar?: string;
}

export interface WorkerRequestLike {
  customerId: string;
  customerName?: string;
  status: string;
}

export interface WorkerHistoryContactLike {
  customerId: string;
  customerName?: string;
  customerPhone?: string;
  customerAvatar?: string;
  completedAt?: string;
}

export interface PublicProfileLike {
  user_id: string;
  name?: string | null;
  avatar_url?: string | null;
}

export interface ConnectedProfileLike {
  user_id: string;
  name?: string | null;
  phone?: string | null;
  avatar_url?: string | null;
}

export interface WorkerChatContact {
  id: string;
  name: string;
  avatar?: string;
  phone?: string;
  lastMessage?: string;
  lastTimestamp?: number;
}

export interface WorkerRecentMessageItem {
  id: string;
  senderId: string;
  senderName: string;
  senderPhone?: string;
  text: string;
  timestamp: Date;
  isRead: boolean;
}

export function isPlaceholderCustomerName(name?: string | null): boolean {
  const trimmed = (name || "").trim();
  return !trimmed || trimmed === "Customer" || trimmed === "Unknown";
}

export function resolvePreferredCustomerName(
  current?: string | null,
  candidate?: string | null
): string {
  const cleanCandidate = (candidate || "").trim();
  const cleanCurrent = (current || "").trim();
  if (!isPlaceholderCustomerName(cleanCurrent)) {
    return cleanCurrent;
  }
  if (!isPlaceholderCustomerName(cleanCandidate)) {
    return cleanCandidate;
  }
  return cleanCurrent || "Customer";
}

export function buildWorkerContactsFromData(params: {
  workerId: string;
  requests?: WorkerRequestLike[];
  messages: WorkerMessageLike[];
  workHistory?: WorkerHistoryContactLike[];
  publicProfiles?: PublicProfileLike[];
  connectedProfiles?: ConnectedProfileLike[];
  connectedPhones?: Record<string, string>;
  initialUserId?: string | null;
}): WorkerChatContact[] {
  const {
    workerId,
    requests = [],
    messages,
    workHistory = [],
    publicProfiles = [],
    connectedProfiles = [],
    connectedPhones = {},
    initialUserId = null,
  } = params;

  const contactMap = new Map<string, WorkerChatContact>();

  for (const r of requests) {
    if (r.status === "accepted" || r.status === "completed") {
      if (!r.customerId || r.customerId === workerId) continue;
      if (!contactMap.has(r.customerId)) {
        contactMap.set(r.customerId, {
          id: r.customerId,
          name: resolvePreferredCustomerName(undefined, r.customerName),
        });
      }
    }
  }

  for (const h of workHistory) {
    if (!h.customerId || h.customerId === workerId) continue;
    const completedTs = h.completedAt ? new Date(h.completedAt).getTime() : 0;
    const existing = contactMap.get(h.customerId);
    if (existing) {
      existing.name = resolvePreferredCustomerName(existing.name, h.customerName);
      if (h.customerPhone && !existing.phone) existing.phone = h.customerPhone;
      if (h.customerAvatar && !existing.avatar) existing.avatar = h.customerAvatar;
      if (Number.isFinite(completedTs) && completedTs > (existing.lastTimestamp || 0)) {
        existing.lastTimestamp = completedTs;
      }
    } else {
      contactMap.set(h.customerId, {
        id: h.customerId,
        name: resolvePreferredCustomerName(undefined, h.customerName),
        phone: h.customerPhone,
        avatar: h.customerAvatar,
        lastTimestamp: Number.isFinite(completedTs) && completedTs > 0 ? completedTs : undefined,
      });
    }
  }

  for (const msg of messages) {
    const partnerId = msg.senderId === workerId ? msg.receiverId : msg.senderId;
    if (!partnerId || partnerId === workerId) continue;
    const isIncoming = msg.senderId === partnerId;
    const ts = Number.isFinite(msg.ts) ? msg.ts : 0;
    const preview = formatMessagePreview(msg.text);
    const existing = contactMap.get(partnerId);

    if (existing) {
      if (ts > 0 && (!existing.lastTimestamp || ts > existing.lastTimestamp)) {
        existing.lastMessage = preview;
        existing.lastTimestamp = ts;
      }
      if (isIncoming) {
        existing.name = resolvePreferredCustomerName(existing.name, msg.senderName);
        if (msg.senderPhone && !existing.phone) existing.phone = msg.senderPhone;
        if (msg.senderAvatar && !existing.avatar) existing.avatar = msg.senderAvatar;
      }
    } else {
      contactMap.set(partnerId, {
        id: partnerId,
        name: isIncoming ? resolvePreferredCustomerName(undefined, msg.senderName) : "Customer",
        phone: isIncoming ? msg.senderPhone : undefined,
        avatar: isIncoming ? msg.senderAvatar : undefined,
        lastMessage: preview,
        lastTimestamp: ts > 0 ? ts : undefined,
      });
    }
  }

  if (initialUserId && initialUserId !== workerId && !contactMap.has(initialUserId)) {
    contactMap.set(initialUserId, { id: initialUserId, name: "Customer" });
  }

  for (const p of publicProfiles) {
    const entry = contactMap.get(p.user_id);
    if (!entry) continue;
    entry.name = resolvePreferredCustomerName(entry.name, p.name);
    if (p.avatar_url && !entry.avatar) entry.avatar = p.avatar_url;
  }

  for (const cp of connectedProfiles) {
    const entry = contactMap.get(cp.user_id);
    if (!entry) continue;
    entry.name = resolvePreferredCustomerName(entry.name, cp.name);
    if (cp.phone && !entry.phone) entry.phone = cp.phone;
    if (cp.avatar_url && !entry.avatar) entry.avatar = cp.avatar_url;
  }

  for (const [cid, phone] of Object.entries(connectedPhones)) {
    const entry = contactMap.get(cid);
    if (entry && phone && !entry.phone) {
      entry.phone = phone;
    }
  }

  return Array.from(contactMap.values()).sort((a, b) => {
    if (a.lastTimestamp && b.lastTimestamp) return b.lastTimestamp - a.lastTimestamp;
    if (a.lastTimestamp) return -1;
    if (b.lastTimestamp) return 1;
    return a.name.localeCompare(b.name);
  });
}

export function buildWorkerRecentMessagesFromData(params: {
  messages: WorkerMessageLike[];
  publicProfiles?: PublicProfileLike[];
  connectedProfiles?: ConnectedProfileLike[];
  connectedPhones?: Record<string, string>;
  maxSenders?: number;
}): WorkerRecentMessageItem[] {
  const {
    messages,
    publicProfiles = [],
    connectedProfiles = [],
    connectedPhones = {},
    maxSenders = 5,
  } = params;

  if (messages.length === 0) return [];

  const sorted = [...messages].sort((a, b) => b.ts - a.ts);
  const nameMap = new Map<string, string>();
  const phoneMap = new Map<string, string>();

  for (const p of publicProfiles) {
    if (!isPlaceholderCustomerName(p.name)) {
      nameMap.set(p.user_id, p.name!.trim());
    }
  }

  for (const cp of connectedProfiles) {
    if (!isPlaceholderCustomerName(cp.name)) {
      nameMap.set(cp.user_id, resolvePreferredCustomerName(nameMap.get(cp.user_id), cp.name));
    }
    if (cp.phone && !phoneMap.has(cp.user_id)) {
      phoneMap.set(cp.user_id, cp.phone);
    }
  }

  for (const [cid, phone] of Object.entries(connectedPhones)) {
    if (phone && !phoneMap.has(cid)) {
      phoneMap.set(cid, phone);
    }
  }

  // Scan ALL messages first so earlier messages with senderName/senderPhone still enrich the latest preview
  for (const m of sorted) {
    if (!m.senderId) continue;
    if (!isPlaceholderCustomerName(m.senderName)) {
      nameMap.set(m.senderId, resolvePreferredCustomerName(nameMap.get(m.senderId), m.senderName));
    }
    if (m.senderPhone && !phoneMap.has(m.senderId)) {
      phoneMap.set(m.senderId, m.senderPhone);
    }
  }

  const latestBySender = new Map<string, WorkerRecentMessageItem>();
  for (const m of sorted) {
    if (!m.senderId || latestBySender.has(m.senderId)) continue;
    latestBySender.set(m.senderId, {
      id: m.id || `${m.senderId}-${m.ts}`,
      senderId: m.senderId,
      senderName: resolvePreferredCustomerName(nameMap.get(m.senderId), m.senderName),
      senderPhone: phoneMap.get(m.senderId) || m.senderPhone,
      text: formatMessagePreview(m.text),
      timestamp: new Date(m.ts),
      isRead: false,
    });
  }

  return Array.from(latestBySender.values()).slice(0, maxSenders);
}
