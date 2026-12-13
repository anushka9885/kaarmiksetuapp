import test from "node:test";
import assert from "node:assert/strict";
import {
  canAccessAdminDashboard,
  isDesignatedAdminEmail,
  normalizeEmail,
  resolvePostAuthRoute,
} from "../src/lib/adminAuth";

test("normalizeEmail trims whitespace and lowercases safely", () => {
  assert.equal(normalizeEmail("  MaruthiAnushkaBonam@GMAIL.com "), "maruthianushkabonam@gmail.com");
  assert.equal(normalizeEmail(null), "");
  assert.equal(normalizeEmail(undefined), "");
});

test("isDesignatedAdminEmail allows only maruthianushkabonam@gmail.com case-insensitively", () => {
  assert.equal(isDesignatedAdminEmail("maruthianushkabonam@gmail.com"), true);
  assert.equal(isDesignatedAdminEmail("  MARUTHIANUSHKABONAM@GMAIL.COM  "), true);
});

test("isDesignatedAdminEmail rejects worker account anushka2cse1.gdg@gmail.com and other non-admin emails", () => {
  assert.equal(isDesignatedAdminEmail("anushka2cse1.gdg@gmail.com"), false);
  assert.equal(isDesignatedAdminEmail("not-maruthianushkabonam@gmail.com"), false);
  assert.equal(isDesignatedAdminEmail("maruthianushkabonam@gmail.com.evil.com"), false);
  assert.equal(isDesignatedAdminEmail("customer@example.com"), false);
  assert.equal(isDesignatedAdminEmail(""), false);
  assert.equal(isDesignatedAdminEmail(null), false);
});

test("canAccessAdminDashboard denies worker anushka2cse1.gdg@gmail.com even when email is verified", () => {
  assert.equal(
    canAccessAdminDashboard({
      supabaseHasAdminRole: false,
      firebaseAdminDocExists: false,
      firebaseEmail: "anushka2cse1.gdg@gmail.com",
      firebaseEmailVerified: true,
    }),
    false
  );
});

test("canAccessAdminDashboard grants access for verified designated Firebase admin", () => {
  assert.equal(
    canAccessAdminDashboard({
      supabaseHasAdminRole: false,
      firebaseAdminDocExists: false,
      firebaseEmail: "maruthianushkabonam@gmail.com",
      firebaseEmailVerified: true,
    }),
    true
  );
});

test("canAccessAdminDashboard blocks unverified Firebase email spoofing attempt", () => {
  assert.equal(
    canAccessAdminDashboard({
      supabaseHasAdminRole: false,
      firebaseAdminDocExists: false,
      firebaseEmail: "maruthianushkabonam@gmail.com",
      firebaseEmailVerified: false,
    }),
    false
  );
});

test("canAccessAdminDashboard grants access when server RBAC or Firestore admins doc exists", () => {
  assert.equal(
    canAccessAdminDashboard({
      supabaseHasAdminRole: true,
      firebaseAdminDocExists: false,
      firebaseEmail: null,
      firebaseEmailVerified: false,
    }),
    true
  );

  assert.equal(
    canAccessAdminDashboard({
      supabaseHasAdminRole: false,
      firebaseAdminDocExists: true,
      firebaseEmail: "other@example.com",
      firebaseEmailVerified: false,
    }),
    true
  );
});

test("canAccessAdminDashboard denies regular verified non-admin user", () => {
  assert.equal(
    canAccessAdminDashboard({
      supabaseHasAdminRole: false,
      firebaseAdminDocExists: false,
      firebaseEmail: "worker@example.com",
      firebaseEmailVerified: true,
    }),
    false
  );
});

test("resolvePostAuthRoute routes non-admin worker to worker dashboard and admin to admin dashboard", () => {
  assert.equal(resolvePostAuthRoute({ isAdmin: true, userRole: "customer" }), "/admin/dashboard");
  assert.equal(resolvePostAuthRoute({ isAdmin: true, userRole: "worker" }), "/admin/dashboard");
  assert.equal(resolvePostAuthRoute({ isAdmin: false, userRole: "worker" }), "/worker/dashboard");
  assert.equal(resolvePostAuthRoute({ isAdmin: false, userRole: "customer" }), "/customer/dashboard");
});
