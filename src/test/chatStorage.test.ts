import { beforeEach, describe, expect, it } from "vitest";
import {
  clearMemoryChatCacheForTest,
  getLocalMessagesForConversation,
  getLocalMessagesForUser,
  mergeConversationMessages,
  saveLocalChatMessage,
} from "@/lib/chatStorage";
import { supabase } from "@/integrations/supabase/client";

describe("chatStorage and mock chat_messages", () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearMemoryChatCacheForTest();
  });

  it("saves and retrieves conversation messages locally and deduplicates with remote", () => {
    const saved = saveLocalChatMessage({
      id: "m1",
      senderId: "cust-1",
      receiverId: "worker-1",
      text: "Hello, are you available today?",
      timestamp: new Date("2026-12-09T10:00:00.000Z"),
    });

    const conv = getLocalMessagesForConversation("cust-1", "worker-1");
    expect(conv).toHaveLength(1);
    expect(conv[0].text).toBe("Hello, are you available today?");

    const userMsgs = getLocalMessagesForUser("cust-1");
    expect(userMsgs).toHaveLength(1);

    const merged = mergeConversationMessages(
      [
        saved,
        {
          id: "m2",
          senderId: "worker-1",
          receiverId: "cust-1",
          text: "Yes, I can come at 4 PM",
          timestamp: new Date("2026-12-09T10:01:00.000Z"),
        },
      ],
      conv
    );

    expect(merged.map((m) => m.id)).toEqual(["m1", "m2"]);
  });

  it("inserts and queries chat_messages in mockClient even when legacy snapshot lacked chat_messages", async () => {
    window.localStorage.setItem(
      "kaarmiksetu_mock_db_v1",
      JSON.stringify({ users: [], profiles: [], worker_profiles: [] })
    );

    const { error: insertErr } = await supabase.from("chat_messages").insert({
      id: "msg-legacy-1",
      sender_id: "cust-9",
      receiver_id: "worker-9",
      text: "Need a plumber",
    });

    expect(insertErr).toBeNull();

    const { data, error: selectErr } = await supabase
      .from("chat_messages")
      .select("*")
      .or(
        "and(sender_id.eq.cust-9,receiver_id.eq.worker-9),and(sender_id.eq.worker-9,receiver_id.eq.cust-9)"
      )
      .order("created_at", { ascending: true });

    expect(selectErr).toBeNull();
    expect(data).toHaveLength(1);
    expect(data?.[0].text).toBe("Need a plumber");
  });

  it("preserves senderName and senderPhone on saved messages so workers see customer name and call option", () => {
    const saved = saveLocalChatMessage({
      id: "m-sender-meta",
      senderId: "cust-anushka",
      receiverId: "worker-1",
      text: "Hi, please call me back",
      senderName: "Anushka",
      senderPhone: "9876543210",
    });

    expect(saved.senderName).toBe("Anushka");
    expect(saved.senderPhone).toBe("9876543210");

    const conv = getLocalMessagesForConversation("worker-1", "cust-anushka");
    expect(conv).toHaveLength(1);
    expect(conv[0].senderName).toBe("Anushka");
    expect(conv[0].senderPhone).toBe("9876543210");
  });
});
