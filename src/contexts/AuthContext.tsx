import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { supabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import { syncFirebaseUserToMockDb } from "@/integrations/supabase/mockClient";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { auth, db, googleProvider, handleFirestoreError, OperationType } from "@/lib/firebase";
import { mergeFirestoreWorkerIntoMap, resolveWorkerPhoneFromRecords } from "@/lib/workerPhone";

export type UserRole = "worker" | "customer";
export type WorkerStatus = "available" | "busy" | "offline";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  skill?: string;
  location?: string;
  experience?: number;
  description?: string;
  status?: WorkerStatus;
  phone?: string;
  profileCompleted?: boolean;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  loading: boolean;
  selectedRole: UserRole | null;
  setSelectedRole: (role: UserRole | null) => void;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string, phone?: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: Partial<User>) => Promise<void>;
  setWorkerStatus: (status: WorkerStatus) => Promise<void>;
  getAllWorkers: () => Promise<User[]>;
  resetPassword: (email: string) => Promise<void>;
}

const SELECTED_ROLE_KEY = "kaarmiksetu_selected_role";
const PENDING_OAUTH_ROLE_KEY = "kaarmiksetu_pending_oauth_role";

function readStoredRole(storage: Storage, key: string): UserRole | null {
  try {
    const val = storage.getItem(key);
    return val === "worker" || val === "customer" ? val : null;
  } catch {
    return null;
  }
}

function writeStoredRole(storage: Storage, key: string, role: UserRole | null): void {
  try {
    if (role) storage.setItem(key, role);
    else storage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

function truncateString(value: string, max: number): string {
  return value.trim().slice(0, max);
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function resolveFirebaseUserProfile(
  firebaseUser: FirebaseUser,
  overrideRole?: UserRole | null
): Promise<User> {
  const userPath = `users/${firebaseUser.uid}`;
  const privatePath = `users/${firebaseUser.uid}/private/contact`;
  const userRef = doc(db, "users", firebaseUser.uid);
  const privateRef = doc(db, "users", firebaseUser.uid, "private", "contact");

  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const pendingRole =
    typeof window !== "undefined" ? readStoredRole(window.localStorage, PENDING_OAUTH_ROLE_KEY) : null;
  const fallbackName = truncateString(
    firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "User",
    100
  ) || "User";
  const safeEmail = truncateString(firebaseUser.email || "", 254);

  if (!userSnap.exists()) {
    const role: UserRole = overrideRole || pendingRole || "customer";
    const batch = writeBatch(db);

    const profileDoc: Record<string, unknown> = {
      uid: firebaseUser.uid,
      name: fallbackName,
      role,
      profileCompleted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (firebaseUser.photoURL && firebaseUser.photoURL.length <= 500) {
      profileDoc.avatarUrl = firebaseUser.photoURL;
    }
    if (role === "worker") {
      profileDoc.status = "available";
    }

    batch.set(userRef, profileDoc);
    batch.set(privateRef, {
      uid: firebaseUser.uid,
      email: safeEmail || `${firebaseUser.uid}@google.local`,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }

    if (typeof window !== "undefined" && pendingRole) {
      writeStoredRole(window.localStorage, PENDING_OAUTH_ROLE_KEY, null);
    }

    if (!isSupabaseConfigured) {
      syncFirebaseUserToMockDb({
        uid: firebaseUser.uid,
        name: fallbackName,
        email: safeEmail,
        role,
        avatar: firebaseUser.photoURL || null,
        status: role === "worker" ? "available" : null,
        profileCompleted: false,
      });
    }

    return {
      id: firebaseUser.uid,
      name: fallbackName,
      email: safeEmail,
      role,
      avatar: firebaseUser.photoURL || undefined,
      status: role === "worker" ? "available" : undefined,
      profileCompleted: false,
    };
  }

  const data = userSnap.data() as Record<string, unknown>;
  let privateData: Record<string, unknown> | null = null;
  try {
    const privateSnap = await getDoc(privateRef);
    if (privateSnap.exists()) {
      privateData = privateSnap.data() as Record<string, unknown>;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, privatePath);
  }

  if (typeof window !== "undefined" && pendingRole) {
    writeStoredRole(window.localStorage, PENDING_OAUTH_ROLE_KEY, null);
  }

  const resolvedPhone = resolveWorkerPhoneFromRecords(privateData?.phone, data.phone);
  const role: UserRole = data.role === "worker" ? "worker" : "customer";
  const profileCompleted = Boolean(data.profileCompleted);

  if (
    role === "worker" &&
    profileCompleted &&
    resolvedPhone &&
    (typeof data.phone !== "string" || data.phone.trim() !== resolvedPhone)
  ) {
    try {
      await updateDoc(userRef, {
        phone: truncateString(resolvedPhone, 20),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn("Could not sync worker phone onto directory profile:", err);
    }
  }

  const resolvedUser: User = {
    id: firebaseUser.uid,
    name: typeof data.name === "string" && data.name ? data.name : fallbackName,
    email:
      (typeof privateData?.email === "string" && privateData.email) ||
      safeEmail,
    role,
    avatar:
      (typeof data.avatarUrl === "string" && data.avatarUrl) ||
      firebaseUser.photoURL ||
      undefined,
    phone: resolvedPhone,
    skill: typeof data.skill === "string" ? data.skill : undefined,
    location: typeof data.location === "string" ? data.location : undefined,
    experience: typeof data.experience === "number" ? data.experience : undefined,
    description: typeof data.description === "string" ? data.description : undefined,
    status: (data.status as WorkerStatus | undefined) || undefined,
    profileCompleted,
  };

  if (!isSupabaseConfigured) {
    syncFirebaseUserToMockDb({
      uid: resolvedUser.id,
      name: resolvedUser.name,
      email: resolvedUser.email,
      role: resolvedUser.role,
      avatar: resolvedUser.avatar ?? null,
      phone: resolvedUser.phone ?? null,
      skill: resolvedUser.skill ?? null,
      location: resolvedUser.location ?? null,
      experience: resolvedUser.experience ?? null,
      description: resolvedUser.description ?? null,
      status: resolvedUser.status ?? null,
      profileCompleted: resolvedUser.profileCompleted,
    });
  }

  return resolvedUser;
}

async function fetchSupabaseUserProfile(supabaseUser: SupabaseUser): Promise<User | null> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", supabaseUser.id)
    .single();

  if (!profile) return null;

  let workerData: Record<string, unknown> | null = null;
  if (profile.role === "worker") {
    const { data } = await supabase
      .from("worker_profiles")
      .select("*")
      .eq("user_id", supabaseUser.id)
      .single();
    workerData = (data as Record<string, unknown> | null) ?? null;
  }

  const metadataPhone =
    typeof supabaseUser.user_metadata?.phone === "string" && supabaseUser.user_metadata.phone.trim()
      ? supabaseUser.user_metadata.phone.trim()
      : undefined;
  const resolvedPhone = profile.phone || metadataPhone || undefined;

  if (!profile.phone && metadataPhone) {
    supabase
      .from("profiles")
      .update({ phone: metadataPhone })
      .eq("user_id", supabaseUser.id)
      .then(() => {});
  }

  return {
    id: supabaseUser.id,
    name: profile.name,
    email: profile.email,
    role: profile.role as UserRole,
    avatar: profile.avatar_url || undefined,
    phone: resolvedPhone,
    skill: (workerData?.skill as string | undefined) || undefined,
    location: (workerData?.location as string | undefined) || undefined,
    experience: (workerData?.experience as number | undefined) || undefined,
    description: (workerData?.description as string | undefined) || undefined,
    status: (workerData?.status as WorkerStatus | undefined) || undefined,
    profileCompleted: Boolean(workerData?.profile_completed),
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedRole, setSelectedRoleState] = useState<UserRole | null>(() =>
    typeof window !== "undefined" ? readStoredRole(window.sessionStorage, SELECTED_ROLE_KEY) : null
  );

  const setSelectedRole = useCallback((role: UserRole | null) => {
    setSelectedRoleState(role);
    if (typeof window !== "undefined") {
      writeStoredRole(window.sessionStorage, SELECTED_ROLE_KEY, role);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let firebaseReady = false;
    let supabaseReady = false;

    const finishLoadingIfReady = () => {
      if (active && firebaseReady && supabaseReady) {
        setLoading(false);
      }
    };

    const unsubscribeFirebase = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!active) return;
      if (firebaseUser) {
        try {
          const profile = await resolveFirebaseUserProfile(firebaseUser);
          if (active) setUser(profile);
        } catch (err) {
          console.error("Failed to resolve Firebase profile:", err);
        } finally {
          firebaseReady = true;
          supabaseReady = true;
          if (active) setLoading(false);
        }
      } else {
        firebaseReady = true;
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user && active) {
          setUser(null);
        }
        finishLoadingIfReady();
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!active || auth.currentUser) return;
      if (session?.user) {
        setTimeout(async () => {
          if (!active || auth.currentUser) return;
          const profile = await fetchSupabaseUserProfile(session.user);
          if (active) {
            setUser(profile);
            setLoading(false);
          }
        }, 0);
      } else if (active && !auth.currentUser) {
        setUser(null);
      }
    });

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!active) return;
      if (!auth.currentUser && session?.user) {
        const profile = await fetchSupabaseUserProfile(session.user);
        if (active) setUser(profile);
      }
      supabaseReady = true;
      finishLoadingIfReady();
    });

    return () => {
      active = false;
      unsubscribeFirebase();
      subscription.unsubscribe();
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
  }, []);

  const signup = useCallback(async (name: string, email: string, password: string, phone?: string) => {
    const { data: signUpData, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { name, role: selectedRole || "customer", phone: phone || null },
      },
    });
    if (error) throw new Error(error.message);

    if (signUpData?.user && phone) {
      try {
        await supabase
          .from("profiles")
          .update({ phone })
          .eq("user_id", signUpData.user.id);
      } catch {
        // Ignored; trigger will populate phone
      }
    }
  }, [selectedRole]);

  const loginWithGoogle = useCallback(async () => {
    const intendedRole = selectedRole || "customer";
    if (typeof window !== "undefined") {
      writeStoredRole(window.localStorage, PENDING_OAUTH_ROLE_KEY, intendedRole);
    }

    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const profile = await resolveFirebaseUserProfile(credential.user, intendedRole);
      setUser(profile);
      setLoading(false);
    } catch (err: unknown) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code: unknown }).code)
          : "";
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        throw new Error("Google sign-in was cancelled.");
      }
      if (code === "auth/popup-blocked") {
        throw new Error("Pop-up blocked by your browser. Please allow pop-ups and try again.");
      }
      throw err instanceof Error ? err : new Error("Google authentication failed.");
    }
  }, [selectedRole]);

  const logout = useCallback(async () => {
    if (auth.currentUser) {
      await firebaseSignOut(auth);
    }
    await supabase.auth.signOut();
    setUser(null);
    setSelectedRole(null);
  }, [setSelectedRole]);

  const updateProfile = useCallback(async (data: Partial<User>) => {
    if (!user) return;

    if (auth.currentUser && auth.currentUser.uid === user.id) {
      const uid = user.id;
      const userUpdates: Record<string, unknown> = {};
      if (data.name && data.name.trim()) userUpdates.name = truncateString(data.name, 100);
      if (data.avatar && data.avatar.length <= 500) userUpdates.avatarUrl = data.avatar;

      if (user.role === "worker") {
        userUpdates.profileCompleted = true;
        if (data.skill) userUpdates.skill = truncateString(data.skill, 200);
        if (data.location) userUpdates.location = truncateString(data.location, 120);
        if (data.experience !== undefined) {
          userUpdates.experience = Math.min(80, Math.max(0, Number(data.experience) || 0));
        }
        if (data.description !== undefined) {
          userUpdates.description = truncateString(data.description, 1000);
        }
        if (data.phone !== undefined) {
          const cleanPhone = truncateString(data.phone, 20);
          if (cleanPhone) userUpdates.phone = cleanPhone;
        } else if (user.phone && user.phone.trim()) {
          userUpdates.phone = truncateString(user.phone, 20);
        }
      }

      if (Object.keys(userUpdates).length > 0) {
        userUpdates.updatedAt = serverTimestamp();
        try {
          await updateDoc(doc(db, "users", uid), userUpdates);
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
        }
      }

      if (data.phone !== undefined) {
        const cleanPhone = truncateString(data.phone, 20);
        const privateRef = doc(db, "users", uid, "private", "contact");
        try {
          await setDoc(
            privateRef,
            {
              uid,
              email: truncateString(user.email || auth.currentUser.email || `${uid}@google.local`, 254),
              phone: cleanPhone,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `users/${uid}/private/contact`);
        }
      }

      const refreshed = await resolveFirebaseUserProfile(auth.currentUser);
      setUser({
        ...refreshed,
        avatar: data.avatar || refreshed.avatar,
      });
      return;
    }

    // Supabase / local mock path
    const profileUpdate: Record<string, unknown> = {};
    if (data.name) profileUpdate.name = data.name;
    if (data.phone !== undefined) profileUpdate.phone = data.phone;
    if (data.avatar) profileUpdate.avatar_url = data.avatar;

    if (Object.keys(profileUpdate).length > 0) {
      const { error } = await supabase.from("profiles").update(profileUpdate).eq("user_id", user.id);
      if (error) throw new Error(error.message);
    }

    if (user.role === "worker") {
      const workerUpdate: Record<string, unknown> = { profile_completed: true };
      if (data.skill) workerUpdate.skill = data.skill;
      if (data.location) workerUpdate.location = data.location;
      if (data.experience !== undefined) workerUpdate.experience = data.experience;
      if (data.description) workerUpdate.description = data.description;

      await supabase.from("worker_profiles").update(workerUpdate).eq("user_id", user.id);
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      const profile = await fetchSupabaseUserProfile(session.user);
      setUser(profile);
    }
  }, [user]);

  const setWorkerStatus = useCallback(async (status: WorkerStatus) => {
    if (!user) return;
    if (auth.currentUser && auth.currentUser.uid === user.id) {
      try {
        await updateDoc(doc(db, "users", user.id), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.id}`);
      }
      if (!isSupabaseConfigured) {
        await supabase.from("worker_profiles").update({ status }).eq("user_id", user.id);
      }
      setUser((prev) => (prev ? { ...prev, status } : null));
      return;
    }

    await supabase.from("worker_profiles").update({ status }).eq("user_id", user.id);
    setUser((prev) => (prev ? { ...prev, status } : null));
  }, [user]);

  const getAllWorkers = useCallback(async (): Promise<User[]> => {
    const workersById = new Map<string, User>();

    const { data: workers } = await supabase
      .from("worker_profiles_public")
      .select("*")
      .eq("profile_completed", true);

    if (workers) {
      for (const worker of workers as Record<string, unknown>[]) {
        const uid = String(worker.user_id || "");
        if (!uid) continue;
        workersById.set(uid, {
          id: uid,
          name: String(worker.name || "Worker"),
          email: "",
          role: "worker",
          avatar: (worker.avatar_url as string | undefined) || undefined,
          phone: (worker.phone as string | undefined) || undefined,
          skill: (worker.skill as string | undefined) || undefined,
          location: (worker.location as string | undefined) || undefined,
          experience: (worker.experience as number | undefined) || undefined,
          description: (worker.description as string | undefined) || undefined,
          status: (worker.status as WorkerStatus | undefined) || "available",
          profileCompleted: Boolean(worker.profile_completed),
        });
      }
    }

    if (auth.currentUser) {
      try {
        const workersQuery = query(
          collection(db, "users"),
          where("role", "==", "worker"),
          where("profileCompleted", "==", true),
          limit(50)
        );
        const snap = await getDocs(workersQuery);
        snap.forEach((docSnap) => {
          mergeFirestoreWorkerIntoMap(
            workersById,
            docSnap.id,
            docSnap.data() as Record<string, unknown>
          );
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, "users");
      }
    }

    return Array.from(workersById.values());
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw new Error(error.message);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        loading,
        selectedRole,
        setSelectedRole,
        login,
        signup,
        loginWithGoogle,
        logout,
        updateProfile,
        setWorkerStatus,
        getAllWorkers,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
