import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from "firebase/firestore";
import { auth, db, handleFirestoreError, OperationType } from "@/lib/firebase";
import type { ChatMessage } from "@/contexts/RequestContext";
import { getLocalMessagesForUser, mergeConversationMessages } from "@/lib/chatStorage";
import { supabase } from "@/integrations/supabase/client";

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export function isValidFirestoreId(id: string): boolean {
  return typeof id === "string" && id.length >= 1 && id.length <= 128 && VALID_ID_REGEX.test(id);
}

export function buildFirestoreMessagePayload(input: {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  senderName?: string;
  senderPhone?: string;
  senderAvatar?: string;
}): Record<string, unknown> | null {
  const cleanText = input.text.trim().slice(0, 2000);
  if (
    !cleanText ||
    !isValidFirestoreId(input.id) ||
    !isValidFirestoreId(input.senderId) ||
    !isValidFirestoreId(input.receiverId) ||
    input.senderId === input.receiverId
  ) {
    return null;
  }

  const payload: Record<string, unknown> = {
    id: input.id,
    senderId: input.senderId,
    receiverId: input.receiverId,
    text: cleanText,
    createdAt: serverTimestamp(),
  };

  const cleanName = (input.senderName || "").trim().slice(0, 100);
  if (cleanName) payload.senderName = cleanName;

  const cleanPhone = (input.senderPhone || "").trim().slice(0, 20);
  if (cleanPhone) payload.senderPhone = cleanPhone;

  const cleanAvatar = (input.senderAvatar || "").trim().slice(0, 500);
  if (cleanAvatar) payload.senderAvatar = cleanAvatar;

  return payload;
}

function parseTimestamp(value: unknown): Date {
  if (value instanceof Timestamp) return value.toDate();
  if (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof (value as { toDate: () => Date }).toDate === "function"
  ) {
    return (value as { toDate: () => Date }).toDate();
  }
  if (typeof value === "string" || typeof value === "number") {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

function mapFirestoreDocToChatMessage(docId: string, data: Record<string, unknown>): ChatMessage {
  return {
    id: typeof data.id === "string" && data.id ? data.id : docId,
    senderId: String(data.senderId || ""),
    receiverId: String(data.receiverId || ""),
    text: String(data.text || ""),
    timestamp: parseTimestamp(data.createdAt),
    senderName: typeof data.senderName === "string" ? data.senderName : undefined,
    senderPhone: typeof data.senderPhone === "string" ? data.senderPhone : undefined,
    senderAvatar: typeof data.senderAvatar === "string" ? data.senderAvatar : undefined,
  };
}

export async function saveFirestoreMessage(input: {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  senderName?: string;
  senderPhone?: string;
  senderAvatar?: string;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== input.senderId) return;

  const payload = buildFirestoreMessagePayload(input);
  if (!payload) return;

  const path = `messages/${input.id}`;
  try {
    await setDoc(doc(db, "messages", input.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchFirestoreMessagesForUser(userId: string): Promise<ChatMessage[]> {
  if (!userId || auth.currentUser?.uid !== userId) return [];

  const path = "messages";
  try {
    const [sentSnap, receivedSnap] = await Promise.all([
      getDocs(query(collection(db, path), where("senderId", "==", userId), limit(100))),
      getDocs(query(collection(db, path), where("receiverId", "==", userId), limit(100))),
    ]);

    const byId = new Map<string, ChatMessage>();
    sentSnap.forEach((d) => {
      byId.set(d.id, mapFirestoreDocToChatMessage(d.id, d.data() as Record<string, unknown>));
    });
    receivedSnap.forEach((d) => {
      byId.set(d.id, mapFirestoreDocToChatMessage(d.id, d.data() as Record<string, unknown>));
    });

    return Array.from(byId.values()).sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeFirestoreMessagesForUser(
  userId: string,
  onMessagesChanged: () => void
): () => void {
  if (!userId || auth.currentUser?.uid !== userId) {
    return () => {};
  }

  const path = "messages";
  const qSent = query(collection(db, path), where("senderId", "==", userId), limit(100));
  const qReceived = query(collection(db, path), where("receiverId", "==", userId), limit(100));

  const unsubSent = onSnapshot(
    qSent,
    () => onMessagesChanged(),
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
  const unsubReceived = onSnapshot(
    qReceived,
    () => onMessagesChanged(),
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );

  return () => {
    unsubSent();
    unsubReceived();
  };
}

export async function fetchAllMessagesForUser(userId: string): Promise<ChatMessage[]> {
  if (!userId) return [];

  const localMsgs = getLocalMessagesForUser(userId);
  let supabaseMsgs: ChatMessage[] = [];
  let firestoreMsgs: ChatMessage[] = [];

  try {
    const { data, error } = await supabase
      .from("chat_messages")
      .select("*")
      .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
      .order("created_at", { ascending: false });

    if (!error && Array.isArray(data)) {
      supabaseMsgs = (data as Array<Record<string, unknown>>).map((m) => ({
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

  if (auth.currentUser?.uid === userId) {
    firestoreMsgs = await fetchFirestoreMessagesForUser(userId);
  }

  const combinedRemote = mergeConversationMessages(firestoreMsgs, supabaseMsgs);
  return mergeConversationMessages(combinedRemote, localMsgs).sort(
    (a, b) => b.timestamp.getTime() - a.timestamp.getTime()
  );
}
