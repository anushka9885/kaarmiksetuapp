import { formatMessagePreview, parseWorkStatusEvent } from "./workStatusEvents";

export type NotificationKind = "message" | "completed" | "rated";

export interface UserNotificationItem {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  kind: NotificationKind;
  timestamp: Date;
}

export interface IncomingNotificationMessageInput {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  ts: number;
  senderName?: string;
}

export interface NotificationProfileInput {
  user_id: string;
  name?: string | null;
}

export function deriveNotificationKind(rawText?: string | null): NotificationKind {
  const parsed = parseWorkStatusEvent(rawText);
  if (parsed?.type === "completed") return "completed";
  if (parsed?.type === "rated") return "rated";
  return "message";
}

export function buildAllNotificationsFromMessages(params: {
  userId: string;
  messages: IncomingNotificationMessageInput[];
  storedNotifications?: UserNotificationItem[];
  publicProfiles?: NotificationProfileInput[];
  connectedProfiles?: NotificationProfileInput[];
  deletedIds?: Iterable<string>;
  fallbackSenderLabel?: string;
}): UserNotificationItem[] {
  const {
    userId,
    messages,
    storedNotifications = [],
    publicProfiles = [],
    connectedProfiles = [],
    deletedIds = [],
    fallbackSenderLabel = "User",
  } = params;

  const deletedSet = new Set<string>();
  for (const id of deletedIds) {
    if (id) deletedSet.add(id);
  }

  const nameByUserId = new Map<string, string>();
  for (const profile of publicProfiles) {
    const clean = (profile.name || "").trim();
    if (profile.user_id && clean) {
      nameByUserId.set(profile.user_id, clean);
    }
  }
  for (const profile of connectedProfiles) {
    const clean = (profile.name || "").trim();
    if (profile.user_id && clean && !nameByUserId.has(profile.user_id)) {
      nameByUserId.set(profile.user_id, clean);
    }
  }

  const byId = new Map<string, UserNotificationItem>();

  for (const stored of storedNotifications) {
    if (!stored.id || deletedSet.has(stored.id)) continue;
    const resolvedName =
      nameByUserId.get(stored.senderId) ||
      stored.senderName.trim() ||
      fallbackSenderLabel;
    const cleanText = formatMessagePreview(stored.text) || stored.text.trim();
    if (!cleanText) continue;

    byId.set(stored.id, {
      id: stored.id,
      senderId: stored.senderId,
      senderName: resolvedName,
      text: cleanText,
      kind: stored.kind || deriveNotificationKind(stored.text),
      timestamp:
        stored.timestamp instanceof Date && !Number.isNaN(stored.timestamp.getTime())
          ? stored.timestamp
          : new Date(0),
    });
  }

  for (const msg of messages) {
    if (!msg.id || deletedSet.has(msg.id)) continue;
    if (msg.receiverId !== userId || msg.senderId === userId) continue;

    const resolvedName =
      nameByUserId.get(msg.senderId) ||
      (msg.senderName || "").trim() ||
      fallbackSenderLabel;
    const cleanText = formatMessagePreview(msg.text);
    if (!cleanText) continue;

    const ts = Number.isFinite(msg.ts) ? msg.ts : 0;
    const existing = byId.get(msg.id);
    if (!existing || ts > existing.timestamp.getTime()) {
      byId.set(msg.id, {
        id: msg.id,
        senderId: msg.senderId,
        senderName: resolvedName,
        text: cleanText,
        kind: deriveNotificationKind(msg.text),
        timestamp: new Date(ts),
      });
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => b.timestamp.getTime() - a.timestamp.getTime()
  );
}

export function toggleNotificationSelection(
  selectedIds: ReadonlySet<string>,
  notificationId: string
): Set<string> {
  const next = new Set(selectedIds);
  if (next.has(notificationId)) {
    next.delete(notificationId);
  } else {
    next.add(notificationId);
  }
  return next;
}

export function areAllNotificationsSelected(
  selectedIds: ReadonlySet<string>,
  allNotificationIds: readonly string[]
): boolean {
  if (allNotificationIds.length === 0) return false;
  return allNotificationIds.every((id) => selectedIds.has(id));
}

export function toggleSelectAllNotifications(
  selectedIds: ReadonlySet<string>,
  allNotificationIds: readonly string[]
): Set<string> {
  if (areAllNotificationsSelected(selectedIds, allNotificationIds)) {
    return new Set();
  }
  return new Set(allNotificationIds);
}

export function applyNotificationDeletion(
  notifications: readonly UserNotificationItem[],
  deletedIds: ReadonlySet<string>
): UserNotificationItem[] {
  if (deletedIds.size === 0) return [...notifications];
  return notifications.filter((item) => !deletedIds.has(item.id));
}
