import type { User } from 'firebase/auth';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  defaultLocalProfile,
  defaultLocalReminders,
  loadLocalWorkspace,
  LOCAL_UID,
} from '../lib/localDataService';
import { ReminderSettings, Subscription, UserProfile } from '../types';

let authModulesPromise: Promise<{
  firebase: typeof import('../lib/firebase');
  authMod: typeof import('firebase/auth');
}> | null = null;

function loadAuthModules() {
  if (!authModulesPromise) {
    authModulesPromise = Promise.all([
      import('../lib/firebase'),
      import('firebase/auth'),
    ]).then(([firebase, authMod]) => ({ firebase, authMod }));
  }
  return authModulesPromise;
}

let dataServicePromise: Promise<typeof import('../lib/dataService')> | null = null;
function loadDataService() {
  if (!dataServicePromise) {
    dataServicePromise = import('../lib/dataService');
  }
  return dataServicePromise;
}

interface AuthContextValue {
  user: User | null;
  isLocalMode: boolean;
  activeUid: string;
  authReady: boolean;
  dataLoading: boolean;
  dataError: string | null;
  profile: UserProfile | null;
  reminders: ReminderSettings | null;
  subscriptions: Subscription[];
  refreshUserData: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  sendVerification: () => Promise<void>;
  reloadAuthUser: () => Promise<boolean>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: (password?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const initialLocal = loadLocalWorkspace();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(initialLocal.profile);
  const [reminders, setReminders] = useState<ReminderSettings | null>(initialLocal.reminders);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>(initialLocal.subscriptions);

  const applyLocalWorkspace = useCallback(() => {
    const local = loadLocalWorkspace();
    setDataError(null);
    setDataLoading(false);
    setProfile(local.profile ?? defaultLocalProfile());
    setReminders(local.reminders ?? defaultLocalReminders());
    setSubscriptions(local.subscriptions);
  }, []);

  const loadDataForUser = useCallback(async (activeUser: User) => {
    setDataLoading(true);
    setDataError(null);
    try {
      const ds = await loadDataService();
      if (activeUser.emailVerified) {
        const [existingProfile, rem, subs] = await Promise.all([
          ds.getUserProfile(activeUser.uid),
          ds.getReminderSettings(activeUser.uid),
          ds.listSubscriptions(activeUser.uid),
        ]);
        const prof =
          existingProfile ||
          (await ds.ensureUserProfile({
            uid: activeUser.uid,
            displayName:
              activeUser.displayName || activeUser.email?.split('@')[0] || 'ByeFee User',
            email: activeUser.email || 'user@byefee.app',
          }));
        setProfile(prof);
        setReminders(rem);
        setSubscriptions(subs);
      } else {
        const prof = await ds.getUserProfile(activeUser.uid).catch(() => null);
        setProfile(
          prof || {
            uid: activeUser.uid,
            displayName:
              activeUser.displayName || activeUser.email?.split('@')[0] || 'ByeFee User',
            email: activeUser.email || '',
            currency: 'INR',
            monthlyBudget: 5000,
          }
        );
        setReminders(ds.defaultReminders(activeUser.uid));
        setSubscriptions([]);
      }
    } catch (error) {
      console.error('Failed to load user workspace data:', error);
      setDataError('Could not load your synced subscriptions. Check your connection and try again.');
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | null = null;
    loadAuthModules()
      .then(({ firebase, authMod }) => {
        if (cancelled) return;
        unsubscribe = authMod.onAuthStateChanged(firebase.auth, (firebaseUser) => {
          setUser(firebaseUser);
          setAuthReady(true);
          if (firebaseUser) {
            void loadDataForUser(firebaseUser);
          } else {
            applyLocalWorkspace();
          }
        });
      })
      .catch(() => {
        // Offline or optional Firebase unavailable: keep local-first mode running silently.
        if (!cancelled) {
          setAuthReady(true);
          applyLocalWorkspace();
        }
      });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [applyLocalWorkspace, loadDataForUser]);

  const refreshUserData = useCallback(async () => {
    if (!user) {
      applyLocalWorkspace();
      return;
    }
    try {
      const { firebase } = await loadAuthModules();
      if (!firebase.auth.currentUser) {
        applyLocalWorkspace();
        return;
      }
      await loadDataForUser(firebase.auth.currentUser);
    } catch {
      applyLocalWorkspace();
    }
  }, [user, applyLocalWorkspace, loadDataForUser]);

  const signInWithGoogle = useCallback(async () => {
    const { firebase, authMod } = await loadAuthModules();
    await authMod.signInWithPopup(firebase.auth, firebase.googleProvider);
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const { firebase, authMod } = await loadAuthModules();
    await authMod.signInWithEmailAndPassword(firebase.auth, email.trim(), password);
  }, []);

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      const { firebase, authMod } = await loadAuthModules();
      const cred = await authMod.createUserWithEmailAndPassword(firebase.auth, email.trim(), password);
      if (name.trim()) {
        await authMod.updateProfile(cred.user, { displayName: name.trim().slice(0, 80) });
      }
      await authMod.sendEmailVerification(cred.user);
      setUser({ ...cred.user } as User);
    },
    []
  );

  const sendVerification = useCallback(async () => {
    const { firebase, authMod } = await loadAuthModules();
    if (!firebase.auth.currentUser) return;
    await authMod.sendEmailVerification(firebase.auth.currentUser);
  }, []);

  const reloadAuthUser = useCallback(async () => {
    const { firebase } = await loadAuthModules();
    if (!firebase.auth.currentUser) return false;
    await firebase.auth.currentUser.reload();
    const refreshed = firebase.auth.currentUser;
    setUser(refreshed);
    if (refreshed.emailVerified) {
      await loadDataForUser(refreshed);
    }
    return refreshed.emailVerified;
  }, [loadDataForUser]);

  const resetPassword = useCallback(async (email: string) => {
    const { firebase, authMod } = await loadAuthModules();
    await authMod.sendPasswordResetEmail(firebase.auth, email.trim());
  }, []);

  const signOut = useCallback(async () => {
    const { firebase, authMod } = await loadAuthModules();
    await authMod.signOut(firebase.auth);
    applyLocalWorkspace();
  }, [applyLocalWorkspace]);

  const deleteAccount = useCallback(
    async (password?: string) => {
      const { firebase, authMod } = await loadAuthModules();
      const current = firebase.auth.currentUser;
      if (!current) return;

      const usesPassword = current.providerData.some((p) => p.providerId === 'password');
      const usesGoogle = current.providerData.some((p) => p.providerId === 'google.com');

      // Re-authenticate BEFORE deleting any Firestore data or the auth user.
      if (usesPassword && current.email && password) {
        const credential = authMod.EmailAuthProvider.credential(current.email, password);
        await authMod.reauthenticateWithCredential(current, credential);
      } else if (usesGoogle) {
        await authMod.reauthenticateWithPopup(current, firebase.googleProvider);
      } else if (usesPassword) {
        const err = new Error('Password required for re-authentication.') as Error & {
          code?: string;
        };
        err.code = 'auth/missing-password';
        throw err;
      } else {
        const err = new Error('Please sign in again before deleting your account.') as Error & {
          code?: string;
        };
        err.code = 'auth/requires-recent-login';
        throw err;
      }

      const ds = await loadDataService();
      await ds.deleteAllUserData(current.uid);
      await authMod.deleteUser(current);
      applyLocalWorkspace();
    },
    [applyLocalWorkspace]
  );

  const isLocalMode = !user;
  const activeUid = user?.uid ?? LOCAL_UID;

  return (
    <AuthContext.Provider
      value={{
        user,
        isLocalMode,
        activeUid,
        authReady,
        dataLoading,
        dataError,
        profile,
        reminders,
        subscriptions,
        refreshUserData,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendVerification,
        reloadAuthUser,
        resetPassword,
        signOut,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
