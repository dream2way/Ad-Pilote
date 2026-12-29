"use client";

import React, { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { getFirebaseServices, isFirebaseConfigured } from "@/lib/firebase/config";

interface AuthContextValue {
  firebaseConfigured: boolean;
  authRequired: boolean;
  user: User | null;
  loading: boolean;
  isPlatformAdmin: boolean;
  adminChecked: boolean;
  isUserSuspended: boolean;
  authError: string | null;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (fullName: string, email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  updateUserDisplayName: (fullName: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code: unknown }).code)
      : "";

  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Invalid email or password. Please check your credentials and try again.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try signing in instead.";
    case "auth/weak-password":
      return "Password must be at least 6 characters long.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment and try again.";
    case "auth/operation-not-allowed":
      return "This sign-in provider is not enabled yet in Firebase Authentication Console.";
    case "auth/unauthorized-domain":
      return "This domain is not authorized in Firebase Authentication Settings.";
    case "auth/popup-closed-by-user":
      return "Google sign-in popup was closed before finishing.";
    case "auth/network-request-failed":
      return "Network error while contacting Firebase Authentication.";
    default:
      if (error instanceof Error && error.message) {
        return error.message;
      }
      return "Authentication request failed. Please try again.";
  }
}

function subscribeNoop() {
  return () => {};
}

function getIsLocalhostClient(): boolean {
  if (typeof window === "undefined") return false;
  return window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
}

function getIsLocalhostServer(): boolean {
  return true;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const firebaseConfigured = useMemo(() => isFirebaseConfigured(), []);
  const isLocalhost = useSyncExternalStore(
    subscribeNoop,
    getIsLocalhostClient,
    getIsLocalhostServer
  );
  const authRequired = firebaseConfigured || !isLocalhost;
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(firebaseConfigured);
  const [checkedAdminForUid, setCheckedAdminForUid] = useState<string | null>(null);
  const [isPlatformAdminState, setIsPlatformAdminState] = useState<boolean>(false);
  const [isUserSuspendedState, setIsUserSuspendedState] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const isPlatformAdmin = firebaseConfigured
    ? Boolean(user && checkedAdminForUid === user.uid && isPlatformAdminState)
    : isLocalhost;
  const adminChecked = firebaseConfigured
    ? !loading && (!user || checkedAdminForUid === user.uid)
    : true;
  const isUserSuspended = firebaseConfigured ? Boolean(user && isUserSuspendedState) : false;

  useEffect(() => {
    if (!firebaseConfigured) {
      return;
    }

    const services = getFirebaseServices();
    if (!services) {
      return;
    }

    let unsubAdmin: (() => void) | null = null;
    let unsubUser: (() => void) | null = null;

    const cleanupDocListeners = () => {
      if (unsubAdmin) {
        unsubAdmin();
        unsubAdmin = null;
      }
      if (unsubUser) {
        unsubUser();
        unsubUser = null;
      }
    };

    const unsubscribe = onAuthStateChanged(services.auth, async (nextUser) => {
      cleanupDocListeners();
      setUser(nextUser);
      setLoading(false);

      if (!nextUser) {
        setIsPlatformAdminState(false);
        setIsUserSuspendedState(false);
        setCheckedAdminForUid(null);
        return;
      }

      try {
        await setDoc(
          doc(services.db, "users", nextUser.uid),
          {
            uid: nextUser.uid,
            email: nextUser.email ?? "",
            displayName: nextUser.displayName ?? "",
            lastLoginAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch {
        // Non-blocking: user profile sync should not block workspace load
      }

      unsubAdmin = onSnapshot(
        doc(services.db, "platformAdmins", nextUser.uid),
        (adminSnap) => {
          setIsPlatformAdminState(adminSnap.exists() && adminSnap.data()?.enabled !== false);
          setCheckedAdminForUid(nextUser.uid);
        },
        () => {
          setIsPlatformAdminState(false);
          setCheckedAdminForUid(nextUser.uid);
        }
      );

      unsubUser = onSnapshot(
        doc(services.db, "users", nextUser.uid),
        (userSnap) => {
          const status = userSnap.data()?.status;
          setIsUserSuspendedState(status === "Suspended");
        },
        () => {
          setIsUserSuspendedState(false);
        }
      );
    });

    return () => {
      cleanupDocListeners();
      unsubscribe();
    };
  }, [firebaseConfigured]);

  const signInWithEmail = async (email: string, password: string) => {
    setAuthError(null);
    const services = getFirebaseServices();
    if (!services) {
      const msg = "Firebase Authentication is not configured in this environment.";
      setAuthError(msg);
      throw new Error(msg);
    }
    try {
      await signInWithEmailAndPassword(services.auth, email.trim(), password);
    } catch (error) {
      const msg = formatFirebaseAuthError(error);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const signUpWithEmail = async (fullName: string, email: string, password: string) => {
    setAuthError(null);
    const services = getFirebaseServices();
    if (!services) {
      const msg = "Firebase Authentication is not configured in this environment.";
      setAuthError(msg);
      throw new Error(msg);
    }
    try {
      const cred = await createUserWithEmailAndPassword(services.auth, email.trim(), password);
      const trimmedName = fullName.trim();
      if (trimmedName) {
        await updateProfile(cred.user, { displayName: trimmedName });
      }
      await setDoc(
        doc(services.db, "users", cred.user.uid),
        {
          uid: cred.user.uid,
          email: cred.user.email ?? email.trim(),
          displayName: trimmedName,
          isPlatformAdmin: false,
          createdAt: serverTimestamp(),
          lastLoginAt: serverTimestamp(),
        },
        { merge: true }
      );
      setUser({ ...cred.user, displayName: trimmedName || cred.user.displayName } as User);
    } catch (error) {
      const msg = formatFirebaseAuthError(error);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const signInWithGoogle = async () => {
    setAuthError(null);
    const services = getFirebaseServices();
    if (!services) {
      const msg = "Firebase Authentication is not configured in this environment.";
      setAuthError(msg);
      throw new Error(msg);
    }
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(services.auth, provider);
    } catch (error) {
      const msg = formatFirebaseAuthError(error);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const sendPasswordReset = async (email: string) => {
    setAuthError(null);
    const services = getFirebaseServices();
    if (!services) {
      const msg = "Firebase Authentication is not configured in this environment.";
      setAuthError(msg);
      throw new Error(msg);
    }
    try {
      await sendPasswordResetEmail(services.auth, email.trim());
    } catch (error) {
      const msg = formatFirebaseAuthError(error);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const updateUserDisplayName = async (fullName: string) => {
    const services = getFirebaseServices();
    if (!services || !services.auth.currentUser) return;
    const trimmed = fullName.trim();
    if (!trimmed) return;
    await updateProfile(services.auth.currentUser, { displayName: trimmed });
    await setDoc(
      doc(services.db, "users", services.auth.currentUser.uid),
      { displayName: trimmed, updatedAt: serverTimestamp() },
      { merge: true }
    );
    setUser({ ...services.auth.currentUser, displayName: trimmed } as User);
  };

  const signOutUser = async () => {
    const services = getFirebaseServices();
    if (!services) return;
    await signOut(services.auth);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseConfigured,
        authRequired,
        user,
        loading,
        isPlatformAdmin,
        adminChecked,
        isUserSuspended,
        authError,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        sendPasswordReset,
        updateUserDisplayName,
        signOutUser,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
