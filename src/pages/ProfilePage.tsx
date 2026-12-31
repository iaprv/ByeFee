import React, { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { VerifyEmailBanner } from '../components/VerifyEmailBanner';
import { useAuth } from '../context/AuthContext';
import { buildExportPayload, updateUserProfile } from '../lib/dataService';
import {
  buildLocalExportPayload,
  deleteAllLocalData,
  updateLocalProfile,
} from '../lib/localDataService';
import {
  CURRENCIES,
  CurrencyCode,
  downloadFile,
  formatCycleLabel,
  formatDisplayDate,
  getPaymentRail,
  getPaymentRailLabel,
  getTodayIso,
  isSubCancelled,
} from '../types';

const CARD = 'liquid-glass-card rounded-[20px] p-6 sm:p-8';
const BTN_PRIMARY =
  'liquid-glass-cta inline-flex items-center justify-center rounded-[12px] px-5 py-2.5 text-[14px] font-medium text-white cursor-pointer disabled:opacity-60';
const BTN_SUBTLE =
  'liquid-glass-btn-subtle inline-flex items-center justify-center rounded-[12px] px-3.5 py-2 text-[13px] font-medium text-black cursor-pointer disabled:opacity-60';
const INPUT_CLASS =
  'metallic-input mt-1.5 w-full rounded-[12px] px-3.5 py-2.5 text-[14px] font-normal text-black';

function csvCell(val: string | number | boolean | undefined): string {
  const str = String(val ?? '');
  return `"${str.replace(/"/g, '""')}"`;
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
      setErrorMsg('Please verify your email address before saving synced profile settings.');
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

  const handleDownloadCsv = async () => {
    setBusy(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const payload =
        isLocalMode || !user
          ? buildLocalExportPayload()
          : await buildExportPayload(user.uid);
      const header = [
        'Name',
        'Category',
        'Amount',
        'Currency',
        'How often',
        'Next payment date',
        'Paid with',
        'Status',
        'Free trial',
      ].join(',');
      const rows = payload.subscriptions.map((sub) =>
        [
          csvCell(sub.name),
          csvCell(sub.category),
          csvCell(sub.amount),
          csvCell(payload.profile?.currency || profile?.currency || 'INR'),
          csvCell(formatCycleLabel(sub.billingCycle, sub.billingIntervalMonths)),
          csvCell(formatDisplayDate(sub.nextRenewalDate)),
          csvCell(getPaymentRailLabel(getPaymentRail(sub))),
          csvCell(isSubCancelled(sub) ? 'Cancelled' : 'Active'),
          csvCell(sub.trial ? 'Yes' : 'No'),
        ].join(',')
      );
      downloadFile(
        `byefee-subscriptions-${getTodayIso()}.csv`,
        [header, ...rows].join('\n'),
        'text/csv;charset=utf-8'
      );
      setStatusMsg('Downloaded your subscription list for Excel or Google Sheets.');
    } catch {
      setErrorMsg('Could not download your list right now.');
    } finally {
      setBusy(false);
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
      window.location.hash = '#home';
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
      ? `Synced automatically${lastSyncedAt ? ` · Last updated ${new Date(lastSyncedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : ''}`
      : syncStatus === 'syncing'
        ? 'Syncing changes…'
        : syncStatus === 'offline'
          ? 'Offline — showing your saved browser copy'
          : 'Saved automatically in this browser';

  return (
    <AppShell
      active="profile"
      title="Profile & settings"
      intro="Everything saves automatically in your browser. Sign in if you want your list synced across devices."
    >
      {!isLocalMode && <VerifyEmailBanner />}

      <div className="space-y-6">
        {isLocalMode && (
          <div className={CARD}>
            <h2 className="font-display font-bold text-[20px] text-black mb-1.5">
              Sync across your devices
            </h2>
            <p className="text-[14.5px] leading-[1.6] text-black/80 mb-4 max-w-[60ch]">
              Right now your list is saved automatically in this browser. Sign in with Google or email to back it up and keep it synced on your phone and laptop.
            </p>
            <a href="#/auth" className={BTN_PRIMARY}>
              Sign in to sync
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
                  onClick={() => void handleDownloadCsv()}
                >
                  Download list (Excel/CSV)
                </button>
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
                      Confirm your identity to permanently delete your synced account and data.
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
