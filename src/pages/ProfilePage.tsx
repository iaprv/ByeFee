import React, { useEffect, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { VerifyEmailBanner } from '../components/VerifyEmailBanner';
import { useAuth } from '../context/AuthContext';
import {
  buildExportPayload,
  createSubscription,
  getLegacyLocalData,
  importLegacyLocalData,
  MAX_SUBSCRIPTIONS,
  saveReminderSettings,
  updateUserProfile,
} from '../lib/dataService';
import {
  buildLocalExportPayload,
  deleteAllLocalData,
  importValidatedBackupToLocal,
  updateLocalProfile,
  validateAndParseBackupJson,
} from '../lib/localDataService';
import { CURRENCIES, CurrencyCode, downloadFile } from '../types';

const CARD = 'liquid-glass-card rounded-[20px] p-6 sm:p-8';
const BTN_PRIMARY =
  'liquid-glass-cta inline-flex items-center justify-center gap-2 rounded-[14px] px-5 py-3 text-[15px] font-medium text-white cursor-pointer disabled:opacity-60';
const BTN_SUBTLE =
  'liquid-glass-btn-subtle inline-flex items-center justify-center gap-2 rounded-[12px] px-4 py-2.5 text-[14px] font-medium text-black cursor-pointer disabled:opacity-60';
const INPUT_CLASS =
  'metallic-input mt-1.5 w-full rounded-[12px] px-4 py-2.5 text-[14px] font-normal';

export function ProfilePage() {
  const { user, isLocalMode, profile, subscriptions, refreshUserData, signOut, deleteAccount } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [monthlyBudget, setMonthlyBudget] = useState('5000');
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [legacyCount, setLegacyCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDisplayName(profile?.displayName || user?.displayName || '');
    setCurrency(profile?.currency || 'INR');
    setMonthlyBudget(String(profile?.monthlyBudget ?? 5000));
  }, [profile, user]);

  useEffect(() => {
    const legacy = getLegacyLocalData();
    setLegacyCount(Array.isArray(legacy?.subs) ? legacy.subs.length : 0);
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');

    const cleanName = displayName.trim();
    const cleanBudget = Math.max(0, Number(monthlyBudget) || 0);

    if (!isLocalMode && user && !user.emailVerified) {
      setErrorMsg('Verify your email before updating synced profile settings.');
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
      setStatusMsg('Profile updated.');
    } catch (err) {
      console.error(err);
      setErrorMsg(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportJson = async () => {
    setBusy(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const payload =
        isLocalMode || !user
          ? buildLocalExportPayload()
          : await buildExportPayload(user.uid);
      downloadFile('byefee-data.json', JSON.stringify(payload, null, 2), 'application/json');
      setStatusMsg(
        isLocalMode
          ? 'Exported JSON backup of your local ByeFee data.'
          : 'Exported JSON backup of your account data.'
      );
    } catch (err) {
      console.error(err);
      setErrorMsg('Could not export your data right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = async () => {
    setBusy(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const payload =
        isLocalMode || !user
          ? buildLocalExportPayload()
          : await buildExportPayload(user.uid);
      const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const header = ['Name', 'Category', 'Amount', 'Cycle', 'Trial', 'PayVia', 'NextDate', 'Status', 'Plan', 'ProofRef'];
      const rows = payload.subscriptions.map((s) =>
        [
          s.name,
          s.category,
          s.amount,
          s.billingCycle,
          s.trial ? 'yes' : 'no',
          s.payVia,
          s.nextRenewalDate,
          s.status,
          s.plan,
          s.proofRef,
        ]
          .map(escape)
          .join(',')
      );
      downloadFile('byefee-subscriptions.csv', [header.join(','), ...rows].join('\n'), 'text/csv');
      setStatusMsg('Exported CSV spreadsheet.');
    } catch (err) {
      console.error(err);
      setErrorMsg('Could not export CSV right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg('');
    setErrorMsg('');

    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Backup file is too large (max 5 MB).');
      e.target.value = '';
      return;
    }

    if (!isLocalMode && user && !user.emailVerified) {
      setErrorMsg('Verify your email before importing data into your synced account.');
      e.target.value = '';
      return;
    }

    setBusy(true);
    try {
      const rawText = await file.text();
      const validated = validateAndParseBackupJson(rawText);

      if (isLocalMode || !user) {
        const count = importValidatedBackupToLocal(validated);
        await refreshUserData();
        setStatusMsg(
          `Restored ${count} subscription${count === 1 ? '' : 's'} from your JSON backup on this device.`
        );
      } else {
        const available = Math.max(0, MAX_SUBSCRIPTIONS - subscriptions.length);
        const toAdd = validated.subscriptions.slice(0, available);
        let imported = 0;
        for (const item of toAdd) {
          await createSubscription(user.uid, {
            name: item.name,
            category: item.category,
            amount: item.amount,
            billingCycle: item.billingCycle,
            ...(item.billingIntervalMonths ? { billingIntervalMonths: item.billingIntervalMonths } : {}),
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
          imported += 1;
        }
        if (validated.reminders) {
          await saveReminderSettings({ ...validated.reminders, uid: user.uid });
        }
        await refreshUserData();
        const skipped = validated.subscriptions.length - imported;
        setStatusMsg(
          skipped > 0
            ? `Imported ${imported} subscription${imported === 1 ? '' : 's'} (${skipped} skipped due to the 100-item limit).`
            : `Imported ${imported} subscription${imported === 1 ? '' : 's'} into your synced account.`
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Could not import this JSON file. Please check that it is a valid ByeFee backup.'
      );
    } finally {
      setBusy(false);
      if (importInputRef.current) importInputRef.current.value = '';
    }
  };

  const handleImportLegacy = async () => {
    if (!user || !user.emailVerified) return;
    setBusy(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const count = await importLegacyLocalData(user.uid);
      await refreshUserData();
      setLegacyCount(0);
      setStatusMsg(`Imported ${count} item${count === 1 ? '' : 's'} into your account.`);
    } catch (err) {
      console.error(err);
      setErrorMsg('Could not import browser data.');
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
      setLegacyCount(0);
      setStatusMsg('Deleted all local ByeFee data and proof files from this device.');
    } catch (err) {
      console.error(err);
      setErrorMsg('Could not clear all local data.');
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
      setDeleteError('Enter your password to confirm it’s you.');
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
        setDeleteError('Incorrect password. Nothing was deleted.');
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setDeleteError('Google verification was cancelled. Nothing was deleted.');
      } else if (code === 'auth/popup-blocked') {
        setDeleteError('Popup was blocked by your browser. Allow popups and try again.');
      } else if (code === 'auth/requires-recent-login') {
        setDeleteError('Please sign out and sign in again before deleting your account.');
      } else {
        setDeleteError('Could not verify and delete your account. Nothing was deleted.');
      }
      setBusy(false);
    }
  };

  return (
    <AppShell
      active="profile"
      title="Profile & data"
      intro="Manage your preferences, download JSON backups, import saved data, or install ByeFee on your device."
    >
      {!isLocalMode && <VerifyEmailBanner />}

      <div className="space-y-5">
        <div className={CARD}>
          {!editing ? (
            <>
              <p className="font-display font-bold text-[22px] text-black">
                {profile?.displayName || user?.displayName || 'Local workspace'}
              </p>
              <p className="text-[13px] text-black mt-0.5 mb-1">
                {isLocalMode ? 'Saved privately in this browser (no account required)' : user?.email}
              </p>
              <p className="text-[12px] text-black mb-6">
                Currency: {profile?.currency || 'INR'} · Monthly budget:{' '}
                <span className="font-mono">{profile?.monthlyBudget ?? 5000}</span> ·{' '}
                {subscriptions.length} saved plan{subscriptions.length === 1 ? '' : 's'}
                {!isLocalMode ? ' · Synced with your ByeFee account' : ''}
              </p>

              <div className="flex flex-wrap gap-3">
                <button type="button" className={BTN_SUBTLE} onClick={() => setEditing(true)}>
                  Edit preferences
                </button>
                <button type="button" disabled={busy} className={BTN_SUBTLE} onClick={handleExportJson}>
                  Export JSON
                </button>
                <label className={`${BTN_SUBTLE} ${busy ? 'opacity-60 pointer-events-none' : ''}`}>
                  <span>Import JSON</span>
                  <input
                    ref={importInputRef}
                    type="file"
                    accept=".json,application/json"
                    disabled={busy}
                    onChange={(e) => void handleImportJsonFile(e)}
                    className="sr-only"
                  />
                </label>
                <button type="button" disabled={busy} className={BTN_SUBTLE} onClick={handleExportCsv}>
                  Export CSV
                </button>
                <PWAInstallButton variant="card" />

                {!isLocalMode && (
                  <button type="button" className={BTN_SUBTLE} onClick={() => void signOut()}>
                    Log out
                  </button>
                )}

                {!isLocalMode && legacyCount > 0 && user?.emailVerified && (
                  <button
                    type="button"
                    disabled={busy}
                    className={BTN_SUBTLE}
                    onClick={handleImportLegacy}
                  >
                    Import browser data ({legacyCount})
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
                    {isLocalMode ? 'Delete all my data' : 'Delete account & data'}
                  </button>
                ) : isLocalMode ? (
                  <div className="w-full mt-2 rounded-[14px] border border-black bg-white p-4 space-y-3">
                    <p className="text-[14px] text-black font-medium">
                      Permanently delete all subscriptions, reminder settings, and saved proof files from this browser?
                    </p>
                    <p className="text-[12.5px] text-black/75">
                      Export a JSON backup first if you want a copy. This cannot be undone.
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDeleteLocalData()}
                        className={BTN_PRIMARY}
                      >
                        {busy ? 'Deleting…' : 'Confirm & delete all data'}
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
                      Confirm it’s you before we permanently delete your account and all saved subscriptions.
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
                        A Google sign-in window will open to verify your identity first. Nothing is deleted if you cancel.
                      </p>
                    )}
                    {deleteError && (
                      <p role="alert" className="text-[13px] font-medium text-black underline underline-offset-2">
                        {deleteError}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="submit"
                        disabled={busy}
                        className={BTN_PRIMARY}
                      >
                        {busy
                          ? 'Verifying & deleting…'
                          : usesGoogle && !usesPassword
                            ? 'Verify with Google & delete'
                            : 'Confirm & delete everything'}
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
            <form onSubmit={handleSaveProfile} className="grid sm:grid-cols-2 gap-4 max-w-xl text-black">
              <label className="text-[13px] font-medium sm:col-span-2">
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

              <label className="text-[13px] font-medium">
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

              <label className="text-[13px] font-medium">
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

              <div className="sm:col-span-2 flex flex-wrap gap-3 pt-2">
                <button type="submit" disabled={busy} className={BTN_PRIMARY}>
                  {busy ? 'Saving…' : 'Save preferences'}
                </button>
                <button type="button" className={BTN_SUBTLE} onClick={() => setEditing(false)}>
                  Cancel
                </button>
              </div>
            </form>
          )}

          {statusMsg && (
            <p role="status" className="text-[13px] mt-4 font-medium text-black">
              {statusMsg}
            </p>
          )}
          {errorMsg && (
            <p
              role="alert"
              className="text-[13px] mt-4 font-medium text-black border border-black bg-white rounded-[10px] px-3 py-2"
            >
              {errorMsg}
            </p>
          )}
        </div>

        {isLocalMode && (
          <div className={CARD}>
            <h2 className="font-display font-bold text-[19px] text-black mb-1.5">
              Optional cloud sync
            </h2>
            <p className="text-[14px] leading-[1.55] text-black mb-4">
              ByeFee works completely offline and locally on this device. If you ever want to sync across phones and laptops, you can sign in with Google or email anytime.
            </p>
            <a href="#/auth" className={BTN_SUBTLE}>
              Sign in for cross-device sync
            </a>
          </div>
        )}
      </div>
    </AppShell>
  );
}
