import type { ChatMessage } from "@/contexts/RequestContext";

const CHAT_STORAGE_KEY = "ks.chat_messages.v1";

export interface StoredChatMessage {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  createdAt: string;
  senderName?: string;
  senderPhone?: string;
  senderAvatar?: string;
}

let memoryMessages: StoredChatMessage[] = [];

function readAllStoredMessages(): StoredChatMessage[] {
  if (typeof window === "undefined") return memoryMessages;
  try {
    const raw = window.localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return memoryMessages;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return memoryMessages;
    const valid = parsed.filter(
      (m): m is StoredChatMessage =>
        Boolean(m) &&
        typeof m.id === "string" &&
        typeof m.senderId === "string" &&
        typeof m.receiverId === "string" &&
        typeof m.text === "string" &&
        typeof m.createdAt === "string"
    );
    const byId = new Map<string, StoredChatMessage>();
    for (const m of valid) byId.set(m.id, m);
    for (const m of memoryMessages) byId.set(m.id, m);
    return Array.from(byId.values());
  } catch {
    return memoryMessages;
  }
}

function writeAllStoredMessages(messages: StoredChatMessage[]): void {
  const trimmed = messages.slice(-500);
  memoryMessages = trimmed;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Keep memoryMessages when storage quota is exceeded
  }
}

export function generateChatMessageId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function saveLocalChatMessage(msg: {
  id?: string;
  senderId: string;
  receiverId: string;
  text: string;
  timestamp?: Date;
  senderName?: string;
  senderPhone?: string;
  senderAvatar?: string;
}): ChatMessage {
  const id = msg.id || generateChatMessageId();
  const timestamp = msg.timestamp || new Date();
  const entry: StoredChatMessage = {
    id,
    senderId: msg.senderId,
    receiverId: msg.receiverId,
    text: msg.text,
    createdAt: timestamp.toISOString(),
    ...(msg.senderName ? { senderName: msg.senderName } : {}),
    ...(msg.senderPhone ? { senderPhone: msg.senderPhone } : {}),
    ...(msg.senderAvatar ? { senderAvatar: msg.senderAvatar } : {}),
  };

  const existing = readAllStoredMessages();
  if (!existing.some((m) => m.id === id)) {
    writeAllStoredMessages([...existing, entry]);
  }

  return {
    id,
    senderId: msg.senderId,
    receiverId: msg.receiverId,
    text: msg.text,
    timestamp,
    senderName: msg.senderName,
    senderPhone: msg.senderPhone,
    senderAvatar: msg.senderAvatar,
  };
}

export function getLocalMessagesForConversation(
  userId1: string,
  userId2: string
): ChatMessage[] {
  if (!userId1 || !userId2) return [];
  return readAllStoredMessages()
    .filter(
      (m) =>
        (m.senderId === userId1 && m.receiverId === userId2) ||
        (m.senderId === userId2 && m.receiverId === userId1)
    )
    .map((m) => ({
      id: m.id,
      senderId: m.senderId,
      receiverId: m.receiverId,
      text: m.text,
      timestamp: new Date(m.createdAt),
      senderName: m.senderName,
      senderPhone: m.senderPhone,
      senderAvatar: m.senderAvatar,
    }))
    .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
}

export function getLocalMessagesForUser(userId: string): ChatMessage[] {
  if (!userId) return [];
  return readAllStoredMessages()
    .filter((m) => m.senderId === userId || m.receiverId === userId)
    .map((m) => ({
      id: m.id,
      senderId: m.senderId,
      receiverId: m.receiverId,
      text: m.text,
      timestamp: new Date(m.createdAt),
      senderName: m.senderName,
      senderPhone: m.senderPhone,
      senderAvatar: m.senderAvatar,
    }))
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
}

export function mergeConversationMessages(
  remote: ChatMessage[],
  local: ChatMessage[]
): ChatMessage[] {
  const merged = new Map<string, ChatMessage>();
  for (const m of local) {
    merged.set(m.id, m);
  }
  for (const m of remote) {
    const prev = merged.get(m.id);
    merged.set(m.id, {
      ...prev,
      ...m,
      senderName: m.senderName || prev?.senderName,
      senderPhone: m.senderPhone || prev?.senderPhone,
      senderAvatar: m.senderAvatar || prev?.senderAvatar,
    });
  }
  return Array.from(merged.values()).sort(
    (a, b) => a.timestamp.getTime() - b.timestamp.getTime()
  );
}

export function clearMemoryChatCacheForTest(): void {
  memoryMessages = [];
}
