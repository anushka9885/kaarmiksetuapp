import type { User as AppUser } from "@/contexts/AuthContext";

const WORK_HISTORY_PREFIX = "ks.work_history.";

export interface WorkHistoryEntry {
  id: string;
  customerId: string;
  customerName?: string;
  customerAvatar?: string;
  customerPhone?: string;
  workerId: string;
  workerName: string;
  workerAvatar?: string;
  workerPhone?: string;
  workType: string;
  location: string;
  completedAt: string;
  rating?: number;
  review?: string;
}

function getStorageKey(customerId: string): string {
  return `${WORK_HISTORY_PREFIX}${customerId}`;
}

function readWorkHistory(customerId: string): WorkHistoryEntry[] {
  if (typeof window === "undefined" || !customerId) return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey(customerId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is WorkHistoryEntry =>
        Boolean(item) &&
        typeof item.id === "string" &&
        typeof item.workerId === "string" &&
        typeof item.completedAt === "string"
    );
  } catch {
    return [];
  }
}

function writeWorkHistory(customerId: string, entries: WorkHistoryEntry[]): void {
  if (typeof window === "undefined" || !customerId) return;
  try {
    window.localStorage.setItem(getStorageKey(customerId), JSON.stringify(entries));
  } catch {
    // ignore storage quota errors
  }
}

export function getWorkHistory(customerId: string): WorkHistoryEntry[] {
  return readWorkHistory(customerId).sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
  );
}

export function getWorkHistoryForWorker(workerId: string): WorkHistoryEntry[] {
  if (typeof window === "undefined" || !workerId) return [];
  const results: WorkHistoryEntry[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith(WORK_HISTORY_PREFIX)) continue;
      const customerId = key.slice(WORK_HISTORY_PREFIX.length);
      const entries = readWorkHistory(customerId);
      for (const entry of entries) {
        if (entry.workerId === workerId) {
          results.push({
            ...entry,
            customerId: entry.customerId || customerId,
          });
        }
      }
    }
  } catch {
    return results;
  }
  return results.sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
  );
}

export function addWorkHistoryEntry(
  customerId: string,
  worker: Pick<AppUser, "id" | "name" | "avatar" | "phone" | "skill" | "location">,
  customer?: Partial<Pick<AppUser, "name" | "avatar" | "phone">>
): WorkHistoryEntry {
  const existing = readWorkHistory(customerId);
  const entry: WorkHistoryEntry = {
    id: `wh-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    customerId,
    customerName: customer?.name?.trim() || undefined,
    customerAvatar: customer?.avatar || undefined,
    customerPhone: customer?.phone || undefined,
    workerId: worker.id,
    workerName: worker.name || "Worker",
    workerAvatar: worker.avatar,
    workerPhone: worker.phone,
    workType: worker.skill || "General Work",
    location: worker.location || "",
    completedAt: new Date().toISOString(),
  };
  writeWorkHistory(customerId, [entry, ...existing]);
  return entry;
}

export function rateWorkHistoryEntry(
  customerId: string,
  entryId: string,
  rating: number,
  review?: string
): WorkHistoryEntry[] {
  const entries = readWorkHistory(customerId);
  const updated = entries.map((entry) =>
    entry.id === entryId
      ? {
          ...entry,
          rating,
          review: review?.trim() ? review.trim() : undefined,
        }
      : entry
  );
  writeWorkHistory(customerId, updated);
  return updated;
}

export function getWorkerDirectCompletionCount(workerId: string): number {
  return getWorkHistoryForWorker(workerId).length;
}

export function getWorkerDirectReviews(
  workerId: string
): Array<{ rating: number; review?: string }> {
  return getWorkHistoryForWorker(workerId)
    .filter((e) => typeof e.rating === "number" && e.rating > 0)
    .map((e) => ({ rating: e.rating as number, review: e.review }));
}
