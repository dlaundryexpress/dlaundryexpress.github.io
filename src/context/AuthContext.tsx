import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  ADMIN_USERNAME_ALIAS,
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  isBootstrappedAdminEmail,
  OperationType,
} from '../lib/firebase';
import { AccessRequest, StaffAccount, StaffRole } from '../types/laundry';

export type AuthStatus =
  | 'loading'
  | 'unauthenticated'
  | 'admin'
  | 'worker'
  | 'pending_access'
  | 'inactive';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  authStatus: AuthStatus;
  role: StaffRole | null;
  staffProfile: StaffAccount | null;
  accessRequest: AccessRequest | null;
  authError: string | null;
  authNotice: string | null;
  signingIn: boolean;
  signInWithCredentials: (usernameOrEmail: string, password: string) => Promise<boolean>;
  sendAdminPasswordReset: (usernameOrEmail: string) => Promise<boolean>;
  logout: () => Promise<void>;
  requestWorkerAccess: (phone?: string) => Promise<void>;
  clearAuthError: () => void;
  clearAuthNotice: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function resolveAdminEmail(usernameOrEmail: string): string {
  const cleaned = usernameOrEmail.trim().toLowerCase();
  if (!cleaned) return '';
  if (cleaned === ADMIN_USERNAME_ALIAS) {
    return BOOTSTRAPPED_ADMIN_EMAIL;
  }
  return cleaned;
}

function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const msg = error instanceof Error ? error.message : '';

  if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
    return 'Email/Password sign-in is not enabled in Firebase Console. Open Authentication > Sign-in method > Email/Password and enable it.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Invalid username/email or password. Make sure the admin account has been created in Firebase Console.';
  }
  if (code === 'auth/invalid-email') {
    return 'Invalid username or email format. Use "admin" or a registered email address.';
  }
  if (code === 'auth/user-disabled') {
    return 'This account has been disabled in Firebase Authentication.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many failed sign-in attempts. Please wait a moment and try again.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network connection issue. Please check your internet and try again.';
  }
  return msg || 'Sign-in failed. Please double-check your username and password.';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [staffProfile, setStaffProfile] = useState<StaffAccount | null>(null);
  const [accessRequest, setAccessRequest] = useState<AccessRequest | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setStaffProfile(null);
        setAccessRequest(null);
        setProfileLoaded(true);
      } else {
        setProfileLoaded(false);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;

    const uid = user.uid;
    const isBootstrapped = isBootstrappedAdminEmail(user.email);

    const staffRef = doc(db, 'staff', uid);
    const reqRef = doc(db, 'accessRequests', uid);

    let unsubReq: (() => void) | undefined;

    const unsubStaff = onSnapshot(
      staffRef,
      async (snapshot) => {
        if (snapshot.exists()) {
          setStaffProfile(snapshot.data() as StaffAccount);
          setAccessRequest(null);
          setProfileLoaded(true);
        } else if (isBootstrapped) {
          const payload = {
            uid,
            name: (user.displayName || 'Main Admin').slice(0, 100),
            email: (user.email || BOOTSTRAPPED_ADMIN_EMAIL).slice(0, 150),
            role: 'admin' as const,
            active: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          setStaffProfile({
            uid,
            name: payload.name,
            email: payload.email,
            role: 'admin',
            active: true,
          });
          setAccessRequest(null);
          setProfileLoaded(true);
          try {
            await setDoc(staffRef, payload);
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, `staff/${uid}`);
          }
        } else {
          setStaffProfile(null);
          try {
            const reqSnap = await getDoc(reqRef);
            if (reqSnap.exists()) {
              setAccessRequest(reqSnap.data() as AccessRequest);
            } else {
              setAccessRequest(null);
            }
          } catch {
            setAccessRequest(null);
          }
          setProfileLoaded(true);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `staff/${uid}`);
      }
    );

    unsubReq = onSnapshot(
      reqRef,
      (snap) => {
        if (snap.exists()) {
          setAccessRequest(snap.data() as AccessRequest);
        } else {
          setAccessRequest(null);
        }
      },
      () => {
        // Ignore read error if request doesn't exist or rules block
      }
    );

    return () => {
      unsubStaff();
      if (unsubReq) unsubReq();
    };
  }, [authReady, user]);

  const signInWithCredentials = async (
    usernameOrEmail: string,
    password: string
  ): Promise<boolean> => {
    setAuthError(null);
    setAuthNotice(null);

    const resolvedEmail = resolveAdminEmail(usernameOrEmail);
    if (!resolvedEmail) {
      setAuthError('Please enter your admin username or email.');
      return false;
    }
    if (!password) {
      setAuthError('Please enter your admin password.');
      return false;
    }

    setSigningIn(true);
    try {
      await signInWithEmailAndPassword(auth, resolvedEmail, password);
      return true;
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error));
      return false;
    } finally {
      setSigningIn(false);
    }
  };

  const sendAdminPasswordReset = async (
    usernameOrEmail: string
  ): Promise<boolean> => {
    setAuthError(null);
    setAuthNotice(null);

    const resolvedEmail = resolveAdminEmail(usernameOrEmail);
    if (!resolvedEmail) {
      setAuthError('Enter username "admin" or the admin email address first.');
      return false;
    }

    setSigningIn(true);
    try {
      await sendPasswordResetEmail(auth, resolvedEmail);
      setAuthNotice(
        `A password reset link has been sent to ${resolvedEmail}. Please check your inbox or spam folder.`
      );
      return true;
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error));
      return false;
    } finally {
      setSigningIn(false);
    }
  };

  const logout = async () => {
    setAuthError(null);
    setAuthNotice(null);
    await signOut(auth);
  };

  const requestWorkerAccess = async (phone?: string) => {
    if (!user) return;
    setAuthError(null);
    const uid = user.uid;
    const reqRef = doc(db, 'accessRequests', uid);
    const cleanPhone = phone?.trim().slice(0, 30);
    const payload: Record<string, unknown> = {
      uid,
      name: (user.displayName || user.email || 'New Worker').slice(0, 100),
      email: (user.email || '').slice(0, 150),
      requestedRole: 'worker',
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (cleanPhone) {
      payload.phone = cleanPhone;
    }
    try {
      await setDoc(reqRef, payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `accessRequests/${uid}`);
    }
  };

  const isBootstrapped =
    Boolean(user) && isBootstrappedAdminEmail(user?.email);

  let authStatus: AuthStatus = 'loading';
  let role: StaffRole | null = null;

  if (!authReady || (user && !profileLoaded)) {
    authStatus = 'loading';
  } else if (!user) {
    authStatus = 'unauthenticated';
  } else if (isBootstrapped) {
    authStatus = 'admin';
    role = 'admin';
  } else if (staffProfile) {
    if (!staffProfile.active) {
      authStatus = 'inactive';
    } else if (staffProfile.role === 'admin') {
      authStatus = 'admin';
      role = 'admin';
    } else {
      authStatus = 'worker';
      role = 'worker';
    }
  } else {
    authStatus = 'pending_access';
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        authStatus,
        role,
        staffProfile,
        accessRequest,
        authError,
        authNotice,
        signingIn,
        signInWithCredentials,
        sendAdminPasswordReset,
        logout,
        requestWorkerAccess,
        clearAuthError: () => setAuthError(null),
        clearAuthNotice: () => setAuthNotice(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
