import React, { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  calculateNextChargeDate,
  findPlatformPlans,
  formatHowOften,
  PLANS_DISCLAIMER,
  PLANS_LAST_CHECKED,
  PlatformPlanOption,
  SUBSCRIPTION_PLANS,
  TRIAL_DURATIONS,
  TrialDurationKey,
} from '../data/plans';
import { createSubscription, MAX_SUBSCRIPTIONS, MAX_SUBSCRIPTIONS_MESSAGE } from '../lib/dataService';
import { createLocalSubscription } from '../lib/localDataService';
import { scanSubscriptionScreenshot } from '../lib/screenshotOcr';
import {
  BillingCycle,
  CATEGORIES,
  CURRENCIES,
  findDuplicateActivePlans,
  formatDisplayDate,
  formatMoney,
  getTodayIso,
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

function getPayViaLabel(opt: PayViaMethod): string {
  if (opt === 'UPI AutoPay') return 'UPI automatic payment';
  return opt;
}

export function AddSubscriptionModal({ initialName = '', onClose }: AddSubscriptionModalProps) {
  const { user, isLocalMode, profile, subscriptions, refreshUserData } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialMatched = initialName ? findPlatformPlans(initialName) : undefined;

  const [name, setName] = useState(initialName);
  const [isOtherApp, setIsOtherApp] = useState(
    Boolean(initialName.trim() && !initialMatched)
  );
  const [category, setCategory] = useState<SubscriptionCategory>(() =>
    initialName ? inferCategory(initialName) : 'Streaming'
  );
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [customPriceMode, setCustomPriceMode] = useState(
    Boolean(initialName.trim() && !initialMatched)
  );
  const [price, setPrice] = useState('');
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [useCustomMonths, setUseCustomMonths] = useState(false);
  const [customMonths, setCustomMonths] = useState<number>(1);
  const [isTrial, setIsTrial] = useState(false);
  const [trialDuration, setTrialDuration] = useState<TrialDurationKey>('7d');
  const [purchaseDate, setPurchaseDate] = useState(getTodayIso());
  const [payVia, setPayVia] = useState<PayViaMethod>('UPI AutoPay');
  const [planAction, setPlanAction] = useState<SubscriptionPlan>('keep');
  const [showMoreOptions, setShowMoreOptions] = useState(false);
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

  const platformEntry = useMemo(
    () => (currencyCode === 'INR' && !isOtherApp ? findPlatformPlans(name) : undefined),
    [name, currencyCode, isOtherApp]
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

  const handleSelectPopularApp = (appName: string, appCategory: SubscriptionCategory) => {
    setIsOtherApp(false);
    setName(appName);
    setCategory(appCategory);
    setSelectedPlanId('');
    setCustomPriceMode(false);
    setError('');
  };

  const handleSelectOtherApp = () => {
    setIsOtherApp(true);
    setName('');
    setSelectedPlanId('');
    setCustomPriceMode(true);
    setError('');
  };

  const handleSelectPlan = (opt: PlatformPlanOption) => {
    setSelectedPlanId(opt.id);
    setCustomPriceMode(false);
    setPrice(String(opt.amount));
    setCycle(opt.billingCycle);
    setUseCustomMonths(false);
    setIsTrial(false);
    setError('');
  };

  const handleSelectCustomPrice = () => {
    setSelectedPlanId('custom');
    setCustomPriceMode(true);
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
        const matched = findPlatformPlans(result.name);
        setName(result.name);
        setIsOtherApp(!matched);
        setSelectedPlanId('');
        setCustomPriceMode(true);
        foundAny = true;
      }
      if (result.category) setCategory(result.category);
      if (result.amount) {
        setPrice(result.amount);
        setCustomPriceMode(true);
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
        setShowMoreOptions(true);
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
        setScanStatus('Filled from screenshot. Please check the details below before saving.');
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
      setError('Please verify your email address before saving to your account.');
      return;
    }
    if (atLimit) {
      setError(MAX_SUBSCRIPTIONS_MESSAGE);
      return;
    }
    if (fromScreenshot && !confirmedShot) {
      setError('Please confirm that the details from your screenshot look right.');
      return;
    }
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Please choose an app or type its name.');
      return;
    }
    if (!hasValidPrice) {
      setError('Please pick a plan or enter a price greater than 0.');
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

        {/* 1. App */}
        <div className="space-y-2">
          <p className="font-medium text-black">Which app?</p>
          <div className="flex flex-wrap gap-1.5">
            {SUBSCRIPTION_PLANS.map((app) => {
              const selected = !isOtherApp && name.trim().toLowerCase() === app.name.toLowerCase();
              return (
                <button
                  key={app.name}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleSelectPopularApp(app.name, app.category)}
                  className={`rounded-[9px] border px-2.5 py-1.5 text-[12.5px] font-medium cursor-pointer transition-colors ${
                    selected
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-black border-black/18 hover:border-black'
                  }`}
                >
                  {app.name}
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={isOtherApp}
              onClick={handleSelectOtherApp}
              className={`rounded-[9px] border px-2.5 py-1.5 text-[12.5px] font-medium cursor-pointer transition-colors ${
                isOtherApp
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-black border-black/18 hover:border-black'
              }`}
            >
              Other
            </button>
          </div>

          {isOtherApp && (
            <label className="block font-medium text-black pt-1">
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
                  if (val.trim()) setCategory(inferCategory(val.trim()));
                }}
                placeholder="e.g. Gym, Canva, Google One"
                className={INPUT_CLASS}
              />
            </label>
          )}
        </div>

        {duplicates.length > 0 && (
          <p role="alert" className="rounded-[10px] border border-black bg-white px-3 py-2 text-[12.5px] text-black">
            You already have an active entry for <strong>{duplicates[0].name}</strong> (
            {formatMoney(duplicates[0].amount, currencyCode)}).
          </p>
        )}

        {/* 2. Plan */}
        {platformEntry ? (
          <div className="space-y-2 rounded-[14px] border border-black/15 bg-black/[0.02] p-3.5">
            <div className="flex flex-wrap items-baseline justify-between gap-1">
              <p className="text-[13px] font-semibold text-black">
                Which plan?
              </p>
              <span className="text-[11px] text-black/60">
                Checked {PLANS_LAST_CHECKED}
              </span>
            </div>
            <div className="grid sm:grid-cols-2 gap-2">
              {platformEntry.plans.map((opt) => {
                const selected = selectedPlanId === opt.id && !customPriceMode;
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
              <button
                type="button"
                aria-pressed={customPriceMode}
                onClick={handleSelectCustomPrice}
                className={`rounded-[11px] border px-3 py-2 text-left cursor-pointer transition-colors ${
                  customPriceMode
                    ? 'bg-black text-white border-black'
                    : 'bg-white text-black border-black/20 hover:border-black'
                }`}
              >
                <span className="font-semibold text-[13px]">My price is different</span>
                <p
                  className={`text-[11px] mt-0.5 ${
                    customPriceMode ? 'text-white/80' : 'text-black/65'
                  }`}
                >
                  Enter your own price
                </p>
              </button>
            </div>
            <p className="text-[11.5px] text-black/65">{PLANS_DISCLAIMER}</p>
          </div>
        ) : null}

        {/* Editable price field */}
        {(customPriceMode || !platformEntry || price !== '') && (
          <label className="block font-medium text-black">
            Price ({currencySymbol}){isTrial ? ' after free trial' : ''}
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
                if (selectedPlanId !== 'custom') setSelectedPlanId('');
              }}
              placeholder="e.g. 199"
              className={INPUT_CLASS}
            />
          </label>
        )}

        {/* 3. How often you pay & 4. Date you bought it */}
        <div className="grid sm:grid-cols-2 gap-3.5">
          <label className="block font-medium text-black">
            How often you pay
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
              {useCustomMonths && <option value="custom">Custom months</option>}
            </select>
          </label>

          <label className="block font-medium text-black">
            Date you bought it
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

        {/* Next payment preview */}
        <div
          role="status"
          className="rounded-[12px] border border-black/20 bg-black/[0.03] px-3.5 py-2.5 text-[13px] text-black flex flex-wrap items-center justify-between gap-2"
        >
          <span>
            {isTrial ? 'Free trial ends' : 'Next payment'}:{' '}
            <strong className="font-mono">{formatDisplayDate(computedNextDate)}</strong>
          </span>
          {hasValidPrice && (
            <span className="font-mono font-semibold tabular-nums">
              {formatMoney(numericPrice, currencyCode)} ·{' '}
              {formatHowOften(
                useCustomMonths ? 'custom' : cycle,
                useCustomMonths ? customMonths : undefined
              )}
            </span>
          )}
        </div>

        {/* More options (collapsible) */}
        <div className="border-t border-black/10 pt-2">
          <button
            type="button"
            aria-expanded={showMoreOptions}
            onClick={() => setShowMoreOptions((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-black hover:underline underline-offset-4 cursor-pointer py-1"
          >
            {showMoreOptions ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
            <span>More options</span>
          </button>

          {showMoreOptions && (
            <div className="mt-3 space-y-4">
              {/* Free trial switch */}
              <div className="rounded-[12px] border border-black/15 bg-black/[0.02] p-3.5 space-y-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="font-medium text-[13.5px] text-black">
                    This is a free trial
                  </span>
                  <input
                    type="checkbox"
                    checked={isTrial}
                    onChange={(e) => setIsTrial(e.target.checked)}
                    className="accent-black w-4 h-4 rounded"
                  />
                </label>

                {isTrial && (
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
                )}
              </div>

              {/* Fill from screenshot */}
              <div className="rounded-[14px] border border-black/15 bg-black/[0.025] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[13.5px] text-black">
                      Fill from screenshot
                    </p>
                    <p className="text-[12px] text-black/70">
                      Reads the image right inside your browser. Nothing is uploaded.
                    </p>
                  </div>
                  <label className="liquid-glass-btn-subtle inline-flex items-center justify-center rounded-[10px] px-3 py-1.5 text-[12.5px] font-medium cursor-pointer">
                    {scanning ? 'Reading…' : 'Choose screenshot'}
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

              {/* Paid using + Goal */}
              <div className="grid sm:grid-cols-2 gap-3.5">
                <label className="block font-medium text-black">
                  Paid using
                  <select
                    name="payVia"
                    value={payVia}
                    onChange={(e) => setPayVia(e.target.value as PayViaMethod)}
                    className={INPUT_CLASS}
                  >
                    {PAY_VIA_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {getPayViaLabel(opt)}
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

              {/* Category + custom interval */}
              <div className="grid sm:grid-cols-2 gap-3.5">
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

                <label className="block font-medium text-black">
                  Custom repeat (months)
                  <select
                    name="customMonths"
                    value={useCustomMonths ? String(customMonths) : ''}
                    onChange={(e) => {
                      if (!e.target.value) {
                        setUseCustomMonths(false);
                      } else {
                        setUseCustomMonths(true);
                        setCycle('monthly');
                        setCustomMonths(Number(e.target.value));
                      }
                    }}
                    className={INPUT_CLASS}
                  >
                    <option value="">Use standard choice above</option>
                    {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                      <option key={m} value={String(m)}>
                        Every {m} {m === 1 ? 'month' : 'months'}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          )}
        </div>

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
