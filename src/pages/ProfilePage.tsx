import React, { useEffect, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { VerifyEmailBanner } from '../components/VerifyEmailBanner';
import { useAuth } from '../context/AuthContext';
import { navigateTo } from '../lib/router';
import {
  buildLocalExportPayload,
  deleteAllLocalData,
  mergeValidatedBackupToLocal,
  updateLocalProfile,
  validateAndParseBackupJson,
} from '../lib/localDataService';
import {
  CURRENCIES,
  CurrencyCode,
  downloadFile,
  getTodayIso,
} from '../types';

const CARD = 'liquid-glass-card rounded-[20px] p-6 sm:p-8';
const BTN_PRIMARY =
  'liquid-glass-cta inline-flex items-center justify-center rounded-[12px] px-5 py-2.5 text-[14px] font-medium text-white cursor-pointer disabled:opacity-60';
const BTN_SUBTLE =
  'liquid-glass-btn-subtle inline-flex items-center justify-center rounded-[12px] px-3.5 py-2 text-[13px] font-medium text-black cursor-pointer disabled:opacity-60';
const INPUT_CLASS =
  'metallic-input mt-1.5 w-full rounded-[12px] px-3.5 py-2.5 text-[14px] font-normal text-black';

function makeRestoreKey(item: {
  name: string;
  amount: number;
  billingCycle: string;
  nextRenewalDate: string;
}): string {
  return [
    item.name.trim().toLowerCase(),
    Math.round(Number(item.amount) * 100),
    item.billingCycle,
    item.nextRenewalDate,
  ].join('|');
}

export function ProfilePage() {
  const {
    user,
    isLocalMode,
    profile,
    subscriptions,
    syncStatus,
    lastSyncedAt,
    refreshUserData,
    signOut,
    deleteAccount,
  } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [monthlyBudget, setMonthlyBudget] = useState('5000');
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setDisplayName(profile?.displayName || user?.displayName || '');
    setCurrency(profile?.currency || 'INR');
    setMonthlyBudget(String(profile?.monthlyBudget ?? 5000));
  }, [profile, user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');

    const cleanName = displayName.trim();
    const cleanBudget = Math.max(0, Number(monthlyBudget) || 0);

    if (!isLocalMode && user && !user.emailVerified) {
      setErrorMsg('Please verify your email address before saving your profile settings.');
      return;
    }

    setBusy(true);
    try {
      if (isLocalMode || !user) {
        updateLocalProfile({
          displayName: cleanName,
          currency,
          monthlyBudget: cleanBudget,
        });
      } else {
        const { updateUserProfile } = await import('../lib/dataService');
        await updateUserProfile(user.uid, {
          displayName: cleanName || 'ByeFee User',
          currency,
          monthlyBudget: cleanBudget,
        });
      }
      await refreshUserData();
      setEditing(false);
      setStatusMsg('Settings saved.');
    } catch {
      setErrorMsg('Could not save settings. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadData = async () => {
    setBusy(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const payload =
        isLocalMode || !user
          ? buildLocalExportPayload()
          : await (await import('../lib/dataService')).buildExportPayload(user.uid);
      downloadFile(
        `byefee-backup-${getTodayIso()}.json`,
        JSON.stringify(payload, null, 2),
        'application/json'
      );
      setStatusMsg('Saved a copy of your data to your device.');
    } catch {
      setErrorMsg('Could not download your data right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const rawText = await file.text();
      const parsed = validateAndParseBackupJson(rawText);

      if (isLocalMode || !user) {
        const { added, skipped } = mergeValidatedBackupToLocal(parsed);
        await refreshUserData();
        setStatusMsg(
          added === 0
            ? 'Everything in that file is already saved here.'
            : skipped > 0
              ? `Restored ${added} ${added === 1 ? 'subscription' : 'subscriptions'}. Skipped ${skipped} already saved.`
              : `Restored ${added} ${added === 1 ? 'subscription' : 'subscriptions'}.`
        );
      } else {
        if (!user.emailVerified) {
          setErrorMsg('Please verify your email before restoring data to your account.');
          return;
        }
        const { createSubscription } = await import('../lib/dataService');
        const existingKeys = new Set(subscriptions.map((s) => makeRestoreKey(s)));
        let added = 0;
        let skipped = 0;
        for (const item of parsed.subscriptions) {
          const key = makeRestoreKey(item);
          if (existingKeys.has(key)) {
            skipped += 1;
            continue;
          }
          await createSubscription(user.uid, {
            name: item.name,
            category: item.category,
            amount: item.amount,
            billingCycle: item.billingCycle,
            billingIntervalMonths: item.billingIntervalMonths,
            nextRenewalDate: item.nextRenewalDate,
            trial: item.trial,
            payVia: item.payVia,
            paymentRail: item.paymentRail,
            upiApp: item.upiApp,
            mandateRef: item.mandateRef,
            upiCapType: item.upiCapType,
            mandateValidUntil: item.mandateValidUntil,
            plan: item.plan,
          });
          existingKeys.add(key);
          added += 1;
        }
        await refreshUserData();
        setStatusMsg(
          added === 0
            ? 'Everything in that file is already saved here.'
            : skipped > 0
              ? `Restored ${added} ${added === 1 ? 'subscription' : 'subscriptions'}. Skipped ${skipped} already saved.`
              : `Restored ${added} ${added === 1 ? 'subscription' : 'subscriptions'}.`
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not restore that file. Please choose a ByeFee backup file.'
      );
    } finally {
      setBusy(false);
      if (restoreInputRef.current) restoreInputRef.current.value = '';
    }
  };

  const handleDeleteLocalData = async () => {
    setBusy(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      await deleteAllLocalData();
      await refreshUserData();
      setConfirmDelete(false);
      setStatusMsg('All saved browser data was cleared from this device.');
    } catch {
      setErrorMsg('Could not clear browser data.');
    } finally {
      setBusy(false);
    }
  };

  const usesPassword = Boolean(user?.providerData.some((p) => p.providerId === 'password'));
  const usesGoogle = Boolean(user?.providerData.some((p) => p.providerId === 'google.com'));

  const handleDeleteAccount = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setDeleteError('');
    setStatusMsg('');
    setErrorMsg('');
    if (usesPassword && !usesGoogle && !deletePassword) {
      setDeleteError('Enter your password to confirm.');
      return;
    }
    setBusy(true);
    try {
      await deleteAccount(usesPassword ? deletePassword : undefined);
      navigateTo('/');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (
        code === 'auth/wrong-password' ||
        code === 'auth/invalid-credential' ||
        code === 'auth/missing-password'
      ) {
        setDeleteError('Wrong password. Nothing was deleted.');
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setDeleteError('Confirmation cancelled. Nothing was deleted.');
      } else if (code === 'auth/popup-blocked') {
        setDeleteError('Pop-up blocked. Allow pop-ups to confirm account deletion.');
      } else if (code === 'auth/requires-recent-login') {
        setDeleteError('Please sign out and sign in again before deleting your account.');
      } else {
        setDeleteError('Could not delete account right now. Nothing was deleted.');
      }
      setBusy(false);
    }
  };

  const syncLine =
    syncStatus === 'synced'
      ? `Saved to your account${lastSyncedAt ? ` · Last updated ${new Date(lastSyncedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : ''}`
      : syncStatus === 'syncing'
        ? 'Saving changes…'
        : syncStatus === 'offline'
          ? 'Offline — showing your saved copy on this device'
          : 'Saved automatically on this device';

  return (
    <AppShell
      active="profile"
      title="Profile & settings"
      intro="Without signing in, your list stays only on this device. Clearing browser data will delete it."
    >
      {!isLocalMode && <VerifyEmailBanner />}

      <div className="space-y-6">
        {isLocalMode && (
          <div className={CARD}>
            <h2 className="font-display font-bold text-[20px] text-black mb-1.5">
              Keep your list on all your devices
            </h2>
            <p className="text-[14.5px] leading-[1.6] text-black/80 mb-4 max-w-[60ch]">
              Without signing in, your list stays only on this device. Clearing browser data will delete it. Sign in with Google or email to see the same list on your phone and computer.
            </p>
            <a href="/auth" className={BTN_PRIMARY}>
              Sign in to see this everywhere
            </a>
          </div>
        )}

        <div className={CARD}>
          {!editing ? (
            <>
              <div className="mb-6 space-y-1">
                <p className="font-display font-bold text-[20px] text-black">
                  {profile?.displayName || user?.displayName || 'Your workspace'}
                </p>
                <p className="text-[14px] text-black/75">
                  {isLocalMode ? 'Browser storage' : user?.email}
                </p>
                <p className="text-[13px] text-black/70">{syncLine}</p>
                <p className="text-[13.5px] text-black pt-1">
                  Currency: <strong>{profile?.currency || 'INR'}</strong> · Monthly budget:{' '}
                  <strong className="font-mono">{profile?.monthlyBudget ?? 5000}</strong> · Saved:{' '}
                  <strong>{subscriptions.length}</strong>
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button type="button" className={BTN_SUBTLE} onClick={() => setEditing(true)}>
                  Edit settings
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className={BTN_SUBTLE}
                  onClick={() => void handleDownloadData()}
                >
                  Download my data
                </button>
                <label
                  className={`${BTN_SUBTLE} ${busy ? 'opacity-60 pointer-events-none' : ''}`}
                >
                  Restore my data
                  <input
                    ref={restoreInputRef}
                    type="file"
                    accept=".json,application/json"
                    disabled={busy}
                    onChange={(e) => void handleRestoreFile(e)}
                    className="sr-only"
                  />
                </label>
                <PWAInstallButton variant="card" />
                {!isLocalMode && (
                  <button type="button" className={BTN_SUBTLE} onClick={() => void signOut()}>
                    Sign out
                  </button>
                )}

                {!confirmDelete ? (
                  <button
                    type="button"
                    disabled={busy}
                    className={BTN_SUBTLE}
                    onClick={() => {
                      setConfirmDelete(true);
                      setDeletePassword('');
                      setDeleteError('');
                    }}
                  >
                    {isLocalMode ? 'Clear browser data' : 'Delete account & data'}
                  </button>
                ) : isLocalMode ? (
                  <div className="w-full mt-2 rounded-[14px] border border-black bg-white p-4 space-y-3">
                    <p className="text-[14px] text-black font-medium">
                      Clear all saved subscriptions and reminder preferences from this browser?
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDeleteLocalData()}
                        className={BTN_PRIMARY}
                      >
                        {busy ? 'Clearing…' : 'Yes, clear data'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmDelete(false)}
                        className={BTN_SUBTLE}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <form
                    onSubmit={handleDeleteAccount}
                    className="w-full mt-2 rounded-[14px] border border-black bg-white p-4 space-y-3"
                  >
                    <p className="text-[14px] text-black font-medium">
                      Confirm your identity to permanently delete your account and saved data.
                    </p>
                    {usesPassword ? (
                      <label className="block text-[13px] font-medium text-black max-w-sm">
                        Current password
                        <input
                          type="password"
                          autoComplete="current-password"
                          required={!usesGoogle}
                          disabled={busy}
                          value={deletePassword}
                          onChange={(e) => setDeletePassword(e.target.value)}
                          className={INPUT_CLASS}
                          placeholder="Enter your password"
                        />
                      </label>
                    ) : (
                      <p className="text-[13px] text-black">
                        A Google window will open to confirm it is you. Nothing is deleted if you cancel.
                      </p>
                    )}
                    {deleteError && (
                      <p role="alert" className="text-[13px] font-medium text-black underline underline-offset-2">
                        {deleteError}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button type="submit" disabled={busy} className={BTN_PRIMARY}>
                        {busy
                          ? 'Deleting…'
                          : usesGoogle && !usesPassword
                            ? 'Confirm with Google & delete'
                            : 'Delete account'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setConfirmDelete(false);
                          setDeletePassword('');
                          setDeleteError('');
                        }}
                        className={BTN_SUBTLE}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </>
          ) : (
            <form onSubmit={handleSave} className="grid sm:grid-cols-2 gap-4 max-w-xl text-[13px] font-medium text-black">
              <label className="sm:col-span-2">
                Display name (optional)
                <input
                  type="text"
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your name"
                  className={INPUT_CLASS}
                />
              </label>

              <label>
                Currency
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className={INPUT_CLASS}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Monthly budget
                <input
                  type="number"
                  min="0"
                  max="1000000"
                  value={monthlyBudget}
                  onChange={(e) => setMonthlyBudget(e.target.value)}
                  className={INPUT_CLASS}
                />
              </label>

              <div className="sm:col-span-2 flex flex-wrap gap-2.5 pt-2">
                <button type="submit" disabled={busy} className={BTN_PRIMARY}>
                  {busy ? 'Saving…' : 'Save settings'}
                </button>
                <button type="button" className={BTN_SUBTLE} onClick={() => setEditing(false)}>
                  Cancel
                </button>
              </div>
            </form>
          )}

          {statusMsg && (
            <p role="status" className="text-[13.5px] mt-4 font-medium text-black">
              {statusMsg}
            </p>
          )}
          {errorMsg && (
            <p role="alert" className="text-[13.5px] mt-4 font-medium text-black underline underline-offset-2">
              {errorMsg}
            </p>
          )}
        </div>
      </div>
    </AppShell>
  );
}
