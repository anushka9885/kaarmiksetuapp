import test from "node:test";
import assert from "node:assert/strict";
import {
  buildWorkerContactsFromData,
  buildWorkerRecentMessagesFromData,
  isPlaceholderCustomerName,
  resolvePreferredCustomerName,
} from "../src/lib/workerMessageContacts";

test("isPlaceholderCustomerName identifies empty and generic placeholders", () => {
  assert.equal(isPlaceholderCustomerName(undefined), true);
  assert.equal(isPlaceholderCustomerName(""), true);
  assert.equal(isPlaceholderCustomerName("   "), true);
  assert.equal(isPlaceholderCustomerName("Customer"), true);
  assert.equal(isPlaceholderCustomerName("Unknown"), true);
  assert.equal(isPlaceholderCustomerName("Anushka Sharma"), false);
});

test("resolvePreferredCustomerName never lets placeholders overwrite a real name", () => {
  assert.equal(resolvePreferredCustomerName("Anushka Sharma", "Customer"), "Anushka Sharma");
  assert.equal(resolvePreferredCustomerName("Customer", "Anushka Sharma"), "Anushka Sharma");
  assert.equal(resolvePreferredCustomerName(undefined, "Rahul Mehta"), "Rahul Mehta");
  assert.equal(resolvePreferredCustomerName(undefined, ""), "Customer");
});

test("buildWorkerContactsFromData displays customer name and phone from incoming messages", () => {
  const contacts = buildWorkerContactsFromData({
    workerId: "worker-1",
    messages: [
      {
        id: "m1",
        senderId: "cust-1",
        receiverId: "worker-1",
        text: "Need a plumber today",
        ts: 1700000001000,
        senderName: "Anushka Sharma",
        senderPhone: "+919876543210",
      },
      {
        id: "m2",
        senderId: "worker-1",
        receiverId: "cust-1",
        text: "Sure, I can come at 4 PM",
        ts: 1700000002000,
        senderName: "Rajesh Kumar",
      },
    ],
  });

  assert.equal(contacts.length, 1);
  assert.equal(contacts[0].id, "cust-1");
  assert.equal(contacts[0].name, "Anushka Sharma");
  assert.equal(contacts[0].phone, "+919876543210");
  assert.equal(contacts[0].lastMessage, "Sure, I can come at 4 PM");
});

test("buildWorkerContactsFromData enriches initial nameless thread from profiles or older messages", () => {
  const contacts = buildWorkerContactsFromData({
    workerId: "worker-1",
    initialUserId: "cust-2",
    messages: [
      {
        id: "m1",
        senderId: "cust-2",
        receiverId: "worker-1",
        text: "Hello",
        ts: 1700000001000,
        senderName: "Priya Nair",
      },
      {
        id: "m2",
        senderId: "cust-2",
        receiverId: "worker-1",
        text: "Are you free?",
        ts: 1700000005000,
      },
    ],
    connectedProfiles: [
      { user_id: "cust-2", name: "Customer", phone: "+919988776655" },
    ],
  });

  assert.equal(contacts.length, 1);
  assert.equal(contacts[0].name, "Priya Nair");
  assert.equal(contacts[0].phone, "+919988776655");
  assert.equal(contacts[0].lastMessage, "Are you free?");
});

test("buildWorkerRecentMessagesFromData scans all messages so latest preview keeps customer name and phone", () => {
  const recent = buildWorkerRecentMessagesFromData({
    messages: [
      {
        id: "m1",
        senderId: "cust-1",
        receiverId: "worker-1",
        text: "Hi, I am Anushka",
        ts: 1700000001000,
        senderName: "Anushka Sharma",
        senderPhone: "+919876543210",
      },
      {
        id: "m2",
        senderId: "cust-1",
        receiverId: "worker-1",
        text: "Please call me back",
        ts: 1700000009000,
      },
    ],
  });

  assert.equal(recent.length, 1);
  assert.equal(recent[0].senderId, "cust-1");
  assert.equal(recent[0].senderName, "Anushka Sharma");
  assert.equal(recent[0].senderPhone, "+919876543210");
  assert.equal(recent[0].text, "Please call me back");
});
