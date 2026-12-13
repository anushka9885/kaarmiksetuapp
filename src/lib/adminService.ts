import { doc, getDoc } from "firebase/firestore";
import { supabase } from "@/integrations/supabase/client";
import { auth, db } from "@/lib/firebase";
import { canAccessAdminDashboard } from "@/lib/adminAuth";

export async function checkCurrentUserIsAdmin(userId: string | null | undefined): Promise<boolean> {
  if (!userId) return false;

  let supabaseHasAdminRole = false;
  try {
    const { data, error } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (!error && data === true) {
      supabaseHasAdminRole = true;
    }
  } catch {
    supabaseHasAdminRole = false;
  }

  let firebaseAdminDocExists = false;
  let firebaseEmail: string | null = null;
  let firebaseEmailVerified = false;

  const fbUser = auth.currentUser;
  if (fbUser && fbUser.uid === userId) {
    firebaseEmail = fbUser.email;
    firebaseEmailVerified = Boolean(fbUser.emailVerified);

    try {
      const adminSnap = await getDoc(doc(db, "admins", fbUser.uid));
      firebaseAdminDocExists = adminSnap.exists();
    } catch {
      firebaseAdminDocExists = false;
    }
  }

  return canAccessAdminDashboard({
    supabaseHasAdminRole,
    firebaseAdminDocExists,
    firebaseEmail,
    firebaseEmailVerified,
  });
}
