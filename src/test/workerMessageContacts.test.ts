import { describe, it, expect } from "vitest";
import {
  buildWorkerContactsFromData,
  buildWorkerRecentMessagesFromData,
  isPlaceholderCustomerName,
  resolvePreferredCustomerName,
} from "@/lib/workerMessageContacts";
import {
  buildFirestoreMessagePayload,
  isValidFirestoreId,
} from "@/lib/firestoreMessages";

describe("workerMessageContacts", () => {
  it("recognizes placeholder customer names cleanly", () => {
    expect(isPlaceholderCustomerName(undefined)).toBe(true);
    expect(isPlaceholderCustomerName("")).toBe(true);
    expect(isPlaceholderCustomerName("Customer")).toBe(true);
    expect(isPlaceholderCustomerName("Unknown")).toBe(true);
    expect(isPlaceholderCustomerName("Anushka Sharma")).toBe(false);
  });

  it("preserves real names over placeholders", () => {
    expect(resolvePreferredCustomerName("Anushka Sharma", "Customer")).toBe("Anushka Sharma");
    expect(resolvePreferredCustomerName("Customer", "Anushka Sharma")).toBe("Anushka Sharma");
    expect(resolvePreferredCustomerName(undefined, undefined)).toBe("Customer");
  });

  it("builds worker chat contacts with real customer name and phone", () => {
    const contacts = buildWorkerContactsFromData({
      workerId: "worker-1",
      messages: [
        {
          id: "m1",
          senderId: "cust-1",
          receiverId: "worker-1",
          text: "Need a plumber",
          ts: 1700000001000,
          senderName: "Anushka Sharma",
          senderPhone: "+919876543210",
        },
        {
          id: "m2",
          senderId: "worker-1",
          receiverId: "cust-1",
          text: "On my way",
          ts: 1700000002000,
          senderName: "Rajesh Kumar",
        },
      ],
    });

    expect(contacts).toHaveLength(1);
    expect(contacts[0].name).toBe("Anushka Sharma");
    expect(contacts[0].phone).toBe("+919876543210");
    expect(contacts[0].lastMessage).toBe("On my way");
  });

  it("builds recent message list enriching latest message with earlier metadata", () => {
    const recent = buildWorkerRecentMessagesFromData({
      messages: [
        {
          id: "m1",
          senderId: "cust-1",
          receiverId: "worker-1",
          text: "First msg",
          ts: 1700000001000,
          senderName: "Anushka Sharma",
          senderPhone: "+919876543210",
        },
        {
          id: "m2",
          senderId: "cust-1",
          receiverId: "worker-1",
          text: "Follow up",
          ts: 1700000005000,
        },
      ],
    });

    expect(recent).toHaveLength(1);
    expect(recent[0].senderName).toBe("Anushka Sharma");
    expect(recent[0].senderPhone).toBe("+919876543210");
    expect(recent[0].text).toBe("Follow up");
  });
});

describe("firestoreMessages payload & ID validation", () => {
  it("validates Firestore IDs per security rules", () => {
    expect(isValidFirestoreId("msg-123_ABC")).toBe(true);
    expect(isValidFirestoreId("")).toBe(false);
    expect(isValidFirestoreId("bad/id")).toBe(false);
    expect(isValidFirestoreId("a".repeat(129))).toBe(false);
  });

  it("builds valid Firestore message payload omitting empty optional fields", () => {
    const payload = buildFirestoreMessagePayload({
      id: "msg-1",
      senderId: "cust-1",
      receiverId: "worker-1",
      text: "  Hello Rajesh  ",
      senderName: "   ",
      senderPhone: "+919876543210",
    });

    expect(payload).not.toBeNull();
    expect(payload?.text).toBe("Hello Rajesh");
    expect("senderName" in (payload || {})).toBe(false);
    expect(payload?.senderPhone).toBe("+919876543210");
  });

  it("rejects self-messages and blank text", () => {
    expect(
      buildFirestoreMessagePayload({
        id: "msg-1",
        senderId: "u1",
        receiverId: "u1",
        text: "Hi",
      })
    ).toBeNull();
    expect(
      buildFirestoreMessagePayload({
        id: "msg-1",
        senderId: "u1",
        receiverId: "u2",
        text: "   ",
      })
    ).toBeNull();
  });
});
