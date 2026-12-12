import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { normalizeIndianMobile, validateIndianMobile } from "@/lib/phoneValidation";
import { toast } from "sonner";

/**
 * Checks whether a worker is connected to a customer via an accepted or in-progress request.
 */
export function isConnectedForCall(requestStatus?: string | null): boolean {
  return requestStatus === "accepted" || requestStatus === "in_progress";
}

/**
 * Sanitizes and formats a phone number for tel: link.
 */
export function formatTelLink(phone?: string | null): string | null {
  if (!phone) return null;
  const normalized = normalizeIndianMobile(phone);
  if (normalized) {
    return `tel:${normalized}`;
  }
  const cleaned = phone.replace(/[^0-9+]/g, "");
  return cleaned ? `tel:${cleaned}` : null;
}

/**
 * Initiates opening the device phone dialer with customer phone prefilled.
 * Handles desktop/mobile fallback gracefully.
 */
export function initiateCustomerCall(phone?: string | null, customerName: string = "Customer") {
  if (!phone) {
    toast.error("Customer phone number is not available. Please ask the customer to update their profile.");
    return false;
  }

  const telLink = formatTelLink(phone);
  if (!telLink) {
    toast.error("Customer phone number is invalid. Please ask the customer to update their profile.");
    return false;
  }

  // Detect mobile device
  const isMobile = /Android|iPhone|iPad|iPod|Windows Phone|webOS|BlackBerry/i.test(navigator.userAgent);

  if (isMobile) {
    // Open tel: URI directly on mobile device
    window.location.href = telLink;
  } else {
    // Desktop browser fallback: try window.open or inform user
    try {
      window.location.href = telLink;
    } catch {
      // Fallback
    }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(phone).then(
        () => toast.info(`Dialing ${customerName} (${phone}). Number copied to clipboard.`),
        () => toast.info(`Customer number: ${phone}`)
      );
    } else {
      toast.info(`Customer number: ${phone}`);
    }
  }

  return true;
}

/**
 * Fetches phone numbers for connected customers for a given worker.
 * Strictly verifies that the worker and customer have an accepted or in-progress request
 * before returning phone data to ensure privacy.
 */
export async function fetchConnectedCustomerPhones(
  workerId: string,
  customerIds: string[]
): Promise<Record<string, string>> {
  if (!workerId || !customerIds.length) return {};

  const uniqueIds = [...new Set(customerIds.filter(Boolean))];
  if (!uniqueIds.length) return {};

  // 1. Verify connection: Only fetch for customers with accepted/in_progress requests with this worker
  const { data: requests, error: requestsError } = await supabase
    .from("job_requests")
    .select("customer_id, status")
    .eq("worker_id", workerId)
    .in("customer_id", uniqueIds);

  if (requestsError) {
    console.error("[customerPhone] Failed to verify accepted customer requests:", requestsError);
    return {};
  }

  const authorizedCustomerIds = new Set(
    (requests || [])
      .filter((r) => isConnectedForCall(r.status))
      .map((r) => r.customer_id)
  );

  if (authorizedCustomerIds.size === 0) return {};

  const phoneMap: Record<string, string> = {};
  const authorizedList = Array.from(authorizedCustomerIds);

  const rpcClient = supabase as unknown as {
    rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: string | null; error: { message?: string } | null }>;
    from: (table: string) => {
      select: (cols: string) => {
        in: (col: string, vals: string[]) => Promise<{ data: Array<{ user_id?: string; phone?: string | null }> | null; error: { message?: string } | null }>;
      };
    };
  };

  // 2. Fetch phone numbers via secure RPC (checks worker auth & request state)
  for (const cid of authorizedList) {
    try {
      const { data: rpcPhone, error } = await rpcClient.rpc("get_connected_customer_phone", {
        _customer_id: cid,
      });
      if (!error && rpcPhone) {
        const norm = normalizeIndianMobile(rpcPhone) || rpcPhone;
        phoneMap[cid] = norm;
      } else if (error) {
        console.error("[customerPhone] Connected customer phone lookup failed:", error);
      }
    } catch (error) {
      console.error("[customerPhone] Connected customer phone lookup could not reach the server:", error);
    }
  }

  // Fallback to the RLS-protected profile query if the RPC or view is unavailable.
  const remainingIds = authorizedList.filter((cid) => !phoneMap[cid]);
  if (remainingIds.length > 0 && !isSupabaseConfigured) {
    try {
      const { data: viewData, error: viewError } = await rpcClient
        .from("connected_customer_profiles")
        .select("user_id, phone")
        .in("user_id", remainingIds);

      if (viewError) {
        console.error("[customerPhone] Connected customer profile view lookup failed:", viewError);
      }

      (viewData || []).forEach((p) => {
        if (p.user_id && p.phone) {
          const norm = normalizeIndianMobile(p.phone) || p.phone;
          phoneMap[p.user_id] = norm;
        }
      });
    } catch (error) {
      console.error("[customerPhone] Connected customer profile view could not be reached:", error);
    }

    const stillRemaining = remainingIds.filter((cid) => !phoneMap[cid]);
    if (stillRemaining.length > 0) {
      try {
        const { data: profiles, error: profilesError } = await supabase
          .from("profiles")
          .select("user_id, phone")
          .in("user_id", stillRemaining);

        if (profilesError) {
          console.error("[customerPhone] Connected customer profile lookup failed:", profilesError);
        }

        (profiles || []).forEach((p: { user_id?: string; phone?: string | null }) => {
          if (p.user_id && p.phone) {
            const norm = normalizeIndianMobile(p.phone) || p.phone;
            phoneMap[p.user_id] = norm;
          }
        });
      } catch (error) {
        console.error("[customerPhone] Connected customer profile lookup could not reach the server:", error);
      }
    }
  }

  return phoneMap;
}

/**
 * Fetches the customer phone for a specific accepted/in-progress request ID.
 */
export async function fetchCustomerPhoneForRequest(requestId: string): Promise<string | null> {
  if (!requestId) return null;

  try {
    const rpcClient = supabase as unknown as {
      rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: string | null; error: { message?: string } | null }>;
    };
    const { data: rpcPhone, error } = await rpcClient.rpc("get_customer_phone_for_request", {
      _request_id: requestId,
    });
    if (!error && rpcPhone) {
      return normalizeIndianMobile(rpcPhone) || rpcPhone;
    }
    if (error) {
      console.error("[customerPhone] Request customer phone lookup failed:", error);
    }
  } catch (error) {
    console.error("[customerPhone] Request customer phone lookup could not reach the server:", error);
  }

  // Fallback: check job_requests -> profiles
  try {
    const { data: req, error: requestError } = await supabase
      .from("job_requests")
      .select("customer_id, status")
      .eq("id", requestId)
      .maybeSingle();

    if (requestError) {
      console.error("[customerPhone] Failed to verify the accepted request:", requestError);
      return null;
    }

    if (req && isConnectedForCall(req.status) && req.customer_id) {
      const { data: prof, error: profileError } = await supabase
        .from("profiles")
        .select("phone")
        .eq("user_id", req.customer_id)
        .maybeSingle();

      if (profileError) {
        console.error("[customerPhone] Request customer profile lookup failed:", profileError);
      }

      if (prof?.phone) {
        return normalizeIndianMobile(prof.phone) || prof.phone;
      }
    }
  } catch (error) {
    console.error("[customerPhone] Request customer profile lookup could not reach the server:", error);
  }

  return null;
}

/**
 * Resolves a customer's phone number on demand using multi-tier fallback:
 * 1. Request-specific RPC
 * 2. Connected customer phone RPC / view
 * 3. Direct profiles query
 */
export async function resolveCustomerPhone(
  workerId: string,
  customerId: string,
  requestId?: string
): Promise<string | null> {
  if (!workerId || !customerId) return null;

  if (requestId) {
    const phone = await fetchCustomerPhoneForRequest(requestId);
    if (phone) return phone;
  }

  const phoneMap = await fetchConnectedCustomerPhones(workerId, [customerId]);
  return phoneMap[customerId] || null;
}

