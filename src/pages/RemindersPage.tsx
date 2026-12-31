import { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { VerifyEmailBanner } from '../components/VerifyEmailBanner';
import { useAuth } from '../context/AuthContext';
import { defaultReminders, saveReminderSettings } from '../lib/dataService';
import { defaultLocalReminders, saveLocalReminderSettings } from '../lib/localDataService';
import {
  cancelByDate,
  downloadIcsReminders,
  formatDisplayDate,
  formatReminderMessage,
  getTodayIso,
  getTodayStart,
  isSubCancelled,
} from '../types';

const CARD = 'liquid-glass-card rounded-[20px] p-6 sm:p-8';
const BTN_PRIMARY =
  'liquid-glass-cta inline-flex items-center justify-center gap-2 rounded-[14px] px-5 py-3 text-[15px] font-medium text-white cursor-pointer disabled:opacity-60';
const BTN_SUBTLE =
  'liquid-glass-btn-subtle inline-flex items-center justify-center gap-2 rounded-[12px] px-4 py-2.5 text-[14px] font-medium text-black cursor-pointer disabled:opacity-60';

export function RemindersPage() {
  const { user, isLocalMode, activeUid, dataLoading, dataError, profile, reminders, subscriptions, refreshUserData } = useAuth();
  const [statusMsg, setStatusMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const current = reminders ?? (isLocalMode ? defaultLocalReminders() : defaultReminders(activeUid));
  const currency = profile?.currency ?? 'INR';
  const nextSub = subscriptions.find(
    (s) => !isSubCancelled(s) && cancelByDate(s) >= getTodayStart()
  );

  const persistUpdate = async (patch: Partial<typeof current>) => {
    if (!isLocalMode && user && !user.emailVerified) {
      setStatusMsg('Verify your email to save synced reminder preferences.');
      return;
    }
    setSaving(true);
    setStatusMsg('');
    try {
      if (isLocalMode || !user) {
        saveLocalReminderSettings(patch);
      } else {
        await saveReminderSettings({ ...current, ...patch, uid: user.uid });
      }
      await refreshUserData();
    } catch (err) {
      console.error(err);
      setStatusMsg('Could not save reminder settings right now.');
    } finally {
      setSaving(false);
    }
  };

  const toggleLeadDay = (day: number, checked: boolean) => {
    const nextDays = checked
      ? Array.from(new Set([...current.leadDays, day])).sort((a, b) => b - a)
      : current.leadDays.filter((d) => d !== day);
    void persistUpdate({ leadDays: nextDays });
  };

  const handleDownloadIcs = () => {
    const selectedDays = Array.from(new Set([...current.leadDays.filter((d) => d > 0), 3, 1]));
    const ok = downloadIcsReminders(
      subscriptions,
      selectedDays,
      current.hinglish,
      currency
    );
    setStatusMsg(
      ok
        ? 'Downloaded .ics with 72h (decision window) and 24h (final cancel/skip window) alarms, payment rail, and revoke instructions for every upcoming renewal/trial end.'
        : 'Add an upcoming subscription first.'
    );
  };

  return (
    <AppShell
      active="reminders"
      title="Reminders"
      intro="Every .ics calendar export includes two alarms per renewal or trial end: 72 hours before (decision window) and 24 hours before (final cancel/skip window), plus the exact payment rail and revoke steps."
    >
      {!isLocalMode && <VerifyEmailBanner />}

      <div className="liquid-glass-card rounded-[20px] p-4 mb-6 text-[14px] text-black">
        <strong>Free calendar reminders today:</strong> Automated WhatsApp and email alerts are planned under{' '}
        <a href="#pricing" className="underline underline-offset-2 font-medium">
          ByeFee Plus
        </a>{' '}
        (coming soon, not on sale yet). For now, download the calendar file below to get alerts from your own calendar app, and check your{' '}
        <a href="#/dashboard" className="underline underline-offset-2 font-medium">
          Dashboard
        </a>{' '}
        for in-app alerts covering the next 7 days.
      </div>

      {dataError && (
        <div
          role="alert"
          className="liquid-glass-card rounded-[20px] p-5 mb-6 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-[14px] font-medium text-black">{dataError}</p>
          <button
            type="button"
            disabled={dataLoading}
            onClick={() => void refreshUserData()}
            className={BTN_SUBTLE}
          >
            {dataLoading ? 'Retrying…' : 'Retry'}
          </button>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        <div className={CARD}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="font-display font-bold text-[21px] text-black">
              Remind me before the cancel-by date
            </h2>
            {(current.leadDays.length !== 3 || ![7, 3, 1].every((d) => current.leadDays.includes(d))) && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void persistUpdate({ leadDays: [7, 3, 1] })}
                className="text-[12px] underline underline-offset-2 text-black cursor-pointer disabled:opacity-50"
              >
                Use 7, 3 &amp; 1 days
              </button>
            )}
          </div>
          <div className="space-y-2 text-[14px] text-black mb-5">
            {[7, 3, 1].map((day) => (
              <label key={day} className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={saving}
                  checked={current.leadDays.includes(day)}
                  onChange={(e) => toggleLeadDay(day, e.target.checked)}
                  className="accent-black w-4 h-4 rounded"
                />
                <span>
                  {day} day{day > 1 ? 's' : ''} before
                </span>
              </label>
            ))}

            <label className="flex items-center gap-2.5 pt-3 cursor-pointer">
              <input
                type="checkbox"
                disabled={saving}
                checked={current.hinglish}
                onChange={(e) => void persistUpdate({ hinglish: e.target.checked })}
                className="accent-black w-4 h-4 rounded"
              />
              <span>Hinglish messages</span>
            </label>
          </div>

          <div className="rounded-[12px] border border-black/15 bg-black/[0.03] p-4 mb-5 space-y-2">
            <p className="text-[11px] uppercase tracking-[0.05em] font-semibold text-black/65">
              Included in every .ics event
            </p>
            <ul className="text-[12.5px] text-black/75 space-y-1">
              <li>• <strong className="text-black">72h before:</strong> Decision window alarm</li>
              <li>• <strong className="text-black">24h before:</strong> Final cancel/skip window alarm</li>
              <li>• <strong className="text-black">Description:</strong> Payment rail, mandate ref, and revoke steps</li>
            </ul>
          </div>

          <p className="rounded-[12px] bg-white border border-black/15 p-4 text-[13px] mb-5 text-black">
            {nextSub
              ? formatReminderMessage(nextSub, current.hinglish, currency)
              : 'Add an upcoming subscription to preview your message.'}
          </p>

          <button type="button" className={BTN_PRIMARY} onClick={handleDownloadIcs}>
            Download calendar reminders (.ics)
          </button>

          <p role="status" className="text-[13px] mt-3 font-medium text-black">
            {statusMsg}
          </p>
          <p className="text-[11px] text-black/65 mt-2">
            Works with Google Calendar, Apple Calendar, and Outlook. Re-export after editing a subscription or adding a new trial.
          </p>
        </div>

        <div className={CARD}>
          <h2 className="font-display font-bold text-[21px] text-black mb-3">
            Monthly AutoPay checkup
          </h2>
          <ol className="list-decimal pl-5 space-y-2 text-[14px] text-black mb-5">
            <li>Open a UPI app that offers NPCI’s MyUPI, such as BHIM, PhonePe or Paytm.</li>
            <li>Open MyUPI from its help section and view your AutoPay mandates.</li>
            <li>Add anything missing to ByeFee. Cancel what you don’t need.</li>
          </ol>

          <button
            type="button"
            disabled={saving}
            className={BTN_SUBTLE}
            onClick={() => void persistUpdate({ lastCheckup: getTodayIso() })}
          >
            I finished this month’s checkup
          </button>

          {current.lastCheckup && (
            <p className="text-[12px] mt-3 text-black">
              Last done: <span className="font-mono">{formatDisplayDate(current.lastCheckup)}</span>
            </p>
          )}
        </div>

        <div className={`${CARD} md:col-span-2 flex flex-wrap items-center justify-between gap-4`}>
          <div className="space-y-1 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display font-bold text-[20px] text-black">
                WhatsApp &amp; email alerts
              </h2>
              <span className="rounded-full accent-blue-solid px-2.5 py-0.5 text-[11px] font-medium">
                ByeFee Plus · Coming soon
              </span>
            </div>
            <p className="text-[14px] text-black/75">
              Automated renewal and trial-end alerts sent to your WhatsApp and email before you are charged. Planned at{' '}
              <strong className="font-mono text-black">₹49/mo</strong> or{' '}
              <strong className="font-mono text-black">₹499/yr</strong> — no billing is live yet.
            </p>
          </div>
          <a href="#pricing" className={BTN_SUBTLE}>
            View plan details
          </a>
        </div>
      </div>
    </AppShell>
  );
}
