import { describe, it, expect, beforeEach } from "vitest";
import {
  createMockSupabaseClient,
  listLocalGoogleAccounts,
  syncFirebaseUserToMockDb,
} from "@/integrations/supabase/mockClient";

describe("Google & Firebase Auth local bridge", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("syncs a Firebase Google customer user into local session and profiles", async () => {
    syncFirebaseUserToMockDb({
      uid: "firebase-uid-cust-1",
      name: "Priya Nair",
      email: "priya.nair@gmail.com",
      role: "customer",
      avatar: "https://example.com/avatar.png",
    });

    const client = createMockSupabaseClient();
    const { data: sessionData } = await client.auth.getSession();
    expect(sessionData.session?.user.id).toBe("firebase-uid-cust-1");
    expect(sessionData.session?.user.email).toBe("priya.nair@gmail.com");

    const { data: profile } = await client
      .from("profiles")
      .select("*")
      .eq("user_id", "firebase-uid-cust-1")
      .single();

    expect((profile as Record<string, unknown>)?.role).toBe("customer");
    expect((profile as Record<string, unknown>)?.name).toBe("Priya Nair");
  });

  it("syncs a Firebase Google worker user and creates worker_profiles", async () => {
    syncFirebaseUserToMockDb({
      uid: "firebase-uid-work-1",
      name: "Arjun Sharma",
      email: "arjun.worker@gmail.com",
      role: "worker",
      status: "available",
      profileCompleted: false,
    });

    const client = createMockSupabaseClient();
    const { data: workerProfile } = await client
      .from("worker_profiles")
      .select("*")
      .eq("user_id", "firebase-uid-work-1")
      .single();

    expect((workerProfile as Record<string, unknown>)?.status).toBe("available");
    expect((workerProfile as Record<string, unknown>)?.profile_completed).toBe(false);
  });

  it("creates a new worker account with worker_profiles row via mock signInWithOAuth", async () => {
    const client = createMockSupabaseClient();
    const result = await client.auth.signInWithOAuth({
      provider: "google",
      options: {
        data: {
          email: "arjun.oauth@gmail.com",
          name: "Arjun OAuth",
          role: "worker",
        },
      },
    });

    expect(result.error).toBeNull();
    const accounts = listLocalGoogleAccounts();
    expect(accounts.some((a) => a.email === "arjun.oauth@gmail.com" && a.provider === "google")).toBe(true);
  });
});
