import type { WorkerStatus } from "@/contexts/AuthContext";
import type { JobRequest } from "@/contexts/RequestContext";
import type { WorkerRecentMessageItem } from "@/lib/workerMessageContacts";

export interface WorkerDashboardMetrics {
  completedJobsCount: number;
  averageRating: string;
  ratedJobsCount: number;
  messageThreadsCount: number;
  callableThreadsCount: number;
}

export interface WorkerStatusOption {
  value: WorkerStatus;
  label: string;
  helper: string;
}

export const WORKER_STATUS_OPTIONS: readonly WorkerStatusOption[] = [
  {
    value: "available",
    label: "Available",
    helper: "Customers can message & call you now",
  },
  {
    value: "busy",
    label: "Busy",
    helper: "Currently on another job",
  },
  {
    value: "offline",
    label: "Offline",
    helper: "Hidden from active availability",
  },
] as const;

export interface WorkerSidebarNavItem {
  key: "dashboard" | "contacts" | "history" | "settings" | "privacy" | "terms";
  path: string;
}

export const WORKER_SIDEBAR_NAV_ITEMS: readonly WorkerSidebarNavItem[] = [
  { key: "dashboard", path: "/worker/dashboard" },
  { key: "contacts", path: "/worker/contacts" },
  { key: "history", path: "/worker/history" },
  { key: "settings", path: "/worker/settings" },
  { key: "privacy", path: "/privacy" },
  { key: "terms", path: "/terms" },
] as const;

export function getWorkerStatusOption(status?: WorkerStatus): WorkerStatusOption {
  return (
    WORKER_STATUS_OPTIONS.find((opt) => opt.value === status) ||
    WORKER_STATUS_OPTIONS[2]
  );
}

export interface WorkerHistoryMetricLike {
  isCompleted: boolean;
  rating?: number;
}

/**
 * Derives worker dashboard metrics from unified completed jobs, ratings,
 * and direct customer message threads (excluding pending/active request queues).
 */
export function computeWorkerDashboardMetrics(params: {
  requests: JobRequest[];
  recentMessages: Pick<WorkerRecentMessageItem, "senderId" | "senderPhone">[];
  historyRecords?: WorkerHistoryMetricLike[];
}): WorkerDashboardMetrics {
  const completedItems: Array<{ rating?: number }> = params.historyRecords
    ? params.historyRecords.filter((item) => item.isCompleted)
    : params.requests.filter((r) => r.status === "completed");

  const rated = completedItems.filter(
    (r) => typeof r.rating === "number" && Number.isFinite(r.rating) && r.rating > 0
  );

  const avg =
    rated.length > 0
      ? (rated.reduce((sum, r) => sum + (r.rating || 0), 0) / rated.length).toFixed(1)
      : "N/A";

  const callableThreadsCount = params.recentMessages.filter(
    (m) => typeof m.senderPhone === "string" && m.senderPhone.trim().length > 0
  ).length;

  return {
    completedJobsCount: completedItems.length,
    averageRating: avg,
    ratedJobsCount: rated.length,
    messageThreadsCount: params.recentMessages.length,
    callableThreadsCount,
  };
}
