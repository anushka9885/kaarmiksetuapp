import { beforeEach, describe, expect, it } from "vitest";
import {
  addWorkHistoryEntry,
  getWorkHistory,
  getWorkerDirectCompletionCount,
  getWorkerDirectReviews,
  rateWorkHistoryEntry,
} from "@/lib/workHistory";

describe("workHistory", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("adds a completed work entry and shows it in customer history", () => {
    const entry = addWorkHistoryEntry("cust-1", {
      id: "worker-1",
      name: "P Satyanarayana",
      skill: "Mason",
      location: "Velicheru",
      phone: "9999999999",
    });

    const list = getWorkHistory("cust-1");
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe(entry.id);
    expect(list[0].workerName).toBe("P Satyanarayana");
    expect(list[0].workType).toBe("Mason");
    expect(getWorkerDirectCompletionCount("worker-1")).toBe(1);
  });

  it("supports rehiring (multiple completed sessions) and rating entries", () => {
    const first = addWorkHistoryEntry("cust-1", {
      id: "worker-1",
      name: "P Satyanarayana",
      skill: "Mason",
      location: "Velicheru",
    });
    const second = addWorkHistoryEntry("cust-1", {
      id: "worker-1",
      name: "P Satyanarayana",
      skill: "Mason",
      location: "Velicheru",
    });

    rateWorkHistoryEntry("cust-1", first.id, 5, "Great masonry work");

    const history = getWorkHistory("cust-1");
    expect(history).toHaveLength(2);
    expect(getWorkerDirectCompletionCount("worker-1")).toBe(2);

    const rated = history.find((h) => h.id === first.id);
    const unrated = history.find((h) => h.id === second.id);
    expect(rated?.rating).toBe(5);
    expect(rated?.review).toBe("Great masonry work");
    expect(unrated?.rating).toBeUndefined();

    expect(getWorkerDirectReviews("worker-1")).toEqual([
      { rating: 5, review: "Great masonry work" },
    ]);
  });
});
