import React, { useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  calculateNextChargeDate,
  findCatalogEntry,
  PlatformPlanOption,
  SUBSCRIPTION_CATALOG,
  TRIAL_DURATIONS,
  TrialDurationKey,
} from '../data/subscriptionPlans';
import { createSubscription, MAX_SUBSCRIPTIONS, MAX_SUBSCRIPTIONS_MESSAGE } from '../lib/dataService';
import { createLocalSubscription } from '../lib/localDataService';
import { scanSubscriptionScreenshot } from '../lib/screenshotOcr';
import {
  BillingCycle,
  CATEGORIES,
  CURRENCIES,
  findDuplicateActivePlans,
  formatCycleLabel,
  formatDisplayDate,
  formatMoney,
  getTodayIso,
  INDIAN_QUICK_ADD_APPS,
  inferCategory,
  PAY_VIA_OPTIONS,
  PayViaMethod,
  payViaToPaymentRail,
  SubscriptionCategory,
  SubscriptionPlan,
} from '../types';
import { ModalDialog } from './ModalDialog';

interface AddSubscriptionModalProps {
  initialName?: string;
  onClose: () => void;
}

const INPUT_CLASS =
  'metallic-input mt-1.5 w-full min-h-[44px] rounded-[12px] px-3.5 py-2.5 text-[14px] font-normal text-black';

export function AddSubscriptionModal({ initialName = '', onClose }: AddSubscriptionModalProps) {
  const { user, isLocalMode, profile, subscriptions, refreshUserData } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(initialName);
  const [category, setCategory] = useState<SubscriptionCategory>(() =>
    initialName ? inferCategory(initialName) : 'Streaming'
  );
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [price, setPrice] = useState('');
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [useCustomMonths, setUseCustomMonths] = useState(false);
  const [customMonths, setCustomMonths] = useState<number>(1);
  const [isTrial, setIsTrial] = useState(false);
  const [trialDuration, setTrialDuration] = useState<TrialDurationKey>('7d');
  const [purchaseDate, setPurchaseDate] = useState(getTodayIso());
  const [payVia, setPayVia] = useState<PayViaMethod>('UPI AutoPay');
  const [planAction, setPlanAction] = useState<SubscriptionPlan>('keep');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanStatus, setScanStatus] = useState('');
  const [scanError, setScanError] = useState('');
  const [fromScreenshot, setFromScreenshot] = useState(false);
  const [confirmedShot, setConfirmedShot] = useState(false);

  const currencyCode = profile?.currency ?? 'INR';
  const currencySymbol = CURRENCIES.find((c) => c.code === currencyCode)?.symbol ?? '₹';

  const catalogEntry = useMemo(
    () => (currencyCode === 'INR' ? findCatalogEntry(name) : undefined),
    [name, currencyCode]
  );

  const duplicates = useMemo(
    () => findDuplicateActivePlans(subscriptions, name),
    [subscriptions, name]
  );

  const atLimit = subscriptions.length >= MAX_SUBSCRIPTIONS;

  const computedNextDate = useMemo(
    () =>
      calculateNextChargeDate(purchaseDate, cycle, {
        isTrial,
        trialDuration,
        customMonths: useCustomMonths && cycle !== 'weekly' ? customMonths : undefined,
      }),
    [purchaseDate, cycle, isTrial, trialDuration, useCustomMonths, customMonths]
  );

  const numericPrice = Number(price);
  const hasValidPrice = Number.isFinite(numericPrice) && numericPrice > 0;

  const handleSelectQuickApp = (appName: string, appCategory: SubscriptionCategory) => {
    setName(appName);
    setCategory(appCategory);
    setSelectedPlanId('');
    setError('');
  };

  const handleSelectPlan = (opt: PlatformPlanOption) => {
    setSelectedPlanId(opt.id);
    setPrice(String(opt.amount));
    setCycle(opt.billingCycle);
    setUseCustomMonths(false);
    setIsTrial(false);
    setError('');
  };

  const handleScanFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError('');
    setError('');
    setScanning(true);
    setScanProgress(5);
    setScanStatus('Reading screenshot on your device…');

    try {
      const result = await scanSubscriptionScreenshot(file, (pct, msg) => {
        setScanProgress(pct);
        setScanStatus(msg);
      });

      let foundAny = false;
      if (result.name) {
        setName(result.name);
        setSelectedPlanId('');
        foundAny = true;
      }
      if (result.category) setCategory(result.category);
      if (result.amount) {
        setPrice(result.amount);
        foundAny = true;
      }
      if (result.date) {
        setPurchaseDate(result.date);
        foundAny = true;
      }
      if (result.billingCycle) {
        setCycle(result.billingCycle);
        setUseCustomMonths(false);
        foundAny = true;
      }
      if (result.trial) {
        setIsTrial(true);
        foundAny = true;
      }

      if (!foundAny) {
        setFromScreenshot(false);
        setConfirmedShot(false);
        setScanStatus('');
        setScanError('Could not read the app or price clearly. Please fill the fields below.');
      } else {
        setFromScreenshot(true);
        setConfirmedShot(false);
        setScanStatus('Details filled from screenshot. Check them carefully before saving.');
      }
    } catch {
      setFromScreenshot(false);
      setConfirmedShot(false);
      setScanStatus('');
      setScanError('Could not read this screenshot. Please fill the fields below.');
    } finally {
      setScanning(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!isLocalMode && user && !user.emailVerified) {
      setError('Please verify your email address before saving synced subscriptions.');
      return;
    }
    if (atLimit) {
      setError(MAX_SUBSCRIPTIONS_MESSAGE);
      return;
    }
    if (fromScreenshot && !confirmedShot) {
      setError('Please confirm that the screenshot details look correct.');
      return;
    }
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Please enter an app or subscription name.');
      return;
    }
    if (!hasValidPrice) {
      setError('Please enter a valid price greater than 0.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(purchaseDate)) {
      setError('Please pick a valid date.');
      return;
    }

    setSaving(true);
    try {
      const paymentRail = payViaToPaymentRail(payVia);
      const billingIntervalMonths =
        useCustomMonths && cycle !== 'weekly'
          ? Math.max(1, Math.min(12, customMonths))
          : undefined;
      const payload = {
        name: cleanName,
        category,
        amount: numericPrice,
        billingCycle: cycle,
        ...(billingIntervalMonths ? { billingIntervalMonths } : {}),
        nextRenewalDate: computedNextDate,
        trial: isTrial,
        payVia,
        paymentRail,
        plan: planAction,
      };
      if (isLocalMode || !user) {
        createLocalSubscription(payload);
      } else {
        await createSubscription(user.uid, payload);
      }
      await refreshUserData();
      onClose();
      window.location.hash = '#/dashboard';
    } catch (err) {
      setError(
        err instanceof Error && err.message === MAX_SUBSCRIPTIONS_MESSAGE
          ? MAX_SUBSCRIPTIONS_MESSAGE
          : 'Could not save subscription. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalDialog title="Add subscription" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4 text-[13.5px] text-black">
        {atLimit && (
          <div
            role="alert"
            className="rounded-[12px] border border-black bg-white px-3.5 py-2.5 text-[13px] text-black"
          >
            <strong>Limit reached:</strong> {MAX_SUBSCRIPTIONS_MESSAGE}
          </div>
        )}

        {/* Screenshot auto-fill box */}
        <div className="rounded-[14px] border border-black/15 bg-black/[0.025] p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-[13.5px] text-black">
                Fill from a screenshot (optional)
              </p>
              <p className="text-[12px] text-black/70">
                Runs privately in your browser. Nothing is uploaded.
              </p>
            </div>
            <label className="liquid-glass-btn-subtle inline-flex items-center justify-center rounded-[10px] px-3 py-1.5 text-[12.5px] font-medium cursor-pointer">
              {scanning ? 'Reading…' : 'Upload screenshot'}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                disabled={scanning || saving}
                onChange={(e) => void handleScanFile(e)}
                className="sr-only"
              />
            </label>
          </div>
          {scanning && (
            <div className="space-y-1" role="status">
              <div className="h-1.5 w-full rounded-full bg-black/10 overflow-hidden">
                <div
                  className="h-full bg-black transition-all duration-200"
                  style={{ width: `${scanProgress}%` }}
                />
              </div>
              <p className="text-[12px] text-black/75">{scanStatus}</p>
            </div>
          )}
          {!scanning && scanStatus && (
            <p role="status" className="text-[12px] font-medium text-black">
              {scanStatus}
            </p>
          )}
          {scanError && (
            <p role="alert" className="text-[12px] font-medium text-black">
              {scanError}
            </p>
          )}
        </div>

        {/* Quick pick popular apps */}
        <div className="space-y-1.5">
          <p className="text-[12px] font-medium text-black/70">Quick pick an app</p>
          <div className="flex flex-wrap gap-1.5">
            {INDIAN_QUICK_ADD_APPS.map((app) => {
              const selected = name.trim().toLowerCase() === app.name.toLowerCase();
              return (
                <button
                  key={app.name}
                  type="button"
                  onClick={() => handleSelectQuickApp(app.name, app.category)}
                  className={`rounded-[9px] border px-2.5 py-1 text-[12px] font-medium cursor-pointer transition-colors ${
                    selected
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-black border-black/18 hover:border-black'
                  }`}
                >
                  {app.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* App name + Category */}
        <div className="grid sm:grid-cols-2 gap-3.5">
          <label className="block font-medium text-black">
            App name
            <input
              name="name"
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => {
                const val = e.target.value;
                setName(val);
                setSelectedPlanId('');
                if (val.trim()) setCategory(inferCategory(val.trim()));
              }}
              placeholder="e.g. Netflix, Spotify, Gym"
              className={INPUT_CLASS}
            />
          </label>

          <label className="block font-medium text-black">
            Category
            <select
              name="category"
              value={category}
              onChange={(e) => setCategory(e.target.value as SubscriptionCategory)}
              className={INPUT_CLASS}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>
        </div>

        {duplicates.length > 0 && (
          <p role="alert" className="rounded-[10px] border border-black bg-white px-3 py-2 text-[12.5px] text-black">
            You already have an active entry for <strong>{duplicates[0].name}</strong> (
            {formatMoney(duplicates[0].amount, currencyCode)}).
          </p>
        )}

        {/* Built-in plan cards when platform matches catalog */}
        {catalogEntry && (
          <div className="space-y-2 rounded-[14px] border border-black/15 bg-black/[0.02] p-3.5">
            <p className="text-[12.5px] font-semibold text-black">
              Popular {catalogEntry.name} plans (India)
            </p>
            <div className="grid sm:grid-cols-2 gap-2">
              {catalogEntry.plans.map((opt) => {
                const selected = selectedPlanId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleSelectPlan(opt)}
                    className={`rounded-[11px] border px-3 py-2 text-left cursor-pointer transition-colors ${
                      selected
                        ? 'bg-black text-white border-black'
                        : 'bg-white text-black border-black/20 hover:border-black'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[13px]">{opt.label}</span>
                      <span className="font-mono font-bold text-[13px] tabular-nums">
                        ₹{opt.amount.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <p
                      className={`text-[11px] mt-0.5 ${
                        selected ? 'text-white/80' : 'text-black/65'
                      }`}
                    >
                      {opt.summary}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Subscription type (paid vs trial) + Price */}
        <div className="grid sm:grid-cols-2 gap-3.5">
          <label className="block font-medium text-black">
            Subscription type
            <select
              name="trial"
              value={isTrial ? 'trial' : 'paid'}
              onChange={(e) => setIsTrial(e.target.value === 'trial')}
              className={INPUT_CLASS}
            >
              <option value="paid">Paid plan</option>
              <option value="trial">Free trial</option>
            </select>
          </label>

          <label className="block font-medium text-black">
            Price ({currencySymbol}){isTrial ? ' after trial' : ''}
            <input
              name="price"
              type="number"
              min="1"
              max="100000"
              step="0.01"
              required
              value={price}
              onChange={(e) => {
                setPrice(e.target.value);
                setSelectedPlanId('');
              }}
              placeholder="e.g. 199"
              className={INPUT_CLASS}
            />
          </label>
        </div>

        {/* Billing frequency & purchase date */}
        <div className="grid sm:grid-cols-2 gap-3.5">
          {isTrial ? (
            <label className="block font-medium text-black">
              Free trial length
              <select
                name="trialDuration"
                value={trialDuration}
                onChange={(e) => setTrialDuration(e.target.value as TrialDurationKey)}
                className={INPUT_CLASS}
              >
                {TRIAL_DURATIONS.map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.label}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="block font-medium text-black">
              How often do you pay?
              <select
                name="cycle"
                value={useCustomMonths ? 'custom' : cycle}
                onChange={(e) => {
                  if (e.target.value === 'custom') {
                    setCycle('monthly');
                    setUseCustomMonths(true);
                  } else {
                    setUseCustomMonths(false);
                    setCycle(e.target.value as BillingCycle);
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
          )}

          <label className="block font-medium text-black">
            Date of purchase
            <input
              name="purchaseDate"
              type="date"
              required
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </label>
        </div>

        {!isTrial && useCustomMonths && (
          <label className="block font-medium text-black">
            Repeat every (months, 1–12)
            <select
              name="customMonths"
              value={customMonths}
              onChange={(e) => setCustomMonths(Number(e.target.value))}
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

        {/* Calculated next payment date */}
        <div
          role="status"
          className="rounded-[12px] border border-black/20 bg-black/[0.03] px-3.5 py-2.5 text-[13px] text-black flex flex-wrap items-center justify-between gap-2"
        >
          <span>
            {isTrial ? 'Trial ends on' : 'Next payment date'}:{' '}
            <strong className="font-mono">{formatDisplayDate(computedNextDate)}</strong>
          </span>
          {hasValidPrice && (
            <span className="font-mono font-semibold tabular-nums">
              {formatMoney(numericPrice, currencyCode)} ·{' '}
              {formatCycleLabel(cycle, useCustomMonths ? customMonths : undefined)}
            </span>
          )}
        </div>

        {/* Optional payment method + goal */}
        <div className="grid sm:grid-cols-2 gap-3.5">
          <label className="block font-medium text-black">
            How do you pay? (optional)
            <select
              name="payVia"
              value={payVia}
              onChange={(e) => setPayVia(e.target.value as PayViaMethod)}
              className={INPUT_CLASS}
            >
              {PAY_VIA_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>

          <label className="block font-medium text-black">
            What do you want to do?
            <select
              name="plan"
              value={planAction}
              onChange={(e) => setPlanAction(e.target.value as SubscriptionPlan)}
              className={INPUT_CLASS}
            >
              <option value="keep">Keep for now</option>
              <option value="cancel">Remind me to cancel</option>
            </select>
          </label>
        </div>

        {!catalogEntry && currencyCode === 'INR' && (
          <p className="text-[11.5px] text-black/60">
            Tip: Pick {SUBSCRIPTION_CATALOG.slice(0, 4).map((e) => e.name).join(', ')}, etc. for preset Indian plan prices.
          </p>
        )}

        {fromScreenshot && (
          <label className="flex items-start gap-2.5 rounded-[10px] border border-black bg-white p-3 text-[12.5px] font-medium text-black cursor-pointer">
            <input
              type="checkbox"
              checked={confirmedShot}
              onChange={(e) => {
                setConfirmedShot(e.target.checked);
                setError('');
              }}
              className="accent-black w-4 h-4 mt-0.5 rounded shrink-0"
            />
            <span>I checked the details filled from my screenshot and they look right.</span>
          </label>
        )}

        {error && (
          <p
            role="alert"
            className="text-[13px] font-medium text-black border border-black bg-white rounded-[10px] px-3 py-2"
          >
            {error}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="liquid-glass-btn-subtle inline-flex items-center justify-center rounded-[12px] px-4 py-2.5 text-[14px] font-medium text-black cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={atLimit || saving || scanning || (fromScreenshot && !confirmedShot)}
            className="liquid-glass-cta inline-flex items-center justify-center rounded-[12px] px-5 py-2.5 text-[14px] font-medium text-white cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save subscription'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
