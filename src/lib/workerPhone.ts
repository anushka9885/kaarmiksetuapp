import type { User, WorkerStatus } from "@/contexts/AuthContext";

/**
 * Extracts an editable 10-digit mobile number for the Worker Profile phone input.
 * Strips country prefix (+91 / 91 / 0) when present so existing saved numbers
 * prefill cleanly without triggering 10-digit validation errors.
 */
export function extractWorkerPhoneInput(phone?: string | null): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits.slice(0, 10);
}

/**
 * Resolves a worker's trimmed phone number from private contact and/or public doc.
 */
export function resolveWorkerPhoneFromRecords(
  privatePhone?: unknown,
  publicDocPhone?: unknown
): string | undefined {
  const priv = typeof privatePhone === "string" && privatePhone.trim() ? privatePhone.trim() : undefined;
  const pub = typeof publicDocPhone === "string" && publicDocPhone.trim() ? publicDocPhone.trim() : undefined;
  return priv || pub;
}

/**
 * Maps a Firestore `/users/{uid}` worker document into the app's `User` object,
 * preserving the worker's public service contact phone for customer calling.
 */
export function mapFirestoreWorkerToUser(
  docId: string,
  data: Record<string, unknown>
): User | null {
  const uid = String(data.uid || docId || "").trim();
  if (!uid) return null;

  const phone =
    typeof data.phone === "string" && data.phone.trim()
      ? data.phone.trim()
      : undefined;

  return {
    id: uid,
    name: typeof data.name === "string" && data.name.trim() ? data.name.trim() : "Worker",
    email: "",
    role: "worker",
    avatar: typeof data.avatarUrl === "string" && data.avatarUrl.trim() ? data.avatarUrl.trim() : undefined,
    phone,
    skill: typeof data.skill === "string" && data.skill.trim() ? data.skill.trim() : undefined,
    location: typeof data.location === "string" && data.location.trim() ? data.location.trim() : undefined,
    experience: typeof data.experience === "number" ? data.experience : undefined,
    description: typeof data.description === "string" && data.description.trim() ? data.description.trim() : undefined,
    status: (data.status as WorkerStatus | undefined) || "available",
    profileCompleted: Boolean(data.profileCompleted),
  };
}

/**
 * Merges a Firestore worker record into a worker directory map keyed by user ID,
 * enriching an existing entry's missing phone if Firestore provides one.
 */
export function mergeFirestoreWorkerIntoMap(
  workersById: Map<string, User>,
  docId: string,
  data: Record<string, unknown>
): void {
  const mapped = mapFirestoreWorkerToUser(docId, data);
  if (!mapped) return;

  const existing = workersById.get(mapped.id);
  if (!existing) {
    workersById.set(mapped.id, mapped);
    return;
  }

  if (!existing.phone && mapped.phone) {
    existing.phone = mapped.phone;
  }
  if (!existing.avatar && mapped.avatar) {
    existing.avatar = mapped.avatar;
  }
  if (!existing.skill && mapped.skill) {
    existing.skill = mapped.skill;
  }
  if (!existing.location && mapped.location) {
    existing.location = mapped.location;
  }
}
