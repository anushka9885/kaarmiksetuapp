import type { JobRequest } from "@/contexts/RequestContext";
import type { WorkHistoryEntry } from "@/lib/workHistory";
import {
  formatMessagePreview,
  parseWorkStatusEvent,
} from "@/lib/workStatusEvents";
import {
  resolvePreferredCustomerName,
  type ConnectedProfileLike,
  type PublicProfileLike,
  type WorkerMessageLike,
} from "@/lib/workerMessageContacts";

export type WorkerHistoryStatus =
  | "completed"
  | "not_completed"
  | "accepted"
  | "in_progress"
  | "rejected";

export interface WorkerHistoryRecord {
  id: string;
  customerId: string;
  customerName: string;
  customerAvatar?: string;
  customerPhone?: string;
  workType: string;
  location: string;
  status: WorkerHistoryStatus;
  isCompleted: boolean;
  rating?: number;
  review?: string;
  timestamp: Date;
  lastMessage?: string;
  source: "request" | "direct" | "chat";
}

interface CustomerMeta {
  name: string;
  avatar?: string;
  phone?: string;
}

function toTimestampMs(value: Date | string | number | undefined): number {
  if (value instanceof Date) return value.getTime();
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = new Date(value).getTime();
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

export function buildWorkerHistoryRecords(params: {
  workerId: string;
  workerSkill?: string;
  workerLocation?: string;
  requests?: JobRequest[];
  messages?: WorkerMessageLike[];
  directEntries?: WorkHistoryEntry[];
  publicProfiles?: PublicProfileLike[];
  connectedProfiles?: ConnectedProfileLike[];
  connectedPhones?: Record<string, string>;
}): WorkerHistoryRecord[] {
  const {
    workerId,
    workerSkill = "General Work",
    workerLocation = "",
    requests = [],
    messages = [],
    directEntries = [],
    publicProfiles = [],
    connectedProfiles = [],
    connectedPhones = {},
  } = params;

  if (!workerId) return [];

  // 1. Build unified customer metadata lookup so real customer names always resolve
  const customerMetaMap = new Map<string, CustomerMeta>();
  const upsertCustomerMeta = (
    customerId: string,
    patch: Partial<CustomerMeta>
  ) => {
    if (!customerId || customerId === workerId) return;
    const prev = customerMetaMap.get(customerId) || { name: "Customer" };
    customerMetaMap.set(customerId, {
      name: resolvePreferredCustomerName(prev.name, patch.name),
      avatar: prev.avatar || patch.avatar || undefined,
      phone: prev.phone || patch.phone || undefined,
    });
  };

  for (const p of publicProfiles) {
    upsertCustomerMeta(p.user_id, {
      name: p.name || undefined,
      avatar: p.avatar_url || undefined,
    });
  }
  for (const cp of connectedProfiles) {
    upsertCustomerMeta(cp.user_id, {
      name: cp.name || undefined,
      phone: cp.phone || undefined,
      avatar: cp.avatar_url || undefined,
    });
  }
  for (const [cid, phone] of Object.entries(connectedPhones)) {
    if (phone) upsertCustomerMeta(cid, { phone });
  }
  for (const r of requests) {
    if (r.customerId && r.customerId !== workerId) {
      upsertCustomerMeta(r.customerId, { name: r.customerName });
    }
  }
  for (const d of directEntries) {
    if (d.workerId === workerId && d.customerId && d.customerId !== workerId) {
      upsertCustomerMeta(d.customerId, {
        name: d.customerName,
        avatar: d.customerAvatar,
        phone: d.customerPhone,
      });
    }
  }

  // Track latest chat preview per customer and parse work-status events from messages
  const chatSummaryByCustomer = new Map<
    string,
    { lastMessage: string; lastTs: number }
  >();
  const eventRecordsById = new Map<
    string,
    {
      id: string;
      customerId: string;
      workType?: string;
      location?: string;
      rating?: number;
      review?: string;
      timestampMs: number;
    }
  >();

  // Sort messages oldest -> newest so rating updates layer cleanly after completion events
  const chronologicalMessages = [...messages].sort((a, b) => a.ts - b.ts);

  for (const msg of chronologicalMessages) {
    const partnerId =
      msg.senderId === workerId ? msg.receiverId : msg.senderId;
    if (!partnerId || partnerId === workerId) continue;

    const isIncoming = msg.senderId === partnerId;
    if (isIncoming) {
      upsertCustomerMeta(partnerId, {
        name: msg.senderName,
        phone: msg.senderPhone,
        avatar: msg.senderAvatar,
      });
    }

    const preview = formatMessagePreview(msg.text);
    const ts = Number.isFinite(msg.ts) ? msg.ts : 0;
    const prevSummary = chatSummaryByCustomer.get(partnerId);
    if (!prevSummary || ts >= prevSummary.lastTs) {
      chatSummaryByCustomer.set(partnerId, {
        lastMessage: preview,
        lastTs: ts,
      });
    }

    const parsedEvent = parseWorkStatusEvent(msg.text);
    if (parsedEvent && isIncoming) {
      const existingEvent = eventRecordsById.get(parsedEvent.entryId);
      if (parsedEvent.type === "completed") {
        eventRecordsById.set(parsedEvent.entryId, {
          id: parsedEvent.entryId,
          customerId: partnerId,
          workType: parsedEvent.workType || existingEvent?.workType,
          location: parsedEvent.location || existingEvent?.location,
          rating: existingEvent?.rating,
          review: existingEvent?.review,
          timestampMs: Math.max(ts, existingEvent?.timestampMs || 0),
        });
      } else if (parsedEvent.type === "rated") {
        eventRecordsById.set(parsedEvent.entryId, {
          id: parsedEvent.entryId,
          customerId: partnerId,
          workType: existingEvent?.workType,
          location: existingEvent?.location,
          rating: parsedEvent.rating,
          review: parsedEvent.review ?? existingEvent?.review,
          timestampMs: Math.max(ts, existingEvent?.timestampMs || 0),
        });
      }
    }
  }

  // 2. Build merged job records keyed by id (deduplicating request / direct / message event)
  const recordsById = new Map<string, WorkerHistoryRecord>();
  const customersWithJobRecord = new Set<string>();

  for (const r of requests) {
    if (r.workerId !== workerId || r.status === "pending") continue;
    if (!r.customerId || r.customerId === workerId) continue;

    const meta = customerMetaMap.get(r.customerId);
    const eventOverlay = eventRecordsById.get(r.id);
    if (eventOverlay) {
      eventRecordsById.delete(r.id);
    }

    const isCompleted = r.status === "completed" || Boolean(eventOverlay);
    const status: WorkerHistoryStatus = isCompleted
      ? "completed"
      : r.status === "accepted" ||
          r.status === "in_progress" ||
          r.status === "rejected"
        ? r.status
        : "not_completed";

    const rating =
      typeof r.rating === "number" && r.rating > 0
        ? r.rating
        : eventOverlay?.rating;
    const review = r.review || eventOverlay?.review;
    const tsMs = Math.max(
      toTimestampMs(r.updatedAt),
      toTimestampMs(r.createdAt),
      eventOverlay?.timestampMs || 0
    );

    recordsById.set(r.id, {
      id: r.id,
      customerId: r.customerId,
      customerName: resolvePreferredCustomerName(meta?.name, r.customerName),
      customerAvatar: meta?.avatar,
      customerPhone: meta?.phone,
      workType: r.workType || workerSkill,
      location: r.location || workerLocation,
      status,
      isCompleted,
      rating,
      review,
      timestamp: new Date(tsMs || Date.now()),
      lastMessage: chatSummaryByCustomer.get(r.customerId)?.lastMessage,
      source: "request",
    });
    customersWithJobRecord.add(r.customerId);
  }

  for (const entry of directEntries) {
    if (entry.workerId !== workerId) continue;
    if (!entry.customerId || entry.customerId === workerId) continue;

    const meta = customerMetaMap.get(entry.customerId);
    const eventOverlay = eventRecordsById.get(entry.id);
    if (eventOverlay) {
      eventRecordsById.delete(entry.id);
    }

    const rating =
      typeof entry.rating === "number" && entry.rating > 0
        ? entry.rating
        : eventOverlay?.rating;
    const review = entry.review || eventOverlay?.review;
    const tsMs = Math.max(
      toTimestampMs(entry.completedAt),
      eventOverlay?.timestampMs || 0
    );

    recordsById.set(entry.id, {
      id: entry.id,
      customerId: entry.customerId,
      customerName: resolvePreferredCustomerName(meta?.name, entry.customerName),
      customerAvatar: meta?.avatar || entry.customerAvatar,
      customerPhone: meta?.phone || entry.customerPhone,
      workType: entry.workType || eventOverlay?.workType || workerSkill,
      location: entry.location || eventOverlay?.location || workerLocation,
      status: "completed",
      isCompleted: true,
      rating,
      review,
      timestamp: new Date(tsMs || Date.now()),
      lastMessage: chatSummaryByCustomer.get(entry.customerId)?.lastMessage,
      source: "direct",
    });
    customersWithJobRecord.add(entry.customerId);
  }

  // Remaining cross-device event records (e.g., customer completed/rated on another device)
  for (const ev of eventRecordsById.values()) {
    if (!ev.customerId || ev.customerId === workerId) continue;
    const meta = customerMetaMap.get(ev.customerId);
    recordsById.set(ev.id, {
      id: ev.id,
      customerId: ev.customerId,
      customerName: meta?.name || "Customer",
      customerAvatar: meta?.avatar,
      customerPhone: meta?.phone,
      workType: ev.workType || workerSkill,
      location: ev.location || workerLocation,
      status: "completed",
      isCompleted: true,
      rating: ev.rating,
      review: ev.review,
      timestamp: new Date(ev.timestampMs || Date.now()),
      lastMessage: chatSummaryByCustomer.get(ev.customerId)?.lastMessage,
      source: "direct",
    });
    customersWithJobRecord.add(ev.customerId);
  }

  // 3. Add any chatted customer who has no job/completion record yet as "not_completed"
  for (const [customerId, summary] of chatSummaryByCustomer.entries()) {
    if (customersWithJobRecord.has(customerId)) continue;
    const meta = customerMetaMap.get(customerId);
    recordsById.set(`chat-${customerId}`, {
      id: `chat-${customerId}`,
      customerId,
      customerName: meta?.name || "Customer",
      customerAvatar: meta?.avatar,
      customerPhone: meta?.phone,
      workType: workerSkill,
      location: workerLocation,
      status: "not_completed",
      isCompleted: false,
      rating: undefined,
      review: undefined,
      timestamp: new Date(summary.lastTs || Date.now()),
      lastMessage: summary.lastMessage,
      source: "chat",
    });
  }

  return Array.from(recordsById.values()).sort(
    (a, b) => b.timestamp.getTime() - a.timestamp.getTime()
  );
}
