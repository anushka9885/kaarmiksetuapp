import React, { createContext, useContext, useCallback } from "react";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import {
  generateChatMessageId,
  getLocalMessagesForConversation,
  mergeConversationMessages,
  saveLocalChatMessage,
} from "@/lib/chatStorage";
import {
  fetchFirestoreMessagesForUser,
  saveFirestoreMessage,
} from "@/lib/firestoreMessages";
import { saveFirestoreNotificationForRecipient } from "@/lib/notifications";
import { auth } from "@/lib/firebase";

export type RequestStatus = "pending" | "accepted" | "in_progress" | "rejected" | "completed";

export interface JobRequest {
  id: string;
  customerId: string;
  customerName: string;
  workerId: string;
  workerName: string;
  workType: string;
  location: string;
  message: string;
  status: RequestStatus;
  createdAt: Date;
  updatedAt: Date;
  rating?: number;
  review?: string;
  scheduledDate?: string | null;
  scheduledTime?: string | null;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  timestamp: Date;
  senderName?: string;
  senderPhone?: string;
  senderAvatar?: string;
}

interface RequestContextType {
  sendRequest: (req: Omit<JobRequest, "id" | "createdAt" | "updatedAt" | "status">) => Promise<void>;
  acceptRequest: (id: string) => Promise<void>;
  rejectRequest: (id: string) => Promise<void>;
  startRequest: (id: string) => Promise<void>;
  completeRequest: (id: string) => Promise<void>;
  rateRequest: (id: string, rating: number, review: string) => Promise<void>;
  sendMessage: (msg: Omit<ChatMessage, "id" | "timestamp">) => Promise<void>;
  getMessagesForConversation: (userId1: string, userId2: string) => Promise<ChatMessage[]>;
  getRequestsForUser: (userId: string, role: "worker" | "customer") => Promise<JobRequest[]>;
}

const RequestContext = createContext<RequestContextType | undefined>(undefined);

export function RequestProvider({ children }: { children: React.ReactNode }) {
  const sendRequest = useCallback(async (req: Omit<JobRequest, "id" | "createdAt" | "updatedAt" | "status">) => {
    const { error } = await supabase.from("job_requests").insert({
      customer_id: req.customerId,
      worker_id: req.workerId,
      work_type: req.workType,
      location: req.location,
      message: req.message,
      status: "pending",
      scheduled_date: req.scheduledDate || null,
      scheduled_time: req.scheduledTime || null,
    } as never);

    if (error) throw error;
  }, []);

  const rpcClient = supabase as unknown as {
    rpc: (fn: string, args: Record<string, unknown>) => Promise<{ error: Error | null }>;
  };

  const acceptRequest = useCallback(async (id: string) => {
    const { error } = await rpcClient.rpc("worker_accept_request", { _request_id: id });
    if (error) throw error;
  }, [rpcClient]);

  const rejectRequest = useCallback(async (id: string) => {
    const { error } = await rpcClient.rpc("worker_reject_request", { _request_id: id });
    if (error) throw error;
  }, [rpcClient]);

  const startRequest = useCallback(async (id: string) => {
    const { error } = await rpcClient.rpc("worker_start_request", { _request_id: id });
    if (error) throw error;
  }, [rpcClient]);

  const completeRequest = useCallback(async (id: string) => {
    const { error } = await rpcClient.rpc("customer_complete_request", { _request_id: id });
    if (error) throw error;
  }, [rpcClient]);

  const rateRequest = useCallback(async (id: string, rating: number, review: string) => {
    const { error } = await rpcClient.rpc("customer_rate_request", {
      _request_id: id,
      _rating: rating,
      _review: review || null,
    });
    if (error) throw error;
  }, [rpcClient]);

  const sendMessage = useCallback(async (msg: Omit<ChatMessage, "id" | "timestamp">) => {
    const id = generateChatMessageId();
    const timestamp = new Date();

    saveLocalChatMessage({
      id,
      senderId: msg.senderId,
      receiverId: msg.receiverId,
      text: msg.text,
      timestamp,
      senderName: msg.senderName,
      senderPhone: msg.senderPhone,
      senderAvatar: msg.senderAvatar,
    });

    if (auth.currentUser?.uid === msg.senderId) {
      await saveFirestoreMessage({
        id,
        senderId: msg.senderId,
        receiverId: msg.receiverId,
        text: msg.text,
        senderName: msg.senderName,
        senderPhone: msg.senderPhone,
        senderAvatar: msg.senderAvatar,
      });
      await saveFirestoreNotificationForRecipient({
        id,
        receiverId: msg.receiverId,
        senderId: msg.senderId,
        senderName: msg.senderName,
        text: msg.text,
      });
    }

    try {
      const insertPayload: Record<string, unknown> = {
        id,
        sender_id: msg.senderId,
        receiver_id: msg.receiverId,
        text: msg.text,
        created_at: timestamp.toISOString(),
      };
      if (!isSupabaseConfigured) {
        if (msg.senderName) insertPayload.sender_name = msg.senderName;
        if (msg.senderPhone) insertPayload.sender_phone = msg.senderPhone;
        if (msg.senderAvatar) insertPayload.sender_avatar = msg.senderAvatar;
      }
      const { error } = await supabase.from("chat_messages").insert(insertPayload as never);
      if (error) {
        console.warn("Remote chat insert failed, kept in local chat storage:", error.message);
      }
    } catch (err) {
      console.warn("Remote chat insert threw, kept in local chat storage:", err);
    }
  }, []);

  const getMessagesForConversation = useCallback(async (userId1: string, userId2: string): Promise<ChatMessage[]> => {
    const localMsgs = getLocalMessagesForConversation(userId1, userId2);
    let remoteMsgs: ChatMessage[] = [];
    let firestoreMsgs: ChatMessage[] = [];

    try {
      const { data, error } = await supabase
        .from("chat_messages")
        .select("*")
        .or(`and(sender_id.eq.${userId1},receiver_id.eq.${userId2}),and(sender_id.eq.${userId2},receiver_id.eq.${userId1})`)
        .order("created_at", { ascending: true });

      if (!error && data) {
        remoteMsgs = (data as Array<Record<string, unknown>>).map(m => ({
          id: String(m.id || ""),
          senderId: String(m.sender_id || ""),
          receiverId: String(m.receiver_id || ""),
          text: String(m.text || ""),
          timestamp: new Date(String(m.created_at || "")),
          senderName: typeof m.sender_name === "string" ? m.sender_name : undefined,
          senderPhone: typeof m.sender_phone === "string" ? m.sender_phone : undefined,
          senderAvatar: typeof m.sender_avatar === "string" ? m.sender_avatar : undefined,
        }));
      }
    } catch {
      // fallback to local + Firestore
    }

    const activeUid = auth.currentUser?.uid;
    if (activeUid && (activeUid === userId1 || activeUid === userId2)) {
      const allFirestore = await fetchFirestoreMessagesForUser(activeUid);
      firestoreMsgs = allFirestore.filter(
        (m) =>
          (m.senderId === userId1 && m.receiverId === userId2) ||
          (m.senderId === userId2 && m.receiverId === userId1)
      );
    }

    const combinedRemote = mergeConversationMessages(firestoreMsgs, remoteMsgs);
    return mergeConversationMessages(combinedRemote, localMsgs);
  }, []);

  const getRequestsForUser = useCallback(async (userId: string, role: "worker" | "customer"): Promise<JobRequest[]> => {
    const column = role === "worker" ? "worker_id" : "customer_id";
    const { data } = await supabase
      .from("job_requests")
      .select("*")
      .eq(column, userId)
      .order("created_at", { ascending: false });

    if (!data) return [];

    const userIds = [...new Set(data.flatMap(r => [r.customer_id, r.worker_id]))];
    const { data: profiles } = await supabase
      .from("profiles_public")
      .select("user_id, name")
      .in("user_id", userIds);

    const nameMap = new Map<string, string>((profiles || []).map((p: { user_id: string; name: string }) => [p.user_id, p.name]));

    return data.map(r => {
      const extra = r as unknown as { scheduled_date?: string | null; scheduled_time?: string | null };
      return {
        id: r.id,
        customerId: r.customer_id,
        customerName: nameMap.get(r.customer_id) || "Customer",
        workerId: r.worker_id,
        workerName: nameMap.get(r.worker_id) || "Worker",
        workType: r.work_type,
        location: r.location,
        message: r.message || "",
        status: r.status as RequestStatus,
        createdAt: new Date(r.created_at),
        updatedAt: new Date(r.updated_at),
        rating: r.rating || undefined,
        review: r.review || undefined,
        scheduledDate: extra.scheduled_date || null,
        scheduledTime: extra.scheduled_time || null,
      };
    });
  }, []);

  return (
    <RequestContext.Provider value={{
      sendRequest, acceptRequest, rejectRequest, startRequest, completeRequest,
      rateRequest, sendMessage, getMessagesForConversation, getRequestsForUser,
    }}>
      {children}
    </RequestContext.Provider>
  );
}

export function useRequests() {
  const ctx = useContext(RequestContext);
  if (!ctx) throw new Error("useRequests must be used within RequestProvider");
  return ctx;
}
