import test from "node:test";
import assert from "node:assert/strict";
import {
  encodeWorkCompletedMessage,
  encodeWorkRatedMessage,
  formatMessagePreview,
  parseWorkStatusEvent,
} from "../src/lib/workStatusEvents";
import { buildWorkerContactsFromData } from "../src/lib/workerMessageContacts";
import { buildWorkerHistoryRecords } from "../src/lib/workerHistoryAggregator";
import { computeWorkerDashboardMetrics } from "../src/lib/workerDashboardMetrics";
import type { JobRequest } from "../src/contexts/RequestContext";
import type { WorkHistoryEntry } from "../src/lib/workHistory";

test("workStatusEvents round-trips completion and rating messages and strips metadata from previews", () => {
  const completedMsg = encodeWorkCompletedMessage({
    entryId: "wh-101",
    workType: "Electrician",
    location: "Vizag",
  });
  const parsedCompleted = parseWorkStatusEvent(completedMsg);
  assert.ok(parsedCompleted);
  assert.equal(parsedCompleted.type, "completed");
  assert.equal(parsedCompleted.entryId, "wh-101");
  assert.equal(parsedCompleted.workType, "Electrician");
  assert.equal(parsedCompleted.location, "Vizag");
  assert.equal(formatMessagePreview(completedMsg), "Work marked as completed");

  const ratedMsg = encodeWorkRatedMessage({
    entryId: "wh-101",
    rating: 5,
    review: "Fast & neat work!",
  });
  const parsedRated = parseWorkStatusEvent(ratedMsg);
  assert.ok(parsedRated);
  assert.equal(parsedRated.type, "rated");
  assert.equal(parsedRated.entryId, "wh-101");
  assert.equal(parsedRated.rating, 5);
  assert.equal(parsedRated.review, "Fast & neat work!");
  assert.equal(
    formatMessagePreview(ratedMsg),
    'Rated 5/5 stars — "Fast & neat work!"'
  );
  assert.equal(parseWorkStatusEvent("Hello, can you come today?"), null);
  assert.equal(
    formatMessagePreview("Hello, can you come today?"),
    "Hello, can you come today?"
  );
});

test("chatted customer appears in worker recent contacts and worker history as not completed", () => {
  const messages = [
    {
      id: "m1",
      senderId: "cust-1",
      receiverId: "worker-1",
      text: "Hi, can you fix my ceiling fan?",
      ts: 1700000001000,
      senderName: "Priya Sharma",
      senderPhone: "9876543210",
    },
    {
      id: "m2",
      senderId: "worker-1",
      receiverId: "cust-1",
      text: "Yes, I can come at 4 PM",
      ts: 1700000002000,
      senderName: "Anushka",
    },
  ];

  const contacts = buildWorkerContactsFromData({
    workerId: "worker-1",
    messages,
  });
  assert.equal(contacts.length, 1);
  assert.equal(contacts[0].id, "cust-1");
  assert.equal(contacts[0].name, "Priya Sharma");
  assert.equal(contacts[0].phone, "9876543210");
  assert.equal(contacts[0].lastMessage, "Yes, I can come at 4 PM");

  const history = buildWorkerHistoryRecords({
    workerId: "worker-1",
    workerSkill: "Electrician",
    workerLocation: "Vizag",
    messages,
  });
  assert.equal(history.length, 1);
  assert.equal(history[0].customerName, "Priya Sharma");
  assert.equal(history[0].status, "not_completed");
  assert.equal(history[0].isCompleted, false);
  assert.equal(history[0].rating, undefined);

  const metrics = computeWorkerDashboardMetrics({
    requests: [],
    recentMessages: [{ senderId: "cust-1", senderPhone: "9876543210" }],
    historyRecords: history,
  });
  assert.equal(metrics.completedJobsCount, 0);
  assert.equal(metrics.averageRating, "N/A");
});

test("cross-device completion and rating events deduplicate with local direct entries and update dashboard metrics", () => {
  const completedMsg = encodeWorkCompletedMessage({
    entryId: "wh-202",
    workType: "Electrician",
    location: "Vizag",
  });
  const ratedMsg = encodeWorkRatedMessage({
    entryId: "wh-202",
    rating: 5,
    review: "Excellent wiring work!",
  });

  const messages = [
    {
      id: "m1",
      senderId: "cust-1",
      receiverId: "worker-1",
      text: "Please check the main switchboard",
      ts: 1700000001000,
      senderName: "Priya Sharma",
    },
    {
      id: "m2",
      senderId: "cust-1",
      receiverId: "worker-1",
      text: completedMsg,
      ts: 1700000005000,
      senderName: "Priya Sharma",
    },
    {
      id: "m3",
      senderId: "cust-1",
      receiverId: "worker-1",
      text: ratedMsg,
      ts: 1700000008000,
      senderName: "Priya Sharma",
    },
    {
      id: "m4",
      senderId: "cust-2",
      receiverId: "worker-1",
      text: "Are you free tomorrow morning?",
      ts: 1700000003000,
      senderName: "Suresh Rao",
    },
  ];

  // Also pass the same local entry wh-202 to confirm zero double-counting
  const directEntries: WorkHistoryEntry[] = [
    {
      id: "wh-202",
      customerId: "cust-1",
      customerName: "Priya Sharma",
      workerId: "worker-1",
      workerName: "Anushka",
      workType: "Electrician",
      location: "Vizag",
      completedAt: new Date(1700000005000).toISOString(),
      rating: 5,
      review: "Excellent wiring work!",
    },
  ];

  // Plus one completed Supabase job_request from another customer rated 4 stars
  const requests: JobRequest[] = [
    {
      id: "req-901",
      customerId: "cust-3",
      customerName: "Kavita Reddy",
      workerId: "worker-1",
      workerName: "Anushka",
      workType: "Mechanic",
      location: "Vizag",
      message: "Motor check",
      status: "completed",
      createdAt: new Date(1700000000000),
      updatedAt: new Date(1700000002000),
      rating: 4,
      review: "Good service",
    },
  ];

  const history = buildWorkerHistoryRecords({
    workerId: "worker-1",
    workerSkill: "Electrician",
    workerLocation: "Vizag",
    requests,
    messages,
    directEntries,
  });

  // Should have 3 records total: Priya (completed, 5★), Suresh (not_completed), Kavita (completed, 4★)
  assert.equal(history.length, 3);

  const priya = history.find((r) => r.customerId === "cust-1");
  const suresh = history.find((r) => r.customerId === "cust-2");
  const kavita = history.find((r) => r.customerId === "cust-3");

  assert.ok(priya);
  assert.equal(priya.customerName, "Priya Sharma");
  assert.equal(priya.status, "completed");
  assert.equal(priya.isCompleted, true);
  assert.equal(priya.rating, 5);
  assert.equal(priya.review, "Excellent wiring work!");

  assert.ok(suresh);
  assert.equal(suresh.customerName, "Suresh Rao");
  assert.equal(suresh.status, "not_completed");
  assert.equal(suresh.isCompleted, false);
  assert.equal(suresh.rating, undefined);

  assert.ok(kavita);
  assert.equal(kavita.isCompleted, true);
  assert.equal(kavita.rating, 4);

  const metrics = computeWorkerDashboardMetrics({
    requests,
    recentMessages: [
      { senderId: "cust-1", senderPhone: "9876543210" },
      { senderId: "cust-2", senderPhone: "" },
    ],
    historyRecords: history,
  });

  assert.equal(metrics.completedJobsCount, 2);
  assert.equal(metrics.ratedJobsCount, 2);
  assert.equal(metrics.averageRating, "4.5");
});
