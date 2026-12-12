import { describe, it, expect } from "vitest";
import {
  extractWorkerPhoneInput,
  mapFirestoreWorkerToUser,
  mergeFirestoreWorkerIntoMap,
  resolveWorkerPhoneFromRecords,
} from "@/lib/workerPhone";
import type { User } from "@/contexts/AuthContext";

describe("workerPhone helpers", () => {
  it("normalizes +91 and 0 prefixed phones to 10-digit editable input", () => {
    expect(extractWorkerPhoneInput("+91 98765 43210")).toBe("9876543210");
    expect(extractWorkerPhoneInput("09876543210")).toBe("9876543210");
    expect(extractWorkerPhoneInput("9876543210")).toBe("9876543210");
    expect(extractWorkerPhoneInput(null)).toBe("");
  });

  it("resolves phone from private contact or public worker document", () => {
    expect(resolveWorkerPhoneFromRecords("9876543210", "9000000000")).toBe("9876543210");
    expect(resolveWorkerPhoneFromRecords("", "9876543210")).toBe("9876543210");
    expect(resolveWorkerPhoneFromRecords("   ", "   ")).toBeUndefined();
  });

  it("maps Firestore worker doc phone into customer-facing User object", () => {
    const worker = mapFirestoreWorkerToUser("g-worker-1", {
      uid: "g-worker-1",
      name: "Kiran Patel",
      role: "worker",
      skill: "Carpenter",
      location: "Pune",
      experience: 4,
      status: "available",
      phone: "9876543210",
      profileCompleted: true,
    });

    expect(worker).not.toBeNull();
    expect(worker?.phone).toBe("9876543210");
    expect(worker?.skill).toBe("Carpenter");
  });

  it("enriches existing map entry missing phone when Firestore worker has phone", () => {
    const map = new Map<string, User>();
    map.set("g-1", {
      id: "g-1",
      name: "Kiran Patel",
      email: "",
      role: "worker",
      status: "available",
      profileCompleted: true,
    });

    mergeFirestoreWorkerIntoMap(map, "g-1", {
      uid: "g-1",
      name: "Kiran Patel",
      role: "worker",
      phone: "9876543210",
      profileCompleted: true,
    });

    expect(map.get("g-1")?.phone).toBe("9876543210");
  });
});
