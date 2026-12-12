import { beforeEach, describe, expect, it } from "vitest";
import {
  getRecentContacts,
  recordCallHistory,
  recordMessageHistory,
} from "@/lib/recentContacts";
import type { User } from "@/contexts/AuthContext";

const WORKERS: User[] = [
  {
    id: "w1",
    name: "Rajesh Kumar",
    email: "rajesh@example.com",
    role: "worker",
    skill: "Plumber",
    phone: "9876543210",
    location: "Mumbai",
    status: "available",
  },
  {
    id: "w2",
    name: "Suresh Yadav",
    email: "suresh@example.com",
    role: "worker",
    skill: "Electrician",
    phone: "9876543211",
    location: "Delhi",
    status: "available",
  },
  {
    id: "w3",
    name: "Ramesh Verma",
    email: "ramesh@example.com",
    role: "worker",
    skill: "Carpenter",
    phone: "9876543212",
    location: "Bengaluru",
    status: "busy",
  },
];

describe("recentContacts", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns empty when there is no call or message history", async () => {
    const contacts = await getRecentContacts("cust-1", WORKERS);
    expect(contacts).toEqual([]);
  });

  it("includes only workers with call or message history and excludes uncontacted workers", async () => {
    recordCallHistory("cust-1", { id: "w1", name: "Rajesh Kumar", phone: "9876543210" });
    recordMessageHistory("cust-1", "w2", "Can you come tomorrow?");

    const contacts = await getRecentContacts("cust-1", WORKERS);
    const ids = contacts.map((c) => c.id);

    expect(ids).toContain("w1");
    expect(ids).toContain("w2");
    expect(ids).not.toContain("w3");

    const calledContact = contacts.find((c) => c.id === "w1");
    expect(calledContact?.hasCall).toBe(true);
    expect(calledContact?.hasMessage).toBe(false);

    const messagedContact = contacts.find((c) => c.id === "w2");
    expect(messagedContact?.hasCall).toBe(false);
    expect(messagedContact?.hasMessage).toBe(true);
    expect(messagedContact?.lastMessageText).toBe("Can you come tomorrow?");
  });

  it("isolates recent contacts per customer", async () => {
    recordCallHistory("cust-a", { id: "w1", name: "Rajesh Kumar" });
    recordMessageHistory("cust-b", "w3", "Need carpenter");

    const contactsA = await getRecentContacts("cust-a", WORKERS);
    const contactsB = await getRecentContacts("cust-b", WORKERS);

    expect(contactsA.map((c) => c.id)).toEqual(["w1"]);
    expect(contactsB.map((c) => c.id)).toEqual(["w3"]);
  });
});
