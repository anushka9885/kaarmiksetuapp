import { describe, expect, it } from "vitest";
import {
  computeWorkerDashboardMetrics,
  getWorkerStatusOption,
  WORKER_STATUS_OPTIONS,
} from "@/lib/workerDashboardMetrics";
import type { JobRequest } from "@/contexts/RequestContext";

const makeRequest = (overrides: Partial<JobRequest>): JobRequest => ({
  id: "req-1",
  customerId: "cust-1",
  customerName: "Anil Kumar",
  workerId: "worker-1",
  workerName: "Ramesh",
  workType: "Plumbing",
  location: "Hyderabad",
  description: "Pipe repair",
  status: "completed",
  createdAt: new Date("2026-01-01T10:00:00Z"),
  updatedAt: new Date("2026-01-01T11:00:00Z"),
  ...overrides,
});

describe("workerDashboardMetrics", () => {
  it("computes completed jobs, ratings, and direct call threads without pending/active queues", () => {
    const requests: JobRequest[] = [
      makeRequest({ id: "1", status: "pending", rating: 5 }),
      makeRequest({ id: "2", status: "accepted", rating: 4 }),
      makeRequest({ id: "3", status: "in_progress" }),
      makeRequest({ id: "4", status: "completed", rating: 5 }),
      makeRequest({ id: "5", status: "completed", rating: 4 }),
      makeRequest({ id: "6", status: "completed" }),
    ];

    const metrics = computeWorkerDashboardMetrics({
      requests,
      recentMessages: [
        { senderId: "c1", senderPhone: "+919876543210" },
        { senderId: "c2", senderPhone: "" },
        { senderId: "c3", senderPhone: "9123456789" },
      ],
    });

    expect(metrics).toEqual({
      completedJobsCount: 3,
      averageRating: "4.5",
      ratedJobsCount: 2,
      messageThreadsCount: 3,
      callableThreadsCount: 2,
    });
  });

  it("handles empty inputs gracefully", () => {
    expect(computeWorkerDashboardMetrics({ requests: [], recentMessages: [] })).toEqual({
      completedJobsCount: 0,
      averageRating: "N/A",
      ratedJobsCount: 0,
      messageThreadsCount: 0,
      callableThreadsCount: 0,
    });
  });

  it("maps status options and defaults to offline", () => {
    expect(WORKER_STATUS_OPTIONS).toHaveLength(3);
    expect(getWorkerStatusOption("available").label).toBe("Available");
    expect(getWorkerStatusOption("busy").label).toBe("Busy");
    expect(getWorkerStatusOption(undefined).value).toBe("offline");
  });
});
