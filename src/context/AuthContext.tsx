import type { User } from 'firebase/auth';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  computeSubscriptionSyncKey,
  defaultLocalProfile,
  defaultLocalReminders,
  loadLocalWorkspace,
  LOCAL_STORE_KEY,
  LOCAL_UID,
  mirrorSyncedWorkspaceToLocal,
} from '../lib/localDataService';
import { ReminderSettings, Subscription, UserProfile } from '../types';
import { NAV_EVENT } from '../lib/router';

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

const AUTH_SESSION_HINT_KEY = 'byefee_had_auth_session';

function readAuthHint(): string | null {
  try {
    return localStorage.getItem(AUTH_SESSION_HINT_KEY);
  } catch {
    return null;
  }
}

function writeAuthHint(signedIn: boolean) {
  try {
    localStorage.setItem(AUTH_SESSION_HINT_KEY, signedIn ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

function isAuthRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash || '';
  const path = window.location.pathname || '';
  return hash.startsWith('#/auth') || path === '/auth' || path.startsWith('/auth/');
}

function hasFirebaseLocalKey(): boolean {
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith('firebase:authUser:')) return true;
    }
  } catch {
    // Ignore storage errors
  }
  return false;
}

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline';

interface AuthContextValue {
  user: User | null;
  isLocalMode: boolean;
  activeUid: string;
  authReady: boolean;
  dataLoading: boolean;
  dataError: string | null;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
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
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(initialLocal.profile);
  const [reminders, setReminders] = useState<ReminderSettings | null>(initialLocal.reminders);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>(initialLocal.subscriptions);
  const autoSyncedUidRef = useRef<string | null>(null);
  const authUnsubRef = useRef<(() => void) | null>(null);
  const authListenerStartedRef = useRef(false);
  const mountedRef = useRef(true);

  const applyLocalWorkspace = useCallback(() => {
    const local = loadLocalWorkspace();
    setDataError(null);
    setDataLoading(false);
    setSyncStatus('local');
    setProfile(local.profile ?? defaultLocalProfile());
    setReminders(local.reminders ?? defaultLocalReminders());
    setSubscriptions(local.subscriptions);
  }, []);

  const loadDataForUser = useCallback(async (activeUser: User) => {
    setDataLoading(true);
    setDataError(null);
    if (activeUser.emailVerified) {
      setSyncStatus('syncing');
    }

    try {
      const ds = await loadDataService();
      if (activeUser.emailVerified) {
        const [existingProfile, rem, initialCloudSubs] = await Promise.all([
          ds.getUserProfile(activeUser.uid),
          ds.getReminderSettings(activeUser.uid),
          ds.listSubscriptions(activeUser.uid),
        ]);

        let prof =
          existingProfile ||
          (await ds.ensureUserProfile({
            uid: activeUser.uid,
            displayName:
              activeUser.displayName || activeUser.email?.split('@')[0] || 'ByeFee User',
            email: activeUser.email || 'user@byefee.app',
          }));

        let finalSubs = initialCloudSubs;

        // Automatically merge browser-saved items into the account once per session,
        // without creating duplicates or mixing items from a different signed-in account.
        if (autoSyncedUidRef.current !== activeUser.uid) {
          autoSyncedUidRef.current = activeUser.uid;
          const local = loadLocalWorkspace();
          const canMergeLocal =
            !local.syncOwnerUid || local.syncOwnerUid === activeUser.uid;

          if (canMergeLocal && local.subscriptions.length > 0) {
            const existingKeys = new Set(
              initialCloudSubs.map((s) => computeSubscriptionSyncKey(s))
            );
            const remainingSlots = Math.max(0, ds.MAX_SUBSCRIPTIONS - initialCloudSubs.length);
            const toUpload = local.subscriptions
              .filter((s) => !existingKeys.has(computeSubscriptionSyncKey(s)))
              .slice(0, remainingSlots);

            if (toUpload.length > 0) {
              for (const item of toUpload) {
                await ds.createSubscription(activeUser.uid, {
                  name: item.name,
                  category: item.category,
                  amount: item.amount,
                  billingCycle: item.billingCycle,
                  ...(item.billingIntervalMonths
                    ? { billingIntervalMonths: item.billingIntervalMonths }
                    : {}),
                  nextRenewalDate: item.nextRenewalDate,
                  status: item.status,
                  trial: item.trial,
                  payVia: item.payVia,
                  ...(item.paymentRail ? { paymentRail: item.paymentRail } : {}),
                  ...(item.upiApp ? { upiApp: item.upiApp } : {}),
                  ...(item.mandateRef ? { mandateRef: item.mandateRef } : {}),
                  ...(item.upiCapType ? { upiCapType: item.upiCapType } : {}),
                  ...(item.mandateValidUntil ? { mandateValidUntil: item.mandateValidUntil } : {}),
                  plan: item.plan,
                  cancelledOn: item.cancelledOn,
                  paymentMethod: item.paymentMethod,
                  vendorUrl: item.vendorUrl,
                  cancelSteps: item.cancelSteps,
                  notes: item.notes,
                  reminderDaysBefore: item.reminderDaysBefore,
                  proofRef: item.proofRef,
                  proofDate: item.proofDate,
                  proofNote: item.proofNote,
                });
              }
              finalSubs = await ds.listSubscriptions(activeUser.uid);
            }
          }

          // Also auto-import any older browser entries once if this is a fresh cloud account.
          if (finalSubs.length === 0) {
            const legacy = ds.getLegacyLocalData();
            if (Array.isArray(legacy?.subs) && legacy.subs.length > 0) {
              const imported = await ds.importLegacyLocalData(activeUser.uid);
              if (imported > 0) {
                finalSubs = await ds.listSubscriptions(activeUser.uid);
              }
            }
          }

          // Copy local budget/currency preferences if the cloud profile was just created.
          if (!existingProfile && local.profile && (local.profile.displayName || local.profile.currency !== 'INR' || local.profile.monthlyBudget !== 5000)) {
            const nextName = local.profile.displayName || prof.displayName;
            await ds.updateUserProfile(activeUser.uid, {
              displayName: nextName,
              currency: local.profile.currency,
              monthlyBudget: local.profile.monthlyBudget,
            });
            prof = {
              ...prof,
              displayName: nextName,
              currency: local.profile.currency,
              monthlyBudget: local.profile.monthlyBudget,
            };
          }
        }

        // Keep the browser copy automatically up to date so offline visits still show everything.
        mirrorSyncedWorkspaceToLocal({
          ownerUid: activeUser.uid,
          profile: prof,
          reminders: rem,
          subscriptions: finalSubs,
        });

        setProfile(prof);
        setReminders(rem);
        setSubscriptions(finalSubs);
        setSyncStatus('synced');
        setLastSyncedAt(new Date().toISOString());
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
        const local = loadLocalWorkspace();
        setSubscriptions(!local.syncOwnerUid || local.syncOwnerUid === activeUser.uid ? local.subscriptions : []);
        setSyncStatus('local');
      }
    } catch (error) {
      console.error('Failed to sync workspace data:', error);
      // Fall back to the local browser copy automatically so the user never loses access.
      const local = loadLocalWorkspace();
      if (!local.syncOwnerUid || local.syncOwnerUid === activeUser.uid) {
        setProfile(local.profile ?? defaultLocalProfile());
        setReminders(local.reminders ?? defaultLocalReminders());
        setSubscriptions(local.subscriptions);
      }
      setSyncStatus('offline');
      setDataError('Showing your saved browser copy. Changes will sync again when you are back online.');
    } finally {
      setDataLoading(false);
    }
  }, []);

  const ensureAuthListener = useCallback(() => {
    if (authListenerStartedRef.current) return;
    authListenerStartedRef.current = true;
    loadAuthModules()
      .then(({ firebase, authMod }) => {
        if (!mountedRef.current) return;
        authUnsubRef.current = authMod.onAuthStateChanged(firebase.auth, (firebaseUser) => {
          if (!mountedRef.current) return;
          setUser(firebaseUser);
          setAuthReady(true);
          if (firebaseUser) {
            writeAuthHint(true);
            void loadDataForUser(firebaseUser);
          } else {
            writeAuthHint(false);
            autoSyncedUidRef.current = null;
            applyLocalWorkspace();
          }
        });
      })
      .catch(() => {
        authListenerStartedRef.current = false;
        // Offline or optional Firebase unavailable: keep browser storage working silently.
        if (mountedRef.current) {
          setAuthReady(true);
          applyLocalWorkspace();
        }
      });
  }, [applyLocalWorkspace, loadDataForUser]);

  useEffect(() => {
    mountedRef.current = true;
    const hint = readAuthHint();
    const shouldLoadImmediately =
      isAuthRoute() ||
      hint === '1' ||
      (hint === null && (Boolean(loadLocalWorkspace().syncOwnerUid) || hasFirebaseLocalKey()));

    if (shouldLoadImmediately) {
      ensureAuthListener();
    } else if (hint === null && typeof indexedDB !== 'undefined' && typeof indexedDB.databases === 'function') {
      // One-time upgrade check for returning users who signed in before AUTH_SESSION_HINT_KEY existed.
      indexedDB
        .databases()
        .then((dbs) => {
          if (!mountedRef.current || authListenerStartedRef.current) return;
          if (dbs.some((d) => d.name === 'firebaseLocalStorageDb')) {
            ensureAuthListener();
          }
        })
        .catch(() => {
          // Ignore browsers that block indexedDB.databases()
        });
    }

    const onRouteChange = () => {
      if (isAuthRoute()) {
        ensureAuthListener();
      }
    };
    const onStorageChange = (e: StorageEvent) => {
      if (e.key !== LOCAL_STORE_KEY && e.key !== null) return;
      if (!mountedRef.current) return;
      const local = loadLocalWorkspace();
      setProfile(local.profile ?? defaultLocalProfile());
      setReminders(local.reminders ?? defaultLocalReminders());
      setSubscriptions(local.subscriptions);
    };
    window.addEventListener('hashchange', onRouteChange);
    window.addEventListener('popstate', onRouteChange);
    window.addEventListener(NAV_EVENT, onRouteChange);
    window.addEventListener('storage', onStorageChange);

    return () => {
      mountedRef.current = false;
      window.removeEventListener('hashchange', onRouteChange);
      window.removeEventListener('popstate', onRouteChange);
      window.removeEventListener(NAV_EVENT, onRouteChange);
      window.removeEventListener('storage', onStorageChange);
      authUnsubRef.current?.();
      authUnsubRef.current = null;
      authListenerStartedRef.current = false;
    };
  }, [ensureAuthListener]);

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
    ensureAuthListener();
    const { firebase, authMod } = await loadAuthModules();
    await authMod.signInWithPopup(firebase.auth, firebase.googleProvider);
    writeAuthHint(true);
  }, [ensureAuthListener]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    ensureAuthListener();
    const { firebase, authMod } = await loadAuthModules();
    await authMod.signInWithEmailAndPassword(firebase.auth, email.trim(), password);
    writeAuthHint(true);
  }, [ensureAuthListener]);

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      ensureAuthListener();
      const { firebase, authMod } = await loadAuthModules();
      const cred = await authMod.createUserWithEmailAndPassword(firebase.auth, email.trim(), password);
      if (name.trim()) {
        await authMod.updateProfile(cred.user, { displayName: name.trim().slice(0, 80) });
      }
      await authMod.sendEmailVerification(cred.user);
      writeAuthHint(true);
      setUser(cred.user);
    },
    [ensureAuthListener]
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
    autoSyncedUidRef.current = null;
    writeAuthHint(false);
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
        const err = new Error('Password required for confirmation.') as Error & {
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
      autoSyncedUidRef.current = null;
      writeAuthHint(false);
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
        syncStatus,
        lastSyncedAt,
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
