export const DESIGNATED_ADMIN_EMAILS: readonly string[] = [
  "maruthianushkabonam@gmail.com",
];

export function normalizeEmail(email: string | null | undefined): string {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export function isDesignatedAdminEmail(email: string | null | undefined): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  return DESIGNATED_ADMIN_EMAILS.includes(normalized);
}

export interface AdminAccessSignals {
  supabaseHasAdminRole: boolean;
  firebaseAdminDocExists: boolean;
  firebaseEmail: string | null | undefined;
  firebaseEmailVerified: boolean;
}

/**
 * Evaluates whether an authenticated user may access the Admin Dashboard.
 * Grants access when the user has:
 * 1. An explicit server-verified Supabase `admin` role (`has_role`),
 * 2. A trusted Firestore `/admins/{uid}` marker document, or
 * 3. A verified Firebase Auth email (`email_verified === true`) matching the designated admin email.
 */
export function canAccessAdminDashboard(signals: AdminAccessSignals): boolean {
  if (signals.supabaseHasAdminRole) return true;
  if (signals.firebaseAdminDocExists) return true;
  if (signals.firebaseEmailVerified && isDesignatedAdminEmail(signals.firebaseEmail)) {
    return true;
  }
  return false;
}

export function resolvePostAuthRoute(params: {
  isAdmin: boolean;
  userRole: "worker" | "customer";
}): "/admin/dashboard" | "/worker/dashboard" | "/customer/dashboard" {
  if (params.isAdmin) return "/admin/dashboard";
  return params.userRole === "worker" ? "/worker/dashboard" : "/customer/dashboard";
}
