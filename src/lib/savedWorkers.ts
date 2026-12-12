import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";

const STORAGE_PREFIX = "ks.saved_workers.";

function getStorageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`;
}

function readLocalSavedIds(userId: string): string[] {
  if (typeof window === "undefined" || !userId) return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.filter((v): v is string => typeof v === "string" && v.length > 0)));
  } catch {
    return [];
  }
}

function writeLocalSavedIds(userId: string, ids: string[]): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    const unique = Array.from(new Set(ids.filter(Boolean)));
    window.localStorage.setItem(getStorageKey(userId), JSON.stringify(unique));
  } catch {
    // ignore storage quota errors
  }
}

export async function getSavedWorkerIds(userId: string): Promise<string[]> {
  if (!userId) return [];
  const localIds = readLocalSavedIds(userId);
  const merged = new Set<string>(localIds);

  try {
    const { data, error } = await supabase
      .from("saved_workers")
      .select("worker_id")
      .eq("customer_id", userId);

    if (!error && Array.isArray(data)) {
      for (const row of data as Array<{ worker_id?: unknown }>) {
        if (typeof row.worker_id === "string" && row.worker_id) {
          merged.add(row.worker_id);
        }
      }
    }
  } catch {
    // Keep local saved list if remote query fails
  }

  const result = Array.from(merged);
  if (result.length !== localIds.length) {
    writeLocalSavedIds(userId, result);
  }
  return result;
}

export async function isWorkerSaved(userId: string, workerId: string): Promise<boolean> {
  if (!userId || !workerId) return false;
  const ids = await getSavedWorkerIds(userId);
  return ids.includes(workerId);
}

export async function toggleSavedWorker(userId: string, workerId: string): Promise<boolean> {
  if (!userId || !workerId) return false;

  const currentIds = await getSavedWorkerIds(userId);
  const currentlySaved = currentIds.includes(workerId);
  const nextSaved = !currentlySaved;

  const updatedIds = nextSaved
    ? [...currentIds, workerId]
    : currentIds.filter((id) => id !== workerId);

  writeLocalSavedIds(userId, updatedIds);

  try {
    if (!isSupabaseConfigured) {
      if (nextSaved) {
        const { data: existing } = await supabase
          .from("saved_workers")
          .select("id")
          .eq("customer_id", userId)
          .eq("worker_id", workerId)
          .maybeSingle();
        if (!existing) {
          await supabase.from("saved_workers").insert({
            customer_id: userId,
            worker_id: workerId,
          });
        }
      } else {
        await supabase
          .from("saved_workers")
          .delete()
          .eq("customer_id", userId)
          .eq("worker_id", workerId);
      }
    } else {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.id === userId) {
        await (supabase as unknown as { rpc: (fn: string, args: Record<string, unknown>) => Promise<unknown> }).rpc(
          "toggle_saved_worker",
          { _worker_id: workerId }
        );
      }
    }
  } catch {
    // Local persistence already updated cleanly
  }

  return nextSaved;
}
