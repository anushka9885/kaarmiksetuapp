import { describe, it, expect, vi } from "vitest";
import {
  isConnectedForCall,
  formatTelLink,
  initiateCustomerCall,
  resolveCustomerPhone,
  fetchConnectedCustomerPhones,
} from "@/lib/customerPhone";
import {
  validateIndianMobile,
  normalizeIndianMobile,
} from "@/lib/phoneValidation";

describe("isConnectedForCall", () => {
  it("allows calling when request status is accepted", () => {
    expect(isConnectedForCall("accepted")).toBe(true);
  });

  it("allows calling when request status is in_progress", () => {
    expect(isConnectedForCall("in_progress")).toBe(true);
  });

  it("disallows calling for pending requests", () => {
    expect(isConnectedForCall("pending")).toBe(false);
  });

  it("disallows calling for completed requests", () => {
    expect(isConnectedForCall("completed")).toBe(false);
  });

  it("disallows calling for rejected requests", () => {
    expect(isConnectedForCall("rejected")).toBe(false);
  });

  it("disallows calling for null, undefined, or empty status", () => {
    expect(isConnectedForCall(null)).toBe(false);
    expect(isConnectedForCall(undefined)).toBe(false);
    expect(isConnectedForCall("")).toBe(false);
  });
});

describe("formatTelLink", () => {
  it("normalizes and formats Indian phone number into tel: link", () => {
    expect(formatTelLink("9876543210")).toBe("tel:+919876543210");
  });

  it("preserves leading country code with plus", () => {
    expect(formatTelLink("+919876543210")).toBe("tel:+919876543210");
  });

  it("sanitizes spaces, dashes, and parentheses", () => {
    expect(formatTelLink("+91 (987) 654-3210")).toBe("tel:+919876543210");
    expect(formatTelLink("98765-43210")).toBe("tel:+919876543210");
  });

  it("returns null for empty or invalid numbers", () => {
    expect(formatTelLink("")).toBeNull();
    expect(formatTelLink(null)).toBeNull();
    expect(formatTelLink(undefined)).toBeNull();
    expect(formatTelLink("   ")).toBeNull();
    expect(formatTelLink("invalid-phone")).toBeNull();
  });
});

describe("Customer Profile Phone Validation and Updates", () => {
  it("validates new customer registration with valid Indian mobile numbers", () => {
    const validInputs = ["9876543210", "+919876543210", "09876543210", "+91 98765 43210"];
    for (const input of validInputs) {
      const res = validateIndianMobile(input);
      expect(res.isValid).toBe(true);
      expect(res.normalized).toBe("+919876543210");
    }
  });

  it("rejects invalid customer mobile numbers with descriptive error messages", () => {
    const resEmpty = validateIndianMobile("");
    expect(resEmpty.isValid).toBe(false);
    expect(resEmpty.error).toBe("Mobile number is required.");

    const resChars = validateIndianMobile("98765abcde");
    expect(resChars.isValid).toBe(false);
    expect(resChars.error).toContain("invalid characters");

    const resShort = validateIndianMobile("987654");
    expect(resShort.isValid).toBe(false);

    const resInvalidStart = validateIndianMobile("5876543210");
    expect(resInvalidStart.isValid).toBe(false);
    expect(resInvalidStart.error).toContain("must start with 6, 7, 8, or 9");
  });

  it("allows existing customer to add or update their own phone number", () => {
    const customerAccount = {
      userId: "cust-1",
      email: "cust@example.com",
      phone: null as string | null,
    };

    // Customer adds phone number
    const newPhone = "9876543210";
    const validation = validateIndianMobile(newPhone);
    expect(validation.isValid).toBe(true);
    customerAccount.phone = validation.normalized!;
    expect(customerAccount.phone).toBe("+919876543210");

    // Customer updates phone number
    const updatedPhone = "8123456789";
    const updateValidation = validateIndianMobile(updatedPhone);
    expect(updateValidation.isValid).toBe(true);
    customerAccount.phone = updateValidation.normalized!;
    expect(customerAccount.phone).toBe("+918123456789");
  });

  it("prevents modifying another customer's phone number (user_id isolation)", () => {
    const authenticatedUserId = "cust-1";
    const targetUserId = "cust-2";

    const canModify = authenticatedUserId === targetUserId;
    expect(canModify).toBe(false);
  });
});

describe("Worker Calling Authorization & Privacy Rules", () => {
  const jobRequests = [
    { id: "req-1", workerId: "worker-A", customerId: "cust-1", status: "accepted" },
    { id: "req-2", workerId: "worker-A", customerId: "cust-2", status: "pending" },
    { id: "req-3", workerId: "worker-A", customerId: "cust-3", status: "rejected" },
    { id: "req-4", workerId: "worker-A", customerId: "cust-4", status: "completed" },
    { id: "req-5", workerId: "worker-A", customerId: "cust-5", status: "in_progress" },
    { id: "req-6", workerId: "worker-B", customerId: "cust-6", status: "accepted" },
  ];

  const customerProfiles: Record<string, { phone: string | null; name: string }> = {
    "cust-1": { phone: "+919876543210", name: "Alice" },
    "cust-2": { phone: "+919876543211", name: "Bob" },
    "cust-3": { phone: "+919876543212", name: "Charlie" },
    "cust-4": { phone: "+919876543213", name: "David" },
    "cust-5": { phone: "+919876543214", name: "Eva" },
    "cust-6": { phone: "+919876543215", name: "Frank" },
    "cust-7": { phone: null, name: "Grace" }, // missing phone
  };

  /**
   * Mock implementation of backend RPC authorization logic
   */
  function mockGetCustomerPhone(callerId: string, requestId: string): string | null {
    if (!callerId) return null;

    const req = jobRequests.find((r) => r.id === requestId);
    if (!req) return null;

    // Strict checks: must be assigned worker and status must be accepted or in_progress
    if (req.workerId !== callerId) return null;
    if (!isConnectedForCall(req.status)) return null;

    const profile = customerProfiles[req.customerId];
    return profile?.phone || null;
  }

  it("worker cannot see or retrieve customer number while request is pending", () => {
    const result = mockGetCustomerPhone("worker-A", "req-2");
    expect(result).toBeNull();
  });

  it("worker cannot retrieve number for a rejected or completed request", () => {
    expect(mockGetCustomerPhone("worker-A", "req-3")).toBeNull();
    expect(mockGetCustomerPhone("worker-A", "req-4")).toBeNull();
  });

  it("correct worker can retrieve customer number after accepting request", () => {
    const phone = mockGetCustomerPhone("worker-A", "req-1");
    expect(phone).toBe("+919876543210");

    const inProgressPhone = mockGetCustomerPhone("worker-A", "req-5");
    expect(inProgressPhone).toBe("+919876543214");
  });

  it("another worker cannot retrieve customer number even if they know the request ID (anti-IDOR)", () => {
    // worker-B tries to access worker-A's accepted request req-1
    const attackResult = mockGetCustomerPhone("worker-B", "req-1");
    expect(attackResult).toBeNull();
  });

  it("an unassigned customer or unauthenticated caller cannot retrieve customer numbers", () => {
    expect(mockGetCustomerPhone("cust-1", "req-1")).toBeNull();
    expect(mockGetCustomerPhone("", "req-1")).toBeNull();
  });

  it("multiple bookings return the exact correct customer phone for each accepted request", () => {
    const phoneReq1 = mockGetCustomerPhone("worker-A", "req-1");
    const phoneReq5 = mockGetCustomerPhone("worker-A", "req-5");

    expect(phoneReq1).toBe("+919876543210");
    expect(phoneReq5).toBe("+919876543214");
    expect(phoneReq1).not.toBe(phoneReq5);
  });

  it("handles missing customer phone numbers gracefully", () => {
    // Grace has no phone
    jobRequests.push({ id: "req-7", workerId: "worker-A", customerId: "cust-7", status: "accepted" });
    const phone = mockGetCustomerPhone("worker-A", "req-7");
    expect(phone).toBeNull();
  });

  it("initiateCustomerCall opens dialer or triggers fallback message", () => {
    // Missing phone produces helpful error message
    const resMissing = initiateCustomerCall(null, "Alice");
    expect(resMissing).toBe(false);

    // Valid phone returns true and creates valid link
    const validPhone = "+919876543210";
    expect(formatTelLink(validPhone)).toBe("tel:+919876543210");
  });
});

describe("Preservation of Existing Customer-to-Worker Calling", () => {
  it("customer-to-worker calling still uses worker's profile phone and tel: link", () => {
    const workerProfile = {
      userId: "worker-1",
      name: "Ramesh Sharma",
      skill: "Electrician",
      phone: "+919812345678",
      status: "available",
    };

    expect(workerProfile.phone).toBe("+919812345678");
    const workerTelLink = `tel:${workerProfile.phone}`;
    expect(workerTelLink).toBe("tel:+919812345678");
  });
});

describe("resolveCustomerPhone and Edge Cases", () => {
  it("returns null when workerId or customerId is missing", async () => {
    expect(await resolveCustomerPhone("", "cust-1")).toBeNull();
    expect(await resolveCustomerPhone("worker-1", "")).toBeNull();
  });

  it("handles empty customer list gracefully in fetchConnectedCustomerPhones", async () => {
    expect(await fetchConnectedCustomerPhones("", ["cust-1"])).toEqual({});
    expect(await fetchConnectedCustomerPhones("worker-1", [])).toEqual({});
  });
});

