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

export function getWorkerStatusOption(status?: WorkerStatus): WorkerStatusOption {
  return (
    WORKER_STATUS_OPTIONS.find((opt) => opt.value === status) ||
    WORKER_STATUS_OPTIONS[2]
  );
}

/**
 * Derives worker dashboard metrics strictly from completed jobs, ratings,
 * and direct customer message threads (excluding pending/active request queues).
 */
export function computeWorkerDashboardMetrics(params: {
  requests: JobRequest[];
  recentMessages: Pick<WorkerRecentMessageItem, "senderId" | "senderPhone">[];
}): WorkerDashboardMetrics {
  const completed = params.requests.filter((r) => r.status === "completed");
  const rated = completed.filter(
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
    completedJobsCount: completed.length,
    averageRating: avg,
    ratedJobsCount: rated.length,
    messageThreadsCount: params.recentMessages.length,
    callableThreadsCount,
  };
}
