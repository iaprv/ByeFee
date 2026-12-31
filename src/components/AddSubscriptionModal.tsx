import React, { useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { createSubscription, MAX_SUBSCRIPTIONS, MAX_SUBSCRIPTIONS_MESSAGE } from '../lib/dataService';
import { createLocalSubscription } from '../lib/localDataService';
import { scanSubscriptionScreenshot } from '../lib/screenshotOcr';
import {
  BillingCycle,
  CATEGORIES,
  CURRENCIES,
  findDuplicateActivePlans,
  formatMoney,
  getTodayIso,
  INDIAN_QUICK_ADD_APPS,
  inferCategory,
  PAYMENT_RAIL_META,
  PAYMENT_RAILS,
  PaymentRail,
  paymentRailToPayVia,
  SubscriptionCategory,
  SubscriptionPlan,
  toAnnualAmount,
  toMonthlyAmount,
  UPI_APP_TAGS,
  UPIAppTag,
  UPICapType,
} from '../types';
import { ModalDialog } from './ModalDialog';

interface AddSubscriptionModalProps {
  initialName?: string;
  onClose: () => void;
}

const INPUT_CLASS =
  'metallic-input mt-1.5 w-full rounded-[12px] px-4 py-2.5 text-[14px] font-normal';

export function AddSubscriptionModal({ initialName = '', onClose }: AddSubscriptionModalProps) {
  const { user, isLocalMode, profile, subscriptions, refreshUserData } = useAuth();
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState(initialName);
  const [category, setCategory] = useState<SubscriptionCategory>(() =>
    initialName ? inferCategory(initialName) : 'Streaming'
  );
  const [type, setType] = useState<'paid' | 'trial'>('paid');
  const [price, setPrice] = useState('');
  const [date, setDate] = useState(getTodayIso());
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [customMonths, setCustomMonths] = useState<number>(1);
  const [useCustomMonths, setUseCustomMonths] = useState(false);
  const [paymentRail, setPaymentRail] = useState<PaymentRail>('UPI AutoPay');
  const [upiApp, setUpiApp] = useState<UPIAppTag | ''>('');
  const [mandateRef, setMandateRef] = useState('');
  const [upiCapType, setUpiCapType] = useState<UPICapType>('fixed');
  const [mandateValidUntil, setMandateValidUntil] = useState('');
  const [plan, setPlan] = useState<SubscriptionPlan>('keep');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Screenshot OCR state (strictly in-browser)
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanStatus, setScanStatus] = useState('');
  const [scanError, setScanError] = useState('');
  const [fromScreenshot, setFromScreenshot] = useState(false);
  const [confirmedOcr, setConfirmedOcr] = useState(false);
  const [foundSummary, setFoundSummary] = useState<string[]>([]);

  const currencyCode = profile?.currency ?? 'INR';
  const currencySymbol = CURRENCIES.find((c) => c.code === currencyCode)?.symbol ?? '₹';

  const duplicates = useMemo(
    () => findDuplicateActivePlans(subscriptions, name),
    [subscriptions, name]
  );

  const atLimit = subscriptions.length >= MAX_SUBSCRIPTIONS;
  const activeRailMeta = PAYMENT_RAIL_META[paymentRail];

  const effectiveIntervalMonths =
    useCustomMonths && cycle !== 'weekly' ? Math.max(1, Math.min(12, customMonths)) : undefined;

  const numericPricePreview = Number(price);
  const hasPricePreview = Number.isFinite(numericPricePreview) && numericPricePreview > 0;
  const previewMonthly = hasPricePreview
    ? toMonthlyAmount(numericPricePreview, cycle, effectiveIntervalMonths)
    : 0;
  const previewAnnual = hasPricePreview
    ? toAnnualAmount(numericPricePreview, cycle, effectiveIntervalMonths)
    : 0;

  const handleQuickPick = (appName: string, appCategory: SubscriptionCategory) => {
    setName(appName);
    setCategory(appCategory);
    setError('');
  };

  const handleCustomPick = () => {
    setName('');
    setCategory('Other');
    setError('');
    setTimeout(() => nameInputRef.current?.focus(), 0);
  };

  const handleNameChange = (value: string) => {
    setName(value);
    const trimmed = value.trim();
    if (trimmed) {
      const match = INDIAN_QUICK_ADD_APPS.find(
        (a) => a.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (match) {
        setCategory(match.category);
      } else {
        setCategory(inferCategory(trimmed));
      }
    }
  };

  const handleCycleChange = (val: string) => {
    if (val === 'custom') {
      setCycle('monthly');
      setUseCustomMonths(true);
    } else {
      setUseCustomMonths(false);
      setCycle(val as BillingCycle);
    }
  };

  const handleScanFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError('');
    setError('');
    setScanning(true);
    setScanProgress(5);
    setScanStatus('Starting in-browser text reader…');
    setFoundSummary([]);

    try {
      const result = await scanSubscriptionScreenshot(file, (pct, msg) => {
        setScanProgress(pct);
        setScanStatus(msg);
      });

      const found: string[] = [];
      if (result.name) {
        setName(result.name);
        found.push(`name (${result.name})`);
      }
      if (result.category) {
        setCategory(result.category);
      }
      if (result.amount) {
        setPrice(result.amount);
        found.push(`price (${currencySymbol}${result.amount})`);
      }
      if (result.date) {
        setDate(result.date);
        found.push(`date (${result.date})`);
      }
      if (result.billingCycle) {
        setCycle(result.billingCycle);
        setUseCustomMonths(false);
        found.push(`cycle (${result.billingCycle})`);
      }
      if (result.trial) {
        setType('trial');
        found.push('free trial');
      }

      if (found.length === 0) {
        setFromScreenshot(false);
        setConfirmedOcr(false);
        setScanStatus('');
        setScanError(
          'Could not find a clear name, price, or date in this screenshot. Please enter the details manually below.'
        );
      } else {
        setFromScreenshot(true);
        setConfirmedOcr(false);
        setFoundSummary(found);
        setScanStatus('Pre-filled from your screenshot on this device. Please double-check every field before saving.');
      }
    } catch (err) {
      console.error('OCR failed', err);
      setFromScreenshot(false);
      setConfirmedOcr(false);
      setScanStatus('');
      setScanError(
        err instanceof Error && err.message
          ? `${err.message} You can enter the details manually below.`
          : 'Could not read this screenshot in your browser. Please enter the details manually below.'
      );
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
    if (subscriptions.length >= MAX_SUBSCRIPTIONS) {
      setError(MAX_SUBSCRIPTIONS_MESSAGE);
      return;
    }
    if (fromScreenshot && !confirmedOcr) {
      setError('Please confirm that you checked the details read from your screenshot.');
      return;
    }
    const cleanName = name.trim();
    const numericPrice = Number(price);
    if (!cleanName) {
      setError('Please enter a subscription or trial name.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setError('Enter a valid positive price.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Choose a valid payment or trial end date.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: cleanName,
        category,
        amount: numericPrice,
        billingCycle: cycle,
        ...(effectiveIntervalMonths ? { billingIntervalMonths: effectiveIntervalMonths } : {}),
        nextRenewalDate: date,
        trial: type === 'trial',
        paymentRail,
        payVia: paymentRailToPayVia(paymentRail),
        ...(paymentRail === 'UPI AutoPay'
          ? {
              ...(upiApp ? { upiApp } : {}),
              ...(mandateRef.trim() ? { mandateRef: mandateRef.trim() } : {}),
              upiCapType,
              ...(mandateValidUntil ? { mandateValidUntil } : {}),
            }
          : {}),
        plan,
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
      console.error(err);
      setError(
        err instanceof Error && err.message === MAX_SUBSCRIPTIONS_MESSAGE
          ? MAX_SUBSCRIPTIONS_MESSAGE
          : err instanceof Error && err.message
            ? err.message
            : 'Could not save this subscription right now. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalDialog title="Add a subscription or trial" onClose={onClose}>
      <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4 text-[13px] font-medium text-black">
        {atLimit && (
          <div
            role="alert"
            className="col-span-2 rounded-[12px] border-2 border-black bg-white px-3.5 py-2.5 text-[13px] leading-[1.45] text-black"
          >
            <strong>Limit reached:</strong> {MAX_SUBSCRIPTIONS_MESSAGE}
          </div>
        )}

        <div className="col-span-2 rounded-[14px] border border-black/15 bg-black/[0.025] p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] uppercase tracking-[0.05em] font-semibold text-black">
                Scan a screenshot (stays on device)
              </p>
              <p className="text-[12px] font-normal text-black/70 mt-0.5">
                Reads name, price, and date in your browser. Your image never leaves this device.
              </p>
            </div>
            <label className="liquid-glass-btn-subtle inline-flex items-center justify-center rounded-[10px] px-3.5 py-2 text-[13px] font-medium cursor-pointer">
              {scanning ? 'Reading…' : 'Scan screenshot'}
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
            <div className="space-y-1.5" role="status" aria-live="polite">
              <div className="h-1.5 w-full rounded-full bg-black/10 overflow-hidden">
                <div
                  className="h-full bg-black transition-all duration-200"
                  style={{ width: `${scanProgress}%` }}
                />
              </div>
              <p className="text-[11px] text-black/70">{scanStatus}</p>
            </div>
          )}

          {!scanning && scanStatus && (
            <p role="status" className="text-[12px] font-medium text-black">
              {scanStatus}
              {foundSummary.length > 0 ? ` Found: ${foundSummary.join(', ')}.` : ''}
            </p>
          )}

          {scanError && (
            <p role="alert" className="text-[12px] font-medium text-black border border-black/40 bg-white rounded-[8px] px-2.5 py-2">
              {scanError}
            </p>
          )}
        </div>

        <div className="col-span-2">
          <p className="text-[11px] uppercase tracking-[0.05em] text-black/65 mb-2">
            One-tap India presets (enter your own plan price)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {INDIAN_QUICK_ADD_APPS.map((app) => {
              const selected = name.trim().toLowerCase() === app.name.toLowerCase();
              return (
                <button
                  key={app.name}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleQuickPick(app.name, app.category)}
                  className={`px-2.5 py-1 rounded-[8px] text-[12px] font-medium border cursor-pointer transition-colors ${
                    selected
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-black border-black/20 hover:border-black'
                  }`}
                >
                  {app.name}
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleCustomPick}
              className="px-2.5 py-1 rounded-[8px] text-[12px] font-medium border border-dashed border-black/35 text-black hover:border-black cursor-pointer transition-colors"
            >
              + Custom
            </button>
          </div>
        </div>

        <label className="col-span-2 sm:col-span-1">
          Name
          <input
            ref={nameInputRef}
            name="name"
            required
            pattern=".*\S.*"
            maxLength={80}
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder="e.g. Netflix, Amazon Prime, JioHotstar"
            className={INPUT_CLASS}
          />
        </label>

        <label className="col-span-2 sm:col-span-1">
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

        {duplicates.length > 0 && (
          <div
            role="alert"
            className="col-span-2 rounded-[12px] border border-black bg-white px-3.5 py-2.5 text-[12.5px] leading-[1.45] text-black"
          >
            <strong>Possible duplicate:</strong> You already have an active{' '}
            <strong>{duplicates[0].name}</strong> entry ({formatMoney(duplicates[0].amount, currencyCode)}{' '}
            {duplicates[0].billingCycle}). You can still save if you track more than one plan.
          </div>
        )}

        <label>
          Type
          <select
            name="type"
            value={type}
            onChange={(e) => setType(e.target.value as 'paid' | 'trial')}
            className={INPUT_CLASS}
          >
            <option value="paid">Subscription</option>
            <option value="trial">Free trial</option>
          </select>
        </label>

        <label>
          Price in {currencySymbol} {type === 'trial' ? '(after trial)' : ''}
          <input
            name="price"
            type="number"
            min="1"
            max="100000"
            step="0.01"
            required
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="Your plan price"
            className={INPUT_CLASS}
          />
        </label>

        <label>
          Payment / trial end date
          <input
            name="date"
            type="date"
            required
            min={getTodayIso()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={INPUT_CLASS}
          />
        </label>

        <label>
          Billing cycle
          <select
            name="cycle"
            value={useCustomMonths ? 'custom' : cycle}
            onChange={(e) => handleCycleChange(e.target.value)}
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

        {useCustomMonths && (
          <label className="col-span-2">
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

        {hasPricePreview && (
          <div className="col-span-2 rounded-[10px] border border-black/15 bg-black/[0.03] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="text-black/70">Normalized cost</span>
            <span className="font-mono text-black tabular-nums">
              <strong>{formatMoney(previewMonthly, currencyCode)}</strong>/mo ·{' '}
              <strong>{formatMoney(previewAnnual, currencyCode)}</strong>/yr
            </span>
          </div>
        )}

        <label className="col-span-2 sm:col-span-1">
          Payment rail
          <select
            name="paymentRail"
            value={paymentRail}
            onChange={(e) => setPaymentRail(e.target.value as PaymentRail)}
            className={INPUT_CLASS}
          >
            {PAYMENT_RAILS.map((rail) => (
              <option key={rail} value={rail}>
                {rail}
              </option>
            ))}
          </select>
        </label>

        <label className="col-span-2 sm:col-span-1">
          Your plan
          <select
            name="plan"
            value={plan}
            onChange={(e) => setPlan(e.target.value as SubscriptionPlan)}
            className={INPUT_CLASS}
          >
            <option value="keep">Keep for now</option>
            <option value="cancel">Cancel before charge</option>
          </select>
        </label>

        <div className="col-span-2 rounded-[10px] border border-black/15 bg-black/[0.03] px-3.5 py-2 text-[12px]">
          <span className="text-black font-semibold">Where to revoke:</span>{' '}
          <span className="text-black/75">{activeRailMeta.revokePath}</span>
        </div>

        {/* Conditional UPI AutoPay metadata */}
        {paymentRail === 'UPI AutoPay' && (
          <div className="col-span-2 rounded-[14px] border border-black/15 bg-black/[0.025] p-3.5 grid grid-cols-2 gap-3">
            <p className="col-span-2 text-[11px] uppercase tracking-[0.05em] font-semibold text-black">
              UPI AutoPay mandate details (optional)
            </p>
            <label className="col-span-2 sm:col-span-1">
              UPI app
              <select
                name="upiApp"
                value={upiApp}
                onChange={(e) => setUpiApp(e.target.value as UPIAppTag | '')}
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
                value={upiCapType}
                onChange={(e) => setUpiCapType(e.target.value as UPICapType)}
                className={INPUT_CLASS}
              >
                <option value="fixed">Fixed amount</option>
                <option value="variable">Variable cap</option>
              </select>
            </label>
            <label className="col-span-2 sm:col-span-1">
              Mandate ref (optional)
              <input
                name="mandateRef"
                type="text"
                maxLength={80}
                value={mandateRef}
                onChange={(e) => setMandateRef(e.target.value)}
                placeholder="e.g. UMN or mandate ID"
                className={INPUT_CLASS}
              />
            </label>
            <label className="col-span-2 sm:col-span-1">
              Validity end date
              <input
                name="mandateValidUntil"
                type="date"
                value={mandateValidUntil}
                onChange={(e) => setMandateValidUntil(e.target.value)}
                className={INPUT_CLASS}
              />
            </label>
          </div>
        )}

        {fromScreenshot && (
          <label className="col-span-2 flex items-start gap-2.5 rounded-[12px] border border-black bg-white p-3 text-[12.5px] font-medium text-black cursor-pointer">
            <input
              type="checkbox"
              checked={confirmedOcr}
              onChange={(e) => {
                setConfirmedOcr(e.target.checked);
                setError('');
              }}
              className="accent-black w-4 h-4 mt-0.5 rounded shrink-0"
            />
            <span>
              I checked the pre-filled name, price, and date from my screenshot and confirm they are right before saving.
            </span>
          </label>
        )}

        {error && (
          <p role="alert" className="col-span-2 text-[13px] font-medium text-black border border-black bg-white rounded-[10px] px-3 py-2">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={atLimit || saving || scanning || (fromScreenshot && !confirmedOcr)}
          className="liquid-glass-cta col-span-2 inline-flex items-center justify-center gap-2 rounded-[14px] px-5 py-3 text-[15px] font-medium text-white cursor-pointer disabled:opacity-60"
        >
          {saving ? 'Saving…' : fromScreenshot ? 'Confirm & save' : 'Save subscription'}
        </button>
      </form>
    </ModalDialog>
  );
}
