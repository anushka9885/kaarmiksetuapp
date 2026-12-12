const KEY = "kaamsetu:recently-viewed";

export interface RecentWorker {
  id: string;
  name: string;
  skill?: string;
  location?: string;
  avatar?: string;
  viewedAt: number;
}

export function addRecentlyViewed(w: Omit<RecentWorker, "viewedAt">) {
  try {
    const list = getRecentlyViewed().filter(r => r.id !== w.id);
    list.unshift({ ...w, viewedAt: Date.now() });
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 5)));
  } catch {
    // ignore
  }
}

export function getRecentlyViewed(): RecentWorker[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
