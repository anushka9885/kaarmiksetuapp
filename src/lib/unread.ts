export type AppRole = "worker" | "customer";

type TimeValue = Date | string | number;

const toTimestamp = (value: TimeValue) => {
  if (value instanceof Date) return value.getTime();
  const timestamp = typeof value === "number" ? value : new Date(value).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
};

export const getMessageSeenKey = (role: AppRole, userId: string) => `msg_seen_at_${role}_${userId}`;

export const getNotificationSeenKey = (role: AppRole, userId: string) => `notif_seen_at_${role}_${userId}`;

export const readSeenAt = (key: string) => {
  if (typeof window === "undefined") return 0;

  const saved = window.localStorage.getItem(key);
  return saved ? toTimestamp(saved) : 0;
};

export const markSeen = (key: string, at = new Date()) => {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, at.toISOString());
};

export const countUnreadItems = <T>(
  items: T[],
  seenAt: number,
  getTime: (item: T) => TimeValue,
) => items.reduce((count, item) => count + (toTimestamp(getTime(item)) > seenAt ? 1 : 0), 0);