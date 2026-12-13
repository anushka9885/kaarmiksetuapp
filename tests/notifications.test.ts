import test from "node:test";
import assert from "node:assert/strict";
import {
  applyNotificationDeletion,
  areAllNotificationsSelected,
  buildAllNotificationsFromMessages,
  deriveNotificationKind,
  toggleNotificationSelection,
  toggleSelectAllNotifications,
} from "../src/lib/notificationModel.ts";
import {
  encodeWorkCompletedMessage,
  encodeWorkRatedMessage,
} from "../src/lib/workStatusEvents.ts";

test("includes all incoming notifications including multiple previous messages from the same sender and >5 total", () => {
  const baseTs = Date.UTC(2026, 11, 12, 10, 0, 0);
  const messages = [
    {
      id: "m1",
      senderId: "cust-1",
      receiverId: "worker-1",
      text: "First older message from Priya",
      ts: baseTs,
      senderName: "Priya Sharma",
    },
    {
      id: "m2",
      senderId: "cust-1",
      receiverId: "worker-1",
      text: "Second follow-up message from Priya",
      ts: baseTs + 60_000,
      senderName: "Priya Sharma",
    },
    {
      id: "m3",
      senderId: "cust-2",
      receiverId: "worker-1",
      text: "Can you inspect the wiring?",
      ts: baseTs + 120_000,
      senderName: "Suresh Rao",
    },
    {
      id: "m4",
      senderId: "cust-3",
      receiverId: "worker-1",
      text: encodeWorkCompletedMessage({ entryId: "work-1", workType: "Electrician" }),
      ts: baseTs + 180_000,
      senderName: "Anita Verma",
    },
    {
      id: "m5",
      senderId: "cust-3",
      receiverId: "worker-1",
      text: encodeWorkRatedMessage({ entryId: "work-1", rating: 5, review: "Fast and neat" }),
      ts: baseTs + 240_000,
      senderName: "Anita Verma",
    },
    {
      id: "m6",
      senderId: "cust-4",
      receiverId: "worker-1",
      text: "Are you free tomorrow morning?",
      ts: baseTs + 300_000,
      senderName: "Ravi Kumar",
    },
    {
      id: "m-self",
      senderId: "worker-1",
      receiverId: "cust-1",
      text: "Worker outgoing message should not appear as incoming notification",
      ts: baseTs + 360_000,
      senderName: "Worker",
    },
  ];

  const items = buildAllNotificationsFromMessages({
    userId: "worker-1",
    messages,
    fallbackSenderLabel: "Customer",
  });

  assert.equal(items.length, 6, "All 6 incoming notifications (including older ones) must be returned");
  assert.deepEqual(
    items.map((n) => n.id),
    ["m6", "m5", "m4", "m3", "m2", "m1"],
    "Notifications must be ordered newest-first"
  );
  assert.equal(items.find((n) => n.id === "m4")?.kind, "completed");
  assert.equal(items.find((n) => n.id === "m4")?.text, "Work marked as completed");
  assert.equal(items.find((n) => n.id === "m5")?.kind, "rated");
  assert.equal(items.find((n) => n.id === "m5")?.text, 'Rated 5/5 stars — "Fast and neat"');
  assert.ok(!items.some((n) => n.text.includes("[ks:")));
});

test("selecting specific notifications deletes only selected items and never restores deleted ones on reload", () => {
  const baseTs = Date.UTC(2026, 11, 12, 12, 0, 0);
  const messages = [
    { id: "n1", senderId: "c1", receiverId: "w1", text: "Older ping", ts: baseTs, senderName: "Priya" },
    { id: "n2", senderId: "c1", receiverId: "w1", text: "Latest ping", ts: baseTs + 10_000, senderName: "Priya" },
    { id: "n3", senderId: "c2", receiverId: "w1", text: "Need plumber", ts: baseTs + 20_000, senderName: "Kiran" },
  ];

  const initial = buildAllNotificationsFromMessages({ userId: "w1", messages });
  assert.equal(initial.length, 3);

  let selected = new Set<string>();
  selected = toggleNotificationSelection(selected, "n2");
  assert.deepEqual(Array.from(selected), ["n2"]);
  assert.equal(
    areAllNotificationsSelected(selected, initial.map((n) => n.id)),
    false
  );

  // Delete ONLY selected notification ("n2")
  const afterSingleDelete = applyNotificationDeletion(initial, selected);
  assert.deepEqual(
    afterSingleDelete.map((n) => n.id),
    ["n3", "n1"]
  );

  // Simulate full reload from database/messages with tombstone set containing "n2"
  const afterReload = buildAllNotificationsFromMessages({
    userId: "w1",
    messages,
    storedNotifications: [
      {
        id: "n2",
        senderId: "c1",
        senderName: "Priya",
        text: "Latest ping",
        kind: "message",
        timestamp: new Date(baseTs + 10_000),
      },
    ],
    deletedIds: selected,
  });
  assert.deepEqual(
    afterReload.map((n) => n.id),
    ["n3", "n1"],
    "Deleted notification must not be restored after reload"
  );
});

test("Select All selects every notification and deleting all permanently clears all notifications while allowing new future ones", () => {
  const baseTs = Date.UTC(2026, 11, 12, 14, 0, 0);
  const messages = [
    { id: "a1", senderId: "c1", receiverId: "w1", text: "First", ts: baseTs, senderName: "A" },
    { id: "a2", senderId: "c2", receiverId: "w1", text: "Second", ts: baseTs + 5_000, senderName: "B" },
    { id: "a3", senderId: "c1", receiverId: "w1", text: "Third", ts: baseTs + 10_000, senderName: "A" },
  ];

  const initial = buildAllNotificationsFromMessages({ userId: "w1", messages });
  const allIds = initial.map((n) => n.id);

  const selectedAll = toggleSelectAllNotifications(new Set(), allIds);
  assert.equal(areAllNotificationsSelected(selectedAll, allIds), true);
  assert.equal(selectedAll.size, 3);

  // Clicking Select All again clears selection
  const clearedSelection = toggleSelectAllNotifications(selectedAll, allIds);
  assert.equal(clearedSelection.size, 0);
  assert.equal(areAllNotificationsSelected(clearedSelection, allIds), false);

  // Delete all selected
  const remaining = applyNotificationDeletion(initial, selectedAll);
  assert.equal(remaining.length, 0);

  // Reload with tombstones -> still 0 (never restored)
  const reloadedAfterDeleteAll = buildAllNotificationsFromMessages({
    userId: "w1",
    messages,
    deletedIds: selectedAll,
  });
  assert.equal(reloadedAfterDeleteAll.length, 0);

  // Brand-new notification arrives later -> appears normally while old deleted ones stay gone
  const withNewArrival = buildAllNotificationsFromMessages({
    userId: "w1",
    messages: [
      ...messages,
      { id: "a4", senderId: "c3", receiverId: "w1", text: "Brand new job", ts: baseTs + 60_000, senderName: "C" },
    ],
    deletedIds: selectedAll,
  });
  assert.deepEqual(
    withNewArrival.map((n) => n.id),
    ["a4"]
  );
  assert.equal(deriveNotificationKind("Brand new job"), "message");
});
