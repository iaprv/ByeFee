import React, { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ModalDialog } from '../components/ModalDialog';
import { VerifyEmailBanner } from '../components/VerifyEmailBanner';
import { useAuth } from '../context/AuthContext';
import { findGuideForSubscriptionName, MYUPI_NOTE } from '../data/guides';
import {
  deleteSubscription,
  dismissPriceRiseAlert,
  listSubscriptionEvents,
  toggleSubscriptionCancelled,
  toggleSubscriptionPlan,
  updateSubscriptionDetails,
  updateSubscriptionPrice,
} from '../lib/dataService';
import {
  deleteLocalSubscription,
  dismissLocalPriceRiseAlert,
  listLocalSubscriptionEvents,
  toggleLocalSubscriptionCancelled,
  toggleLocalSubscriptionPlan,
  updateLocalSubscriptionDetails,
  updateLocalSubscriptionPrice,
} from '../lib/localDataService';
import {
  deleteDeviceProof,
  DeviceProofRecord,
  formatFileSize,
  getDeviceProof,
  MAX_LOCAL_PROOF_BYTES,
  saveDeviceProof,
} from '../lib/localProofStore';
import {
  BillingCycle,
  buildComplaintDraft,
  CATEGORIES,
  CURRENCIES,
  dateToIso,
  downloadComplaintDraft,
  downloadFollowUpIcs,
  findDuplicateActivePlans,
  formatCycleLabel,
  formatDisplayDate,
  formatMoney,
  formatPaymentRailBadge,
  getCancelStatus,
  getPaymentRail,
  getPriceRiseInfo,
  getTodayIso,
  getTrialCountdown,
  isSubCancelled,
  isValidIsoDate,
  nextPaymentDate,
  PAYMENT_RAIL_META,
  PAYMENT_RAILS,
  PaymentRail,
  paymentRailToPayVia,
  SubscriptionCategory,
  SubscriptionEvent,
  toAnnualAmount,
  toMonthlyAmount,
  UPI_APP_TAGS,
  UPIAppTag,
  UPICapType,
} from '../types';

interface SubscriptionDetailPageProps {
  id: string;
}

const CARD = 'liquid-glass-card rounded-[20px] p-6 sm:p-8';
const BTN_SUBTLE =
  'liquid-glass-btn-subtle inline-flex items-center justify-center gap-2 rounded-[12px] px-4 py-2.5 text-[14px] font-medium text-black cursor-pointer disabled:opacity-60';
const INPUT_CLASS =
  'metallic-input mt-1.5 w-full rounded-[12px] px-4 py-2.5 text-[14px] font-normal';

export function SubscriptionDetailPage({ id }: SubscriptionDetailPageProps) {
  const { user, isLocalMode, activeUid, dataLoading, dataError, profile, subscriptions, refreshUserData } = useAuth();
  const [events, setEvents] = useState<SubscriptionEvent[]>([]);
  const [proofStatus, setProofStatus] = useState('');
  const [localProof, setLocalProof] = useState<DeviceProofRecord | null>(null);
  const [chargeDate, setChargeDate] = useState(getTodayIso());
  const [transactionRef, setTransactionRef] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState<SubscriptionCategory>('Other');
  const [editDate, setEditDate] = useState('');
  const [editInitialDate, setEditInitialDate] = useState('');
  const [editCycle, setEditCycle] = useState<BillingCycle>('monthly');
  const [editUseCustomMonths, setEditUseCustomMonths] = useState(false);
  const [editCustomMonths, setEditCustomMonths] = useState<number>(1);
  const [editPaymentRail, setEditPaymentRail] = useState<PaymentRail>('UPI AutoPay');
  const [editUpiApp, setEditUpiApp] = useState<UPIAppTag | ''>('');
  const [editMandateRef, setEditMandateRef] = useState('');
  const [editUpiCapType, setEditUpiCapType] = useState<UPICapType>('fixed');
  const [editMandateValidUntil, setEditMandateValidUntil] = useState('');
  const [editTrial, setEditTrial] = useState(false);
  const [editError, setEditError] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  const sub = useMemo(() => subscriptions.find((s) => s.id === id), [subscriptions, id]);
  const currency = profile?.currency ?? 'INR';
  const currencySymbol = CURRENCIES.find((c) => c.code === currency)?.symbol ?? '₹';

  useEffect(() => {
    if (!id) return;
    let active = true;
    void getDeviceProof(activeUid, id).then((record) => {
      if (active) setLocalProof(record);
    });
    if (isLocalMode || !user) {
      setEvents(listLocalSubscriptionEvents(id));
    } else if (user.emailVerified) {
      void listSubscriptionEvents(user.uid, id)
        .then((list) => {
          if (active) setEvents(list);
        })
        .catch((err) => console.error('Failed to load events', err));
    }
    return () => {
      active = false;
    };
  }, [activeUid, isLocalMode, user, id, subscriptions]);

  const complaint = useMemo(
    () =>
      sub
        ? buildComplaintDraft(sub, currency, {
            chargeDate,
            transactionRef,
            proofRef: localProof?.name || sub.proofRef,
          })
        : null,
    [sub, currency, chargeDate, transactionRef, localProof?.name]
  );

  if (!sub) {
    if (dataLoading) {
      return (
        <AppShell active="dashboard" title="Loading…">
          <p className="text-[15px] text-black">Fetching subscription details…</p>
        </AppShell>
      );
    }
    if (dataError) {
      return (
        <AppShell active="dashboard" title="Could not load subscription">
          <div role="alert" className="liquid-glass-card rounded-[20px] p-6 space-y-4">
            <p className="text-[15px] font-medium text-black">{dataError}</p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void refreshUserData()}
                className={BTN_SUBTLE}
              >
                Retry
              </button>
              <a href="#/dashboard" className={BTN_SUBTLE}>
                Back to dashboard
              </a>
            </div>
          </div>
        </AppShell>
      );
    }
    return (
      <AppShell active="dashboard" title="Not found">
        <a href="#/dashboard" className={BTN_SUBTLE}>
          Back to dashboard
        </a>
      </AppShell>
    );
  }

  const cancelled = isSubCancelled(sub);
  const status = getCancelStatus(sub);
  const trialInfo = getTrialCountdown(sub);
  const priceRise = getPriceRiseInfo(sub);
  const duplicateOthers = !cancelled ? findDuplicateActivePlans(subscriptions, sub.name, sub.id) : [];
  const rail = getPaymentRail(sub);
  const railMeta = PAYMENT_RAIL_META[rail];
  const railBadge = formatPaymentRailBadge(sub);
  const cancelSteps = railMeta.steps;
  const monthlyAvg = toMonthlyAmount(sub.amount, sub.billingCycle, sub.billingIntervalMonths);
  const annualAvg = toAnnualAmount(sub.amount, sub.billingCycle, sub.billingIntervalMonths);
  const cycleLabel = formatCycleLabel(sub.billingCycle, sub.billingIntervalMonths);
  const matchedGuide = findGuideForSubscriptionName(sub.name);
  const guideHref = matchedGuide ? `#/guides/${matchedGuide.slug}` : '#/guides';

  const handleDismissPriceRise = async () => {
    setBusy(true);
    try {
      if (isLocalMode || !user) {
        dismissLocalPriceRiseAlert(sub.id);
      } else {
        await dismissPriceRiseAlert(user.uid, sub.id);
      }
      await refreshUserData();
    } catch (err) {
      console.error(err);
      setProofStatus('Could not dismiss alert.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleCancel = async () => {
    setBusy(true);
    try {
      if (isLocalMode || !user) {
        toggleLocalSubscriptionCancelled(sub.id, !cancelled, sub.amount);
      } else {
        await toggleSubscriptionCancelled(user.uid, sub.id, !cancelled, sub.amount);
      }
      await refreshUserData();
    } catch (err) {
      console.error(err);
      setProofStatus('Could not update status. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePlan = async () => {
    setBusy(true);
    try {
      const nextPlan = sub.plan === 'keep' ? 'cancel' : 'keep';
      if (isLocalMode || !user) {
        toggleLocalSubscriptionPlan(sub.id, nextPlan);
      } else {
        await toggleSubscriptionPlan(user.uid, sub.id, nextPlan);
      }
      await refreshUserData();
    } catch (err) {
      console.error(err);
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    setBusy(true);
    try {
      if (isLocalMode || !user) {
        await deleteLocalSubscription(sub.id);
      } else {
        await deleteSubscription(user.uid, sub.id);
      }
      await refreshUserData();
      window.location.hash = '#/dashboard';
    } catch (err) {
      console.error(err);
      setProofStatus('Could not remove subscription.');
      setBusy(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_LOCAL_PROOF_BYTES) {
      setProofStatus('Choose a file under 5 MB. Proofs stay strictly on this device.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result);
      const savedOn = getTodayIso();
      const savedLocal = await saveDeviceProof(activeUid, sub.id, {
        name: file.name,
        type: file.type,
        size: file.size,
        savedOn,
        dataUrl,
      });
      if (savedLocal) {
        setLocalProof({
          key: `${activeUid}-${sub.id}`,
          name: file.name,
          type: file.type,
          size: file.size,
          savedOn,
          dataUrl,
        });
        setProofStatus(
          'Saved strictly on this device. Nothing was uploaded to the cloud. Download a copy to keep it safe.'
        );
      } else {
        setProofStatus(
          'Could not save on this device (browser storage may be full or blocked). Keep the original file safe.'
        );
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveProof = async () => {
    await deleteDeviceProof(activeUid, sub.id);
    setLocalProof(null);
    setProofStatus('Removed proof copy from this device.');
  };

  const handleUpdatePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(newPrice);
    if (!Number.isFinite(numeric) || numeric <= 0 || numeric === sub.amount) return;
    setBusy(true);
    try {
      if (isLocalMode || !user) {
        updateLocalSubscriptionPrice(sub.id, numeric, sub.amount);
      } else {
        await updateSubscriptionPrice(user.uid, sub.id, numeric, sub.amount);
      }
      setNewPrice('');
      await refreshUserData();
    } catch (err) {
      console.error(err);
      setProofStatus('Could not update price.');
    } finally {
      setBusy(false);
    }
  };

  const openEditModal = () => {
    const displayedDate = dateToIso(nextPaymentDate(sub));
    setEditName(sub.name);
    setEditCategory(sub.category);
    setEditDate(displayedDate);
    setEditInitialDate(displayedDate);
    setEditCycle(sub.billingCycle);
    setEditUseCustomMonths(Boolean(sub.billingIntervalMonths));
    setEditCustomMonths(sub.billingIntervalMonths ?? 1);
    setEditPaymentRail(getPaymentRail(sub));
    setEditUpiApp(sub.upiApp ?? '');
    setEditMandateRef(sub.mandateRef ?? '');
    setEditUpiCapType(sub.upiCapType ?? 'fixed');
    setEditMandateValidUntil(sub.mandateValidUntil ?? '');
    setEditTrial(sub.trial);
    setEditError('');
    setEditOpen(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditError('');

    if (!isLocalMode && user && !user.emailVerified) {
      setEditError('Please verify your email address before editing synced subscriptions.');
      return;
    }

    const cleanName = editName.trim();
    if (!cleanName) {
      setEditError('Please enter a subscription or trial name.');
      return;
    }
    if (!isValidIsoDate(editDate)) {
      setEditError('Choose a valid next payment or trial end date.');
      return;
    }

    const nextInterval =
      editUseCustomMonths && editCycle !== 'weekly'
        ? Math.max(1, Math.min(12, editCustomMonths))
        : undefined;

    // Preserve the original billing day/anchor date if date and cycle are unchanged.
    const nextRenewalDate =
      editDate === editInitialDate &&
      editCycle === sub.billingCycle &&
      nextInterval === sub.billingIntervalMonths
        ? sub.nextRenewalDate
        : editDate;

    const currentRail = getPaymentRail(sub);
    const changes: string[] = [];
    if (cleanName !== sub.name) changes.push(`Name: ${sub.name} → ${cleanName}`);
    if (editCategory !== sub.category) changes.push(`Category: ${sub.category} → ${editCategory}`);
    if (editCycle !== sub.billingCycle || nextInterval !== sub.billingIntervalMonths) {
      changes.push(
        `Cycle: ${formatCycleLabel(sub.billingCycle, sub.billingIntervalMonths)} → ${formatCycleLabel(editCycle, nextInterval)}`
      );
    }
    if (nextRenewalDate !== sub.nextRenewalDate) changes.push(`Next date: ${nextRenewalDate}`);
    if (editPaymentRail !== currentRail) {
      changes.push(`Payment rail: ${currentRail} → ${editPaymentRail}`);
    }
    if (
      editPaymentRail === 'UPI AutoPay' &&
      (editUpiApp !== (sub.upiApp ?? '') ||
        editMandateRef.trim() !== (sub.mandateRef ?? '') ||
        editUpiCapType !== (sub.upiCapType ?? 'fixed') ||
        editMandateValidUntil !== (sub.mandateValidUntil ?? ''))
    ) {
      changes.push('Updated UPI AutoPay mandate details');
    }
    if (editTrial !== sub.trial) {
      changes.push(editTrial ? 'Marked as free trial' : 'Converted to paid subscription');
    }

    if (changes.length === 0) {
      setEditOpen(false);
      return;
    }

    setEditSaving(true);
    try {
      const updatePayload = {
        name: cleanName,
        category: editCategory,
        nextRenewalDate,
        billingCycle: editCycle,
        billingIntervalMonths: nextInterval,
        paymentRail: editPaymentRail,
        payVia: paymentRailToPayVia(editPaymentRail),
        upiApp: editPaymentRail === 'UPI AutoPay' && editUpiApp ? editUpiApp : undefined,
        mandateRef: editPaymentRail === 'UPI AutoPay' ? editMandateRef.trim() : undefined,
        upiCapType: editPaymentRail === 'UPI AutoPay' ? editUpiCapType : undefined,
        mandateValidUntil:
          editPaymentRail === 'UPI AutoPay' ? editMandateValidUntil : undefined,
        payViaChanged: editPaymentRail !== currentRail,
        trial: editTrial,
        amount: sub.amount,
        details: changes.join('; '),
      };
      if (isLocalMode || !user) {
        updateLocalSubscriptionDetails(sub.id, updatePayload);
      } else {
        await updateSubscriptionDetails(user.uid, sub.id, updatePayload);
      }
      await refreshUserData();
      setEditOpen(false);
    } catch (err) {
      console.error('Failed to update subscription', err);
      setEditError('Could not save your changes right now. Please try again.');
    } finally {
      setEditSaving(false);
    }
  };

  return (
    <AppShell
      active="dashboard"
      title={sub.name}
      intro={`${formatMoney(sub.amount, currency)} ${cycleLabel} · ${railBadge} · ${status.text}`}
    >
      {!isLocalMode && <VerifyEmailBanner />}

      {trialInfo && (
        <div
          role="alert"
          className="liquid-glass-card rounded-[20px] p-4 mb-5 flex flex-wrap items-center justify-between gap-2"
        >
          <p className="text-[14px] font-medium text-black">
            <strong>Free trial · {trialInfo.countdownLabel}.</strong> {trialInfo.warningText}
          </p>
        </div>
      )}

      {priceRise && (
        <div
          role="alert"
          className="liquid-glass-card rounded-[20px] p-4 mb-5 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-[14px] font-medium text-black">
            <strong>Price rise alert:</strong> {formatMoney(priceRise.previousAmount, currency)} →{' '}
            {formatMoney(priceRise.currentAmount, currency)} (extra{' '}
            <strong>{formatMoney(priceRise.extraPerYear, currency)}/year</strong>).
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDismissPriceRise()}
            className={BTN_SUBTLE}
          >
            Dismiss
          </button>
        </div>
      )}

      {duplicateOthers.length > 0 && (
        <div role="status" className="liquid-glass-card rounded-[20px] p-4 mb-5 text-[14px] text-black">
          <strong>Duplicate plan notice:</strong> You also have {duplicateOthers.length} other active{' '}
          {duplicateOthers.length === 1 ? 'entry' : 'entries'} named “{sub.name}”.
        </div>
      )}

      {/* Mandate & Normalized Cost Summary */}
      <div className="liquid-glass-card rounded-[20px] p-5 sm:p-6 mb-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="sm:col-span-2 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-[7px] border border-black/25 bg-black/[0.04] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-black">
              {railBadge}
            </span>
            {sub.upiCapType && rail === 'UPI AutoPay' && (
              <span className="inline-flex items-center rounded-[7px] border border-black/15 bg-white px-2 py-0.5 text-[11px] text-black/70 capitalize">
                {sub.upiCapType} cap
              </span>
            )}
          </div>
          <p className="text-[13px] font-medium text-black">{railMeta.revokePath}</p>
          {(sub.mandateRef || sub.mandateValidUntil) && (
            <p className="text-[12px] text-black/65 font-mono">
              {sub.mandateRef ? `Ref: ${sub.mandateRef}` : ''}
              {sub.mandateRef && sub.mandateValidUntil ? ' · ' : ''}
              {sub.mandateValidUntil ? `Valid until ${formatDisplayDate(sub.mandateValidUntil)}` : ''}
            </p>
          )}
        </div>
        <div className="rounded-[12px] border border-black/15 bg-black/[0.03] px-4 py-3">
          <span className="block text-[10px] uppercase tracking-[0.05em] text-black/60">
            Monthly normalized
          </span>
          <span className="font-mono font-bold text-[19px] text-black tabular-nums">
            {formatMoney(monthlyAvg, currency)}
          </span>
        </div>
        <div className="rounded-[12px] border border-black/15 bg-black/[0.03] px-4 py-3">
          <span className="block text-[10px] uppercase tracking-[0.05em] text-black/60">
            Annual normalized
          </span>
          <span className="font-mono font-bold text-[19px] text-black tabular-nums">
            {formatMoney(annualAvg, currency)}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 mb-6">
        <button
          type="button"
          disabled={busy}
          className={BTN_SUBTLE}
          onClick={openEditModal}
        >
          Edit
        </button>

        <button
          type="button"
          disabled={busy}
          className={BTN_SUBTLE}
          onClick={handleToggleCancel}
        >
          {cancelled ? 'Restore' : 'I cancelled it'}
        </button>

        <button
          type="button"
          disabled={busy}
          className={BTN_SUBTLE}
          onClick={handleTogglePlan}
        >
          Plan: {sub.plan === 'keep' ? 'Keeping' : 'Cancel before charge'} (change)
        </button>

        {!confirmRemove ? (
          <button
            type="button"
            disabled={busy}
            className={BTN_SUBTLE}
            onClick={() => setConfirmRemove(true)}
          >
            Remove
          </button>
        ) : (
          <div className="inline-flex items-center gap-2 rounded-[12px] border border-black bg-white px-3 py-1.5">
            <span className="text-[13px] text-black font-medium">
              Remove {sub.name}?
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={handleRemove}
              className="text-[13px] font-semibold text-black underline cursor-pointer"
            >
              Confirm
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmRemove(false)}
              className="text-[13px] text-black cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className={CARD}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="font-display font-bold text-[21px] text-black">
              {sub.trial ? 'Trial exit plan' : 'How to cancel'}
            </h2>
            {matchedGuide && (
              <span className="text-[10px] uppercase tracking-[0.04em] border border-black/25 px-2 py-0.5 rounded-full text-black">
                {matchedGuide.verified ? 'Verified' : 'Not yet verified'}
              </span>
            )}
          </div>
          <ol className="list-decimal pl-5 space-y-2 text-[14px] text-black">
            {cancelSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>

          {sub.payVia === 'UPI AutoPay' && (
            <div className="mt-4 pt-4 border-t border-black/[0.1] space-y-2">
              <h3 className="font-display font-bold text-[15px] text-black">
                {MYUPI_NOTE.title}
              </h3>
              <p className="text-[13px] text-black">{MYUPI_NOTE.intro}</p>
              <ol className="list-decimal pl-5 space-y-1 text-[13px] text-black">
                {MYUPI_NOTE.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
          )}

          <p className="text-[12px] text-black mt-4">
            General steps. Menus can differ by app.{' '}
            {!cancelled && (
              <>
                Next payment:{' '}
                <span className="font-mono">{formatDisplayDate(nextPaymentDate(sub))}</span>.
              </>
            )}
          </p>

          <a href={guideHref} className={`${BTN_SUBTLE} mt-4`}>
            {matchedGuide ? `Open ${matchedGuide.name} cancel guide` : 'Open cancel guides'}
          </a>
        </div>

        <div className={CARD}>
          <h2 className="font-display font-bold text-[21px] text-black mb-2">
            Cancellation proof (this device only)
          </h2>
          <p className="text-[13px] leading-[1.5] text-black mb-4">
            Proof files stay strictly on this device in browser storage. <strong>No cloud uploads.</strong> Clearing your browser data removes it, so download a copy to keep safe.
          </p>
          <label className="block text-[13px] font-medium text-black">
            Save a cancellation screenshot, PDF, or email (under 5 MB)
            <input
              type="file"
              accept="image/*,.pdf,.eml,.txt"
              onChange={handleFileChange}
              className={INPUT_CLASS}
            />
          </label>

          {localProof ? (
            <div className="mt-4 rounded-[14px] border border-black/20 bg-white p-4 space-y-3">
              <div className="min-w-0">
                <p className="font-semibold text-[14px] text-black break-all">{localProof.name}</p>
                <p className="text-[11px] text-black mt-0.5">
                  Stored on this device only
                  {localProof.size ? ` · ${formatFileSize(localProof.size)}` : ''}
                  {localProof.savedOn ? (
                    <>
                      {' · '}
                      <span className="font-mono">{formatDisplayDate(localProof.savedOn)}</span>
                    </>
                  ) : ''}
                </p>
              </div>
              {localProof.type.startsWith('image/') && (
                <img
                  src={localProof.dataUrl}
                  alt={`Saved cancellation proof: ${localProof.name}`}
                  className="max-h-48 w-auto rounded-[10px] border border-black/15"
                />
              )}
              <div className="flex flex-wrap gap-2">
                <a
                  href={localProof.dataUrl}
                  download={localProof.name}
                  className={BTN_SUBTLE}
                >
                  Download copy
                </a>
                <button
                  type="button"
                  onClick={() => void handleRemoveProof()}
                  className={BTN_SUBTLE}
                >
                  Remove from device
                </button>
              </div>
            </div>
          ) : sub.proofRef ? (
            <p className="mt-3 text-[13px] text-black">
              Earlier reference note: <strong className="text-black">{sub.proofRef}</strong>
              {sub.proofDate ? ` (${formatDisplayDate(sub.proofDate)})` : ''}. No file is stored on this device.
            </p>
          ) : (
            <p className="mt-3 text-[13px] text-black">No proof saved on this device yet.</p>
          )}

          {proofStatus && (
            <p role="status" className="text-[13px] mt-3 text-black font-medium">
              {proofStatus}
            </p>
          )}
        </div>

        {/* Charged anyway complaint draft & follow-up schedule */}
        {complaint && (() => {
          const handleCopyDraft = async () => {
            try {
              await navigator.clipboard.writeText(complaint.body);
              setCopyStatus('Copied complaint draft to clipboard.');
            } catch {
              setCopyStatus('Could not copy automatically — select the text or download .txt.');
            }
          };
          return (
            <div className={`${CARD} md:col-span-2`}>
              <h2 className="font-display font-bold text-[21px] text-black mb-1">
                Charged anyway?
              </h2>
              <p className="text-[14px] text-black mb-4">
                Build a complaint draft from your saved details with clear follow-up dates. Nothing is sent automatically.
              </p>

              <div className="grid sm:grid-cols-2 gap-4 mb-4">
                <label className="text-[13px] font-medium text-black">
                  Date charged
                  <input
                    type="date"
                    value={chargeDate}
                    onChange={(e) => setChargeDate(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="text-[13px] font-medium text-black">
                  Transaction / UTR reference (optional)
                  <input
                    type="text"
                    maxLength={80}
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    placeholder="From your bank or UPI receipt"
                    className={INPUT_CLASS}
                  />
                </label>
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <p className="text-[11px] uppercase tracking-[0.05em] font-semibold text-black">
                    Draft message preview
                  </p>
                  <pre className="rounded-[12px] border border-black/15 bg-white p-4 font-sans text-[12.5px] leading-[1.55] text-black whitespace-pre-wrap break-words max-h-72 overflow-y-auto">
                    {complaint.body}
                  </pre>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={BTN_SUBTLE}
                      onClick={() => void handleCopyDraft()}
                    >
                      Copy draft
                    </button>
                    <button
                      type="button"
                      className={BTN_SUBTLE}
                      onClick={() =>
                        downloadComplaintDraft(sub, currency, {
                          chargeDate,
                          transactionRef,
                          proofRef: localProof?.name || sub.proofRef,
                        })
                      }
                    >
                      Download draft (.txt)
                    </button>
                  </div>
                  {copyStatus && (
                    <p role="status" className="text-[13px] font-medium text-black">
                      {copyStatus}
                    </p>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] uppercase tracking-[0.05em] font-semibold text-black">
                      Follow-up dates
                    </p>
                    <button
                      type="button"
                      className={BTN_SUBTLE}
                      onClick={() => downloadFollowUpIcs(sub, complaint.followUps)}
                    >
                      Add follow-ups to calendar (.ics)
                    </button>
                  </div>
                  <ol className="space-y-2.5">
                    {complaint.followUps.map((f) => (
                      <li
                        key={f.label}
                        className="rounded-[12px] border border-black/15 bg-white p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[13.5px] text-black">{f.label}</span>
                          <span className="font-mono text-[12px] font-medium text-black">
                            {f.displayDate}
                          </span>
                        </div>
                        <p className="text-[13px] text-black mt-1">{f.note}</p>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          );
        })()}

        <div className={`${CARD} md:col-span-2`}>
          <h2 className="font-display font-bold text-[21px] text-black mb-3">Price memory</h2>
          {events.length === 0 ? (
            <p className="text-[14px] text-black mb-4">
              Current price:{' '}
              <span className="font-mono font-semibold">{formatMoney(sub.amount, currency)}</span>
            </p>
          ) : (
            <ul className="text-[13px] space-y-1.5 mb-4 text-black">
              {events.map((evt) => (
                <li key={evt.id}>
                  <span className="font-mono font-semibold text-black">{formatDisplayDate(evt.eventDate)}</span>:{' '}
                  <span className="font-mono">{formatMoney(evt.amount, currency)}</span> —{' '}
                  <span className="text-black">{evt.title}</span>
                  {evt.details ? (
                    <span className="block text-[12px] text-black/70 pl-0 sm:pl-2">
                      {evt.details}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={handleUpdatePrice} className="flex flex-wrap items-end gap-3">
            <label className="text-[13px] font-medium text-black">
              New price in {currencySymbol}
              <input
                name="price"
                type="number"
                min="1"
                max="100000"
                step="0.01"
                required
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                className={INPUT_CLASS}
              />
            </label>
            <button type="submit" disabled={busy} className={BTN_SUBTLE}>
              Update price
            </button>
          </form>
        </div>
      </div>

      {editOpen && (
        <ModalDialog
          title="Edit subscription"
          onClose={() => {
            if (!editSaving) setEditOpen(false);
          }}
        >
          <form onSubmit={handleSaveEdit} className="grid grid-cols-2 gap-4 text-[13px] font-medium text-black">
            <label className="col-span-2 sm:col-span-1">
              Name
              <input
                name="name"
                required
                pattern=".*\S.*"
                maxLength={80}
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className={INPUT_CLASS}
              />
            </label>

            <label className="col-span-2 sm:col-span-1">
              Category
              <select
                name="category"
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value as SubscriptionCategory)}
                className={INPUT_CLASS}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Next date
              <input
                name="nextDate"
                type="date"
                required
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </label>

            <label>
              Billing cycle
              <select
                name="cycle"
                value={editUseCustomMonths ? 'custom' : editCycle}
                onChange={(e) => {
                  if (e.target.value === 'custom') {
                    setEditCycle('monthly');
                    setEditUseCustomMonths(true);
                  } else {
                    setEditUseCustomMonths(false);
                    setEditCycle(e.target.value as BillingCycle);
                  }
                }}
                className={INPUT_CLASS}
              >
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Every 3 months</option>
                <option value="half_yearly">Every 6 months</option>
                <option value="yearly">Yearly</option>
                <option value="custom">Custom (1–12 months)</option>
              </select>
            </label>

            {editUseCustomMonths && (
              <label className="col-span-2">
                Repeat every (months, 1–12)
                <select
                  name="customMonths"
                  value={editCustomMonths}
                  onChange={(e) => setEditCustomMonths(Number(e.target.value))}
                  className={INPUT_CLASS}
                >
                  {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                    <option key={m} value={m}>
                      Every {m} {m === 1 ? 'month' : 'months'}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label>
              Payment rail
              <select
                name="paymentRail"
                value={editPaymentRail}
                onChange={(e) => setEditPaymentRail(e.target.value as PaymentRail)}
                className={INPUT_CLASS}
              >
                {PAYMENT_RAILS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Type
              <select
                name="trial"
                value={editTrial ? 'trial' : 'paid'}
                onChange={(e) => setEditTrial(e.target.value === 'trial')}
                className={INPUT_CLASS}
              >
                <option value="paid">Subscription</option>
                <option value="trial">Free trial</option>
              </select>
            </label>

            {editPaymentRail === 'UPI AutoPay' && (
              <div className="col-span-2 rounded-[12px] border border-black/15 bg-black/[0.025] p-3.5 grid grid-cols-2 gap-3">
                <p className="col-span-2 text-[11px] uppercase tracking-[0.05em] font-semibold text-black">
                  UPI AutoPay mandate details (optional)
                </p>
                <label className="col-span-2 sm:col-span-1">
                  UPI app
                  <select
                    name="upiApp"
                    value={editUpiApp}
                    onChange={(e) => setEditUpiApp(e.target.value as UPIAppTag | '')}
                    className={INPUT_CLASS}
                  >
                    <option value="">Not specified</option>
                    {UPI_APP_TAGS.map((tag) => (
                      <option key={tag} value={tag}>
                        {tag}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="col-span-2 sm:col-span-1">
                  Cap type
                  <select
                    name="upiCapType"
                    value={editUpiCapType}
                    onChange={(e) => setEditUpiCapType(e.target.value as UPICapType)}
                    className={INPUT_CLASS}
                  >
                    <option value="fixed">Fixed amount</option>
                    <option value="variable">Variable cap</option>
                  </select>
                </label>
                <label className="col-span-2 sm:col-span-1">
                  Mandate ref
                  <input
                    name="mandateRef"
                    type="text"
                    maxLength={80}
                    value={editMandateRef}
                    onChange={(e) => setEditMandateRef(e.target.value)}
                    placeholder="Optional UMN / ref"
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="col-span-2 sm:col-span-1">
                  Validity end date
                  <input
                    name="mandateValidUntil"
                    type="date"
                    value={editMandateValidUntil}
                    onChange={(e) => setEditMandateValidUntil(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </label>
              </div>
            )}

            <p className="col-span-2 text-[11.5px] font-normal text-black/75">
              To change the price, use the <strong>Update price</strong> section under Price memory so price rise tracking stays accurate.
            </p>

            {editError && (
              <p
                role="alert"
                className="col-span-2 text-[13px] font-medium text-black border border-black bg-white rounded-[10px] px-3 py-2"
              >
                {editError}
              </p>
            )}

            <div className="col-span-2 flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={editSaving}
                onClick={() => setEditOpen(false)}
                className={BTN_SUBTLE}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="liquid-glass-cta inline-flex items-center justify-center rounded-[12px] px-5 py-2.5 text-[14px] font-medium text-white cursor-pointer disabled:opacity-60"
              >
                {editSaving ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </form>
        </ModalDialog>
      )}
    </AppShell>
  );
}
