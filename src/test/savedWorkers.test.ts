import { beforeEach, describe, expect, it } from "vitest";
import { getSavedWorkerIds, isWorkerSaved, toggleSavedWorker } from "@/lib/savedWorkers";

describe("savedWorkers", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("saves a worker on first toggle even without a supabase session and removes on second toggle", async () => {
    const customerId = "firebase-cust-1";
    const workerId = "firebase-worker-1";

    expect(await isWorkerSaved(customerId, workerId)).toBe(false);

    const savedFirst = await toggleSavedWorker(customerId, workerId);
    expect(savedFirst).toBe(true);
    expect(await isWorkerSaved(customerId, workerId)).toBe(true);
    expect(await getSavedWorkerIds(customerId)).toEqual([workerId]);

    const savedSecond = await toggleSavedWorker(customerId, workerId);
    expect(savedSecond).toBe(false);
    expect(await isWorkerSaved(customerId, workerId)).toBe(false);
    expect(await getSavedWorkerIds(customerId)).toEqual([]);
  });

  it("isolates liked workers per customer", async () => {
    await toggleSavedWorker("cust-a", "worker-1");
    await toggleSavedWorker("cust-b", "worker-2");

    expect(await getSavedWorkerIds("cust-a")).toEqual(["worker-1"]);
    expect(await getSavedWorkerIds("cust-b")).toEqual(["worker-2"]);
  });
});
