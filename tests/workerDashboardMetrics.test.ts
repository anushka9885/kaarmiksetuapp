import test from "node:test";
import assert from "node:assert/strict";
import {
  computeWorkerDashboardMetrics,
  getWorkerStatusOption,
  WORKER_SIDEBAR_NAV_ITEMS,
  WORKER_STATUS_OPTIONS,
} from "../src/lib/workerDashboardMetrics";
import type { JobRequest } from "../src/contexts/RequestContext";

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

test("computeWorkerDashboardMetrics counts completed jobs, average rating, and direct call threads without pending/active queues", () => {
  const requests: JobRequest[] = [
    makeRequest({ id: "1", status: "pending", rating: 5 }),
    makeRequest({ id: "2", status: "accepted", rating: 4 }),
    makeRequest({ id: "3", status: "in_progress", rating: 5 }),
    makeRequest({ id: "4", status: "completed", rating: 5 }),
    makeRequest({ id: "5", status: "completed", rating: 4 }),
    makeRequest({ id: "6", status: "completed", rating: undefined }),
  ];

  const metrics = computeWorkerDashboardMetrics({
    requests,
    recentMessages: [
      { senderId: "c1", senderPhone: "+919876543210" },
      { senderId: "c2", senderPhone: "" },
      { senderId: "c3", senderPhone: "9123456789" },
    ],
  });

  assert.equal(metrics.completedJobsCount, 3);
  assert.equal(metrics.ratedJobsCount, 2);
  assert.equal(metrics.averageRating, "4.5");
  assert.equal(metrics.messageThreadsCount, 3);
  assert.equal(metrics.callableThreadsCount, 2);
});

test("computeWorkerDashboardMetrics returns N/A rating and zero counts when empty", () => {
  const metrics = computeWorkerDashboardMetrics({
    requests: [],
    recentMessages: [],
  });

  assert.deepEqual(metrics, {
    completedJobsCount: 0,
    averageRating: "N/A",
    ratedJobsCount: 0,
    messageThreadsCount: 0,
    callableThreadsCount: 0,
  });
});

test("getWorkerStatusOption maps all valid statuses and falls back to offline", () => {
  assert.equal(WORKER_STATUS_OPTIONS.length, 3);
  assert.equal(getWorkerStatusOption("available").label, "Available");
  assert.equal(getWorkerStatusOption("busy").label, "Busy");
  assert.equal(getWorkerStatusOption("offline").label, "Offline");
  assert.equal(getWorkerStatusOption(undefined).value, "offline");
});

test("WORKER_SIDEBAR_NAV_ITEMS includes settings and omits messages, calls, and profile", () => {
  const paths = WORKER_SIDEBAR_NAV_ITEMS.map((item) => item.path);
  assert.ok(paths.includes("/worker/settings"));
  assert.ok(!paths.includes("/worker/messages"));
  assert.ok(!paths.includes("/worker/calls"));
  assert.ok(!paths.includes("/worker/profile"));
});
