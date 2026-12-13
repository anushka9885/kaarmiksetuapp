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
  writeBatch,
} from "firebase/firestore";
import { auth, db, handleFirestoreError, OperationType } from "@/lib/firebase";
import { isValidFirestoreId } from "@/lib/firestoreMessages";
import {
  deriveNotificationKind,
  type NotificationKind,
  type UserNotificationItem,
} from "@/lib/notificationModel";
import { formatMessagePreview } from "@/lib/workStatusEvents";

const DELETED_NOTIFICATIONS_PREFIX = "ks.deleted_notifications.";

function getDeletedStorageKey(userId: string): string {
  return `${DELETED_NOTIFICATIONS_PREFIX}${userId}`;
}

function logFirestoreFailure(
  error: unknown,
  operationType: OperationType,
  path: string
): void {
  try {
    handleFirestoreError(error, operationType, path);
  } catch {
    // Error already logged in structured format by handleFirestoreError.
    // Keep dashboard responsive and preserve local persistence fallback.
  }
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
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

export function getLocalDeletedNotificationIds(userId: string): Set<string> {
  if (!userId || typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(getDeletedStorageKey(userId));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(
      parsed.filter((item): item is string => typeof item === "string" && item.length > 0)
    );
  } catch {
    return new Set();
  }
}

export function addLocalDeletedNotificationIds(
  userId: string,
  ids: readonly string[]
): Set<string> {
  const merged = getLocalDeletedNotificationIds(userId);
  for (const id of ids) {
    if (id) merged.add(id);
  }
  if (userId && typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        getDeletedStorageKey(userId),
        JSON.stringify(Array.from(merged))
      );
    } catch {
      // Ignore storage quota errors
    }
  }
  return merged;
}

export async function saveFirestoreNotificationForRecipient(input: {
  id: string;
  receiverId: string;
  senderId: string;
  senderName?: string;
  text: string;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== input.senderId) return;

  const cleanText = formatMessagePreview(input.text).slice(0, 2000);
  const cleanSenderName = (input.senderName || "User").trim().slice(0, 100) || "User";
  const kind: NotificationKind = deriveNotificationKind(input.text);

  if (
    !cleanText ||
    !isValidFirestoreId(input.id) ||
    !isValidFirestoreId(input.receiverId) ||
    !isValidFirestoreId(input.senderId) ||
    input.receiverId === input.senderId
  ) {
    return;
  }

  const path = `users/${input.receiverId}/notifications/${input.id}`;
  try {
    await setDoc(doc(db, "users", input.receiverId, "notifications", input.id), {
      id: input.id,
      userId: input.receiverId,
      senderId: input.senderId,
      senderName: cleanSenderName,
      text: cleanText,
      kind,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    logFirestoreFailure(error, OperationType.CREATE, path);
  }
}

export async function fetchFirestoreNotifications(
  userId: string
): Promise<UserNotificationItem[]> {
  if (!userId || auth.currentUser?.uid !== userId || !isValidFirestoreId(userId)) {
    return [];
  }

  const path = `users/${userId}/notifications`;
  try {
    const snap = await getDocs(
      query(
        collection(db, "users", userId, "notifications"),
        where("userId", "==", userId),
        limit(200)
      )
    );

    const items: UserNotificationItem[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      const text = String(data.text || "");
      const rawKind = data.kind;
      const kind: NotificationKind =
        rawKind === "completed" || rawKind === "rated" || rawKind === "message"
          ? rawKind
          : deriveNotificationKind(text);

      items.push({
        id: typeof data.id === "string" && data.id ? data.id : docSnap.id,
        senderId: String(data.senderId || ""),
        senderName: String(data.senderName || "User"),
        text,
        kind,
        timestamp: parseTimestamp(data.createdAt),
      });
    });

    return items.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  } catch (error) {
    logFirestoreFailure(error, OperationType.LIST, path);
    return [];
  }
}

export async function fetchFirestoreDeletedNotificationIds(
  userId: string
): Promise<Set<string>> {
  const localDeleted = getLocalDeletedNotificationIds(userId);
  if (!userId || auth.currentUser?.uid !== userId || !isValidFirestoreId(userId)) {
    return localDeleted;
  }

  const path = `users/${userId}/deletedNotifications`;
  try {
    const snap = await getDocs(
      query(
        collection(db, "users", userId, "deletedNotifications"),
        where("userId", "==", userId),
        limit(500)
      )
    );

    const remoteIds: string[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      const id = typeof data.id === "string" && data.id ? data.id : docSnap.id;
      if (id) remoteIds.push(id);
    });

    if (remoteIds.length > 0) {
      return addLocalDeletedNotificationIds(userId, remoteIds);
    }
    return localDeleted;
  } catch (error) {
    logFirestoreFailure(error, OperationType.LIST, path);
    return localDeleted;
  }
}

export async function permanentlyDeleteNotifications(
  userId: string,
  notificationIds: readonly string[]
): Promise<{ deletedIds: Set<string>; syncedToDatabase: boolean }> {
  const uniqueIds = Array.from(new Set(notificationIds.filter((id) => Boolean(id))));
  const updatedLocal = addLocalDeletedNotificationIds(userId, uniqueIds);

  if (
    uniqueIds.length === 0 ||
    !userId ||
    auth.currentUser?.uid !== userId ||
    !isValidFirestoreId(userId)
  ) {
    return { deletedIds: updatedLocal, syncedToDatabase: false };
  }

  const validFirestoreIds = uniqueIds.filter((id) => isValidFirestoreId(id));
  if (validFirestoreIds.length === 0) {
    return { deletedIds: updatedLocal, syncedToDatabase: false };
  }

  const chunkSize = 200; // 2 writes per ID (delete notification + create tombstone) <= 500 batch limit
  let syncedToDatabase = true;

  for (let i = 0; i < validFirestoreIds.length; i += chunkSize) {
    const chunk = validFirestoreIds.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const id of chunk) {
      batch.delete(doc(db, "users", userId, "notifications", id));
      batch.set(doc(db, "users", userId, "deletedNotifications", id), {
        id,
        userId,
        deletedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      syncedToDatabase = false;
      logFirestoreFailure(
        error,
        OperationType.DELETE,
        `users/${userId}/notifications`
      );
      break;
    }
  }

  return { deletedIds: updatedLocal, syncedToDatabase };
}

export function subscribeFirestoreNotificationsForUser(
  userId: string,
  onChanged: () => void
): () => void {
  if (!userId || auth.currentUser?.uid !== userId || !isValidFirestoreId(userId)) {
    return () => {};
  }

  const notificationsPath = `users/${userId}/notifications`;
  const deletedPath = `users/${userId}/deletedNotifications`;

  const unsubNotifications = onSnapshot(
    query(
      collection(db, "users", userId, "notifications"),
      where("userId", "==", userId),
      limit(200)
    ),
    () => onChanged(),
    (error) => logFirestoreFailure(error, OperationType.LIST, notificationsPath)
  );

  const unsubDeleted = onSnapshot(
    query(
      collection(db, "users", userId, "deletedNotifications"),
      where("userId", "==", userId),
      limit(500)
    ),
    () => onChanged(),
    (error) => logFirestoreFailure(error, OperationType.LIST, deletedPath)
  );

  return () => {
    unsubNotifications();
    unsubDeleted();
  };
}
