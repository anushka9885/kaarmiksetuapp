import test from "node:test";
import assert from "node:assert/strict";
import {
  extractWorkerPhoneInput,
  mapFirestoreWorkerToUser,
  mergeFirestoreWorkerIntoMap,
  resolveWorkerPhoneFromRecords,
} from "../src/lib/workerPhone";
import type { User } from "../src/contexts/AuthContext";

test("extractWorkerPhoneInput strips country code and formatting to 10 digits", () => {
  assert.equal(extractWorkerPhoneInput("+91 98765 43210"), "9876543210");
  assert.equal(extractWorkerPhoneInput("09876543210"), "9876543210");
  assert.equal(extractWorkerPhoneInput("9876543210"), "9876543210");
  assert.equal(extractWorkerPhoneInput(""), "");
  assert.equal(extractWorkerPhoneInput(undefined), "");
});

test("resolveWorkerPhoneFromRecords prefers private phone and falls back to public worker doc phone", () => {
  assert.equal(resolveWorkerPhoneFromRecords(" 9876543210 ", "9123456789"), "9876543210");
  assert.equal(resolveWorkerPhoneFromRecords("   ", "9123456789"), "9123456789");
  assert.equal(resolveWorkerPhoneFromRecords(undefined, undefined), undefined);
});

test("mapFirestoreWorkerToUser preserves worker phone number from Firestore user doc", () => {
  const mapped = mapFirestoreWorkerToUser("google-worker-1", {
    uid: "google-worker-1",
    name: "Ramesh Kumar",
    role: "worker",
    skill: "Plumber",
    location: "Hyderabad",
    experience: 5,
    status: "available",
    phone: " 9876543210 ",
    profileCompleted: true,
  });

  assert.ok(mapped);
  assert.equal(mapped.id, "google-worker-1");
  assert.equal(mapped.name, "Ramesh Kumar");
  assert.equal(mapped.phone, "9876543210");
  assert.equal(mapped.profileCompleted, true);
});

test("mergeFirestoreWorkerIntoMap adds Firestore worker with phone and enriches existing phone-less entry", () => {
  const map = new Map<string, User>();
  map.set("w-1", {
    id: "w-1",
    name: "Ramesh Kumar",
    email: "",
    role: "worker",
    status: "available",
    profileCompleted: true,
  });

  mergeFirestoreWorkerIntoMap(map, "w-1", {
    uid: "w-1",
    name: "Ramesh Kumar",
    role: "worker",
    phone: "9876543210",
    profileCompleted: true,
  });

  mergeFirestoreWorkerIntoMap(map, "w-2", {
    uid: "w-2",
    name: "Suresh Yadav",
    role: "worker",
    phone: "9123456780",
    skill: "Electrician",
    profileCompleted: true,
  });

  assert.equal(map.get("w-1")?.phone, "9876543210");
  assert.equal(map.get("w-2")?.phone, "9123456780");
  assert.equal(map.get("w-2")?.skill, "Electrician");
});
