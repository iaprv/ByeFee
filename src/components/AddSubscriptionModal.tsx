import React, { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  calculateNextChargeDate,
  findPlatformPlans,
  formatHowOften,
  PLANS_DISCLAIMER,
  PLANS_LAST_CHECKED,
  PlatformPlanOption,
  SUBSCRIPTION_PLANS,
} from '../data/plans';
import { createLocalSubscription, LOCAL_MAX_SUBSCRIPTIONS } from '../lib/localDataService';
import { navigateTo } from '../lib/router';
import { scanSubscriptionScreenshot } from '../lib/screenshotOcr';
import {
  buildGoogleCalendarUrl,
  getResultSummary,
  hasPostSavePromptBeenShown,
  markPostSavePromptShown,
  REMINDER_HELPER_NOTE,
} from '../lib/reminderHelpers';
import {
  BillingCycle,
  CATEGORIES,
  CURRENCIES,
  downloadIcsReminders,
  findDuplicateActivePlans,
  formatDisplayDate,
  formatMoney,
  inferCategory,
  PAY_VIA_OPTIONS,
  PayViaMethod,
  payViaToPaymentRail,
  Subscription,
  SubscriptionCategory,
  SubscriptionPlan,
} from '../types';
import { DatePill } from './DatePill';
import { ModalDialog } from './ModalDialog';

const MAX_SUBSCRIPTIONS = LOCAL_MAX_SUBSCRIPTIONS;
const MAX_SUBSCRIPTIONS_MESSAGE =
  'You have reached the limit of 100 subscriptions. Remove one before adding another.';

interface AddSubscriptionModalProps {
  initialName?: string;
  onClose: () => void;
}

type FieldErrors = {
  app?: string;
  plan?: string;
  price?: string;
  purchaseDate?: string;
  trialEndDate?: string;
  general?: string;
};

const INPUT_CLASS =
  'metallic-input mt-1.5 w-full min-h-[44px] rounded-[12px] px-3.5 py-2.5 text-[16px] font-normal text-black';

function getDeviceLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addLocalDaysIso(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function isoToLocalDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y || 2027, (m || 1) - 1, d || 1);
}

function localDateToIso(dt: Date): string {
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function getPayViaLabel(opt: PayViaMethod): string {
  if (opt === 'UPI AutoPay') return 'UPI automatic payment';
  return opt;
}

export function AddSubscriptionModal({ initialName = '', onClose }: AddSubscriptionModalProps) {
  const { user, isLocalMode, profile, subscriptions, refreshUserData } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedSurfaceStyle: React.CSSProperties = isDark
    ? { backgroundColor: '#ffffff', borderColor: '#ffffff', color: '#000000' }
    : { backgroundColor: '#000000', borderColor: '#000000', color: '#ffffff' };
  const unselectedSurfaceStyle: React.CSSProperties = isDark
    ? { backgroundColor: '#141416', borderColor: 'rgba(255,255,255,0.24)', color: '#ffffff' }
    : { backgroundColor: '#ffffff', borderColor: 'rgba(0,0,0,0.2)', color: '#000000' };
  const selectedSubTextColor = isDark ? 'rgba(0,0,0,0.82)' : 'rgba(255,255,255,0.88)';
  const unselectedSubTextColor = isDark ? 'rgba(255,255,255,0.78)' : 'rgba(0,0,0,0.72)';

  const todayIso = useMemo(() => getDeviceLocalTodayIso(), []);
  const defaultTrialEndIso = useMemo(() => addLocalDaysIso(todayIso, 7), [todayIso]);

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

  const [dateMode, setDateMode] = useState<'today' | 'pick'>('today');
  const [purchaseDate, setPurchaseDate] = useState(todayIso);

  const [isTrial, setIsTrial] = useState(false);
  const [trialEndDate, setTrialEndDate] = useState(defaultTrialEndIso);

  const [payVia, setPayVia] = useState<PayViaMethod>('UPI AutoPay');
  const [planAction, setPlanAction] = useState<SubscriptionPlan>('keep');
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});

  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanStatus, setScanStatus] = useState('');
  const [scanError, setScanError] = useState('');
  const [fromScreenshot, setFromScreenshot] = useState(false);
  const [confirmedShot, setConfirmedShot] = useState(false);

  const [savedSub, setSavedSub] = useState<Subscription | null>(null);
  const [showRemindChoices, setShowRemindChoices] = useState(false);
  const [reminderFeedback, setReminderFeedback] = useState('');
  const [showPostSavePrompt, setShowPostSavePrompt] = useState(false);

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

  const shouldShowPriceBox = isOtherApp || !platformEntry || customPriceMode || isTrial;

  const computedNextDate = useMemo(() => {
    if (isTrial) {
      return /^\d{4}-\d{2}-\d{2}$/.test(trialEndDate) ? trialEndDate : defaultTrialEndIso;
    }
    const baseDate = dateMode === 'today' ? todayIso : purchaseDate;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(baseDate)) return todayIso;
    return calculateNextChargeDate(baseDate, cycle, {
      customMonths: useCustomMonths && cycle !== 'weekly' ? customMonths : undefined,
    });
  }, [isTrial, trialEndDate, defaultTrialEndIso, dateMode, todayIso, purchaseDate, cycle, useCustomMonths, customMonths]);

  const numericPrice = Number(price);
  const hasValidPrice = Number.isFinite(numericPrice) && numericPrice > 0;

  const isDirty = useMemo(() => {
    if (name.trim() !== initialName.trim()) return true;
    if (selectedPlanId !== '') return true;
    if (price.trim() !== '') return true;
    if (isTrial) return true;
    if (dateMode === 'pick' && purchaseDate !== todayIso) return true;
    if (fromScreenshot) return true;
    return false;
  }, [name, initialName, selectedPlanId, price, isTrial, dateMode, purchaseDate, todayIso, fromScreenshot]);

  const clearError = (key: keyof FieldErrors) => {
    setErrors((prev) => {
      if (!prev[key] && !prev.general) return prev;
      const next = { ...prev };
      delete next[key];
      delete next.general;
      return next;
    });
  };

  const handleBeforeClose = () => {
    if (saving) return false;
    if (savedSub) return true;
    if (isDirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return false;
    }
    return true;
  };

  const resetForAnother = () => {
    setSavedSub(null);
    setShowRemindChoices(false);
    setReminderFeedback('');
    setShowPostSavePrompt(false);
    setName('');
    setIsOtherApp(false);
    setCategory('Streaming');
    setSelectedPlanId('');
    setCustomPriceMode(false);
    setPrice('');
    setCycle('monthly');
    setUseCustomMonths(false);
    setCustomMonths(1);
    setDateMode('today');
    setPurchaseDate(todayIso);
    setIsTrial(false);
    setTrialEndDate(defaultTrialEndIso);
    setConfirmDuplicate(false);
    setConfirmDiscard(false);
    setFromScreenshot(false);
    setConfirmedShot(false);
    setScanError('');
    setScanStatus('');
    setErrors({});
  };

  const handleSelectPopularApp = (appName: string, appCategory: SubscriptionCategory) => {
    setIsOtherApp(false);
    setName(appName);
    setCategory(appCategory);
    setSelectedPlanId('');
    setCustomPriceMode(false);
    setPrice('');
    setConfirmDuplicate(false);
    clearError('app');
    clearError('plan');
    clearError('price');
  };

  const handleSelectOtherApp = () => {
    setIsOtherApp(true);
    setName('');
    setSelectedPlanId('');
    setCustomPriceMode(true);
    setPrice('');
    setConfirmDuplicate(false);
    clearError('app');
    clearError('plan');
    clearError('price');
  };

  const handleSelectPlan = (opt: PlatformPlanOption) => {
    setSelectedPlanId(opt.id);
    setCustomPriceMode(false);
    setPrice(String(opt.amount));
    setCycle(opt.billingCycle);
    setUseCustomMonths(false);
    clearError('plan');
    clearError('price');
  };

  const handleSelectCustomPrice = () => {
    setSelectedPlanId('custom');
    setCustomPriceMode(true);
    setPrice('');
    clearError('plan');
    clearError('price');
  };

  const handleScanFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError('');
    setErrors({});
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
        setConfirmDuplicate(false);
        foundAny = true;
      }
      if (result.category) setCategory(result.category);
      if (result.amount) {
        setPrice(result.amount);
        setCustomPriceMode(true);
        foundAny = true;
      }
      if (result.date) {
        setDateMode('pick');
        setPurchaseDate(result.date > todayIso ? todayIso : result.date);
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
        setScanError('Could not read the app or price clearly. Please fill the fields above.');
      } else {
        setFromScreenshot(true);
        setConfirmedShot(false);
        setScanStatus('Filled from screenshot. Please check the details before saving.');
      }
    } catch {
      setFromScreenshot(false);
      setConfirmedShot(false);
      setScanStatus('');
      setScanError('Could not read this screenshot. Please fill the fields above.');
    } finally {
      setScanning(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: FieldErrors = {};

    if (!isLocalMode && user && !user.emailVerified) {
      nextErrors.general = 'Please verify your email address before saving to your account.';
    }
    if (atLimit) {
      nextErrors.general = MAX_SUBSCRIPTIONS_MESSAGE;
    }
    if (fromScreenshot && !confirmedShot) {
      nextErrors.general = 'Please confirm that the details from your screenshot look right.';
    }

    const cleanName = name.trim();
    if (!cleanName) {
      nextErrors.app = isOtherApp ? 'Enter the app name' : 'Choose an app';
    } else if (platformEntry && !isTrial && !selectedPlanId && !customPriceMode) {
      nextErrors.plan = 'Choose a plan';
    }

    if (shouldShowPriceBox && !hasValidPrice) {
      nextErrors.price = isTrial ? 'Enter the price after trial' : 'Enter the price';
    } else if (!platformEntry && !hasValidPrice) {
      nextErrors.price = 'Enter the price';
    }

    if (isTrial) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(trialEndDate)) {
        nextErrors.trialEndDate = 'Pick when the trial ends';
      }
    } else {
      const chosenDate = dateMode === 'today' ? todayIso : purchaseDate;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(chosenDate)) {
        nextErrors.purchaseDate = 'Pick a valid date';
      } else if (chosenDate > todayIso) {
        nextErrors.purchaseDate = 'Pick today or an earlier date';
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      if (nextErrors.trialEndDate || (isTrial && nextErrors.price)) {
        setShowMoreOptions(true);
      }
      setErrors(nextErrors);
      return;
    }

    if (duplicates.length > 0 && !confirmDuplicate) {
      setErrors({});
      setConfirmDuplicate(true);
      return;
    }

    setErrors({});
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
        ...(isTrial ? { trialEndDate: computedNextDate } : {}),
        payVia,
        paymentRail,
        plan: planAction,
      };
      let createdId = `saved_${Date.now()}`;
      if (isLocalMode || !user) {
        createdId = createLocalSubscription(payload);
      } else {
        const { createSubscription } = await import('../lib/dataService');
        const res = await createSubscription(user.uid, payload);
        if (typeof res === 'string' && res) createdId = res;
      }
      await refreshUserData();
      const createdSub: Subscription = {
        id: createdId,
        ownerId: isLocalMode || !user ? 'local' : user.uid,
        name: cleanName,
        category,
        amount: numericPrice,
        billingCycle: cycle,
        ...(billingIntervalMonths ? { billingIntervalMonths } : {}),
        nextRenewalDate: computedNextDate,
        status: 'active',
        trial: isTrial,
        payVia,
        paymentRail,
        plan: planAction,
        cancelledOn: '',
        paymentMethod: payVia,
        vendorUrl: '',
        cancelSteps: '',
        notes: '',
        proofRef: '',
        proofDate: '',
        proofNote: '',
        reminderDaysBefore: 3,
      };
      setSavedSub(createdSub);
      setShowRemindChoices(false);
      setReminderFeedback('');
      setConfirmDuplicate(false);
      setConfirmDiscard(false);
      if (isLocalMode && !hasPostSavePromptBeenShown()) {
        setShowPostSavePrompt(true);
      }
    } catch (err) {
      setErrors({
        general:
          err instanceof Error && err.message === MAX_SUBSCRIPTIONS_MESSAGE
            ? MAX_SUBSCRIPTIONS_MESSAGE
            : 'Could not save right now. Please try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (savedSub) {
    const result = getResultSummary(savedSub, currencyCode);
    const gcalUrl = buildGoogleCalendarUrl(savedSub, currencyCode);

    const handlePhoneCalendar = () => {
      const ok = downloadIcsReminders([savedSub], [3, 1], false, currencyCode);
      setReminderFeedback(
        ok
          ? `Calendar file downloaded. ${REMINDER_HELPER_NOTE}`
          : 'Could not create the calendar file. Try Google Calendar instead.'
      );
    };

    const dismissPostSavePrompt = () => {
      markPostSavePromptShown();
      setShowPostSavePrompt(false);
    };

    return (
      <ModalDialog
        title={savedSub.name}
        onClose={onClose}
        onBeforeClose={handleBeforeClose}
      >
        <div className="space-y-5 text-black">
          <div className="rounded-[18px] border border-black/15 bg-black/[0.025] p-5 sm:p-6 space-y-2 text-center">
            <p className="text-[12px] uppercase tracking-[0.08em] font-semibold text-black/65">
              {savedSub.trial ? 'Free trial saved' : 'Saved to your list'}
            </p>
            <h3 className="font-display font-bold text-[clamp(1.75rem,5vw,2.4rem)] leading-[1.1] tracking-[-0.03em] text-black">
              {result.headline}
            </h3>
            <p className="text-[16px] leading-[1.5] text-black/85">
              {result.subtext}
            </p>
          </div>

          <div className="space-y-3">
            {!showRemindChoices ? (
              <button
                type="button"
                onClick={() => setShowRemindChoices(true)}
                className="liquid-glass-cta min-h-[48px] w-full inline-flex items-center justify-center rounded-full px-6 text-[16px] font-medium text-white cursor-pointer"
              >
                Remind me
              </button>
            ) : (
              <div className="rounded-[16px] border border-black/15 bg-white p-4 space-y-3">
                <p className="text-[14px] font-semibold text-black">
                  Choose where to get your reminder
                </p>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <a
                    href={gcalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setReminderFeedback(REMINDER_HELPER_NOTE)}
                    className="liquid-glass-cta min-h-[44px] inline-flex items-center justify-center rounded-full px-4 text-[14px] font-medium text-white cursor-pointer"
                  >
                    Google Calendar
                  </a>
                  <button
                    type="button"
                    onClick={handlePhoneCalendar}
                    className="liquid-glass-btn-subtle min-h-[44px] inline-flex items-center justify-center rounded-full px-4 text-[14px] font-medium text-black cursor-pointer"
                  >
                    Phone calendar
                  </button>
                </div>
                <p className="text-[13px] text-black/75 text-center">
                  {REMINDER_HELPER_NOTE}
                </p>
                {reminderFeedback && (
                  <p role="status" className="text-[13px] font-medium text-black text-center">
                    {reminderFeedback}
                  </p>
                )}
              </div>
            )}

            <div className="grid sm:grid-cols-3 gap-2.5">
              <a
                href={result.guideHref}
                onClick={(e) => {
                  e.preventDefault();
                  onClose();
                  navigateTo(result.guideHref);
                }}
                className="liquid-glass-btn-subtle min-h-[44px] inline-flex items-center justify-center rounded-full px-4 text-[14px] font-medium text-black cursor-pointer text-center"
              >
                How to cancel
              </a>
              <button
                type="button"
                onClick={resetForAnother}
                className="liquid-glass-btn-subtle min-h-[44px] inline-flex items-center justify-center rounded-full px-4 text-[14px] font-medium text-black cursor-pointer"
              >
                Add another
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigateTo('/dashboard');
                }}
                className="liquid-glass-btn-subtle min-h-[44px] inline-flex items-center justify-center rounded-full px-4 text-[14px] font-medium text-black cursor-pointer"
              >
                See my list
              </button>
            </div>
          </div>

          {showPostSavePrompt && (
            <div className="rounded-[14px] border border-black/15 bg-black/[0.025] p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] text-black leading-[1.45] flex-1 min-w-[200px]">
                Want this list on another phone too? You can sign in anytime — it&apos;s optional.
              </p>
              <div className="flex items-center gap-2">
                <a
                  href="/auth"
                  onClick={(e) => {
                    e.preventDefault();
                    dismissPostSavePrompt();
                    onClose();
                    navigateTo('/auth');
                  }}
                  className="liquid-glass-btn-subtle min-h-[44px] inline-flex items-center justify-center rounded-full px-4 text-[13px] font-medium text-black cursor-pointer"
                >
                  Sign in
                </a>
                <button
                  type="button"
                  onClick={dismissPostSavePrompt}
                  className="min-h-[44px] inline-flex items-center justify-center px-3 text-[13px] font-medium text-black/75 underline underline-offset-4 cursor-pointer hover:text-black"
                >
                  Not now
                </button>
              </div>
            </div>
          )}
        </div>
      </ModalDialog>
    );
  }

  return (
    <ModalDialog
      title="Add a subscription"
      onClose={onClose}
      onBeforeClose={handleBeforeClose}
      flush
    >
      <form
        noValidate
        onSubmit={handleSubmit}
        className="flex flex-col min-h-0 flex-1 text-[16px] text-black"
      >
        <div
          className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 pt-3.5 space-y-4 ${
            dateMode === 'pick' ? 'pb-12' : 'pb-5'
          }`}
        >
        {atLimit && (
          <div
            role="alert"
            className="rounded-[12px] border border-black bg-white px-3.5 py-2.5 text-[14px] text-black"
          >
            <strong>Limit reached:</strong> {MAX_SUBSCRIPTIONS_MESSAGE}
          </div>
        )}

        {/* a) App */}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-semibold text-[15px] text-black">Which app?</p>
            {errors.app && (
              <span role="alert" className="text-[13px] font-semibold text-black">
                {errors.app}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {SUBSCRIPTION_PLANS.map((app) => {
              const selected = !isOtherApp && name.trim().toLowerCase() === app.name.toLowerCase();
              return (
                <button
                  key={app.name}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleSelectPopularApp(app.name, app.category)}
                  style={selected ? selectedSurfaceStyle : unselectedSurfaceStyle}
                  className="min-h-[44px] rounded-[11px] border px-3 py-2 text-[13.5px] font-medium cursor-pointer transition-opacity hover:opacity-90"
                >
                  {app.name}
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={isOtherApp}
              onClick={handleSelectOtherApp}
              style={isOtherApp ? selectedSurfaceStyle : unselectedSurfaceStyle}
              className="min-h-[44px] rounded-[11px] border px-3 py-2 text-[13.5px] font-medium cursor-pointer transition-opacity hover:opacity-90"
            >
              Other
            </button>
          </div>

          {isOtherApp && (
            <label className="block font-medium text-[15px] text-black pt-1">
              App name
              <input
                name="name"
                type="text"
                maxLength={80}
                value={name}
                onChange={(e) => {
                  const val = e.target.value;
                  setName(val);
                  setConfirmDuplicate(false);
                  clearError('app');
                  if (val.trim()) setCategory(inferCategory(val.trim()));
                }}
                placeholder="e.g. Gym, Canva, Google One"
                className={INPUT_CLASS}
              />
            </label>
          )}
        </div>

        {/* b) Plan */}
        {platformEntry && (
          <div className="space-y-2.5 rounded-[14px] border border-black/15 bg-black/[0.02] p-3.5">
            <div className="flex flex-wrap items-baseline justify-between gap-1">
              <p className="text-[15px] font-semibold text-black">Which plan?</p>
              {errors.plan ? (
                <span role="alert" className="text-[13px] font-semibold text-black">
                  {errors.plan}
                </span>
              ) : (
                <span className="text-[12px] text-black/65">
                  Checked {PLANS_LAST_CHECKED}
                </span>
              )}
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
                    style={selected ? selectedSurfaceStyle : unselectedSurfaceStyle}
                    className="min-h-[44px] rounded-[11px] border px-3 py-2 text-left cursor-pointer transition-opacity hover:opacity-95"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-semibold text-[14px]"
                        style={{ color: selected ? selectedSurfaceStyle.color : unselectedSurfaceStyle.color }}
                      >
                        {opt.label}
                      </span>
                      <span
                        className="font-mono font-bold text-[14px] tabular-nums shrink-0"
                        style={{ color: selected ? selectedSurfaceStyle.color : unselectedSurfaceStyle.color }}
                      >
                        ₹{opt.amount.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <p
                      className="text-[12px] mt-0.5 leading-[1.35]"
                      style={{ color: selected ? selectedSubTextColor : unselectedSubTextColor }}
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
                style={customPriceMode ? selectedSurfaceStyle : unselectedSurfaceStyle}
                className="min-h-[44px] rounded-[11px] border px-3 py-2 text-left cursor-pointer transition-opacity hover:opacity-95"
              >
                <span
                  className="font-semibold text-[14px]"
                  style={{ color: customPriceMode ? selectedSurfaceStyle.color : unselectedSurfaceStyle.color }}
                >
                  My price is different
                </span>
                <p
                  className="text-[12px] mt-0.5 leading-[1.35]"
                  style={{ color: customPriceMode ? selectedSubTextColor : unselectedSubTextColor }}
                >
                  Enter your own price
                </p>
              </button>
            </div>
            <p className="text-[12px] text-black/70">{PLANS_DISCLAIMER}</p>
          </div>
        )}

        {/* Price box outside More options: only for Other or My price is different (non-trial) */}
        {shouldShowPriceBox && !isTrial && (
          <label className="block font-medium text-[16px] text-black">
            <span className="flex items-baseline justify-between gap-2">
              <span>Price ({currencySymbol})</span>
              {errors.price && (
                <span role="alert" className="text-[13px] font-semibold text-black">
                  {errors.price}
                </span>
              )}
            </span>
            <input
              name="price"
              type="number"
              inputMode="decimal"
              min="1"
              max="100000"
              step="0.01"
              value={price}
              onChange={(e) => {
                setPrice(e.target.value);
                clearError('price');
                if (selectedPlanId !== 'custom') setSelectedPlanId('');
              }}
              placeholder="e.g. 199"
              className={INPUT_CLASS}
            />
          </label>
        )}

        {/* d) When did you last pay? (hidden for free trials since they ask "When does it end?") */}
        {!isTrial && (
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-medium text-[15px] text-black">When did you last pay?</p>
              {errors.purchaseDate && (
                <span role="alert" className="text-[13px] font-semibold text-black">
                  {errors.purchaseDate}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={dateMode === 'today'}
                onClick={() => {
                  setDateMode('today');
                  setPurchaseDate(todayIso);
                  clearError('purchaseDate');
                }}
                style={dateMode === 'today' ? selectedSurfaceStyle : unselectedSurfaceStyle}
                className="min-h-[44px] rounded-[11px] border px-3 py-2 text-[14px] font-medium cursor-pointer transition-opacity hover:opacity-90"
              >
                Today
              </button>
              <button
                type="button"
                aria-pressed={dateMode === 'pick'}
                onClick={() => {
                  setDateMode('pick');
                  clearError('purchaseDate');
                }}
                style={dateMode === 'pick' ? selectedSurfaceStyle : unselectedSurfaceStyle}
                className="min-h-[44px] rounded-[11px] border px-3 py-2 text-[14px] font-medium cursor-pointer transition-opacity hover:opacity-90"
              >
                Pick a date
              </button>
            </div>
            {dateMode === 'pick' && (
              <div className="pt-1">
                <DatePill
                  label="Date you last paid"
                  value={isoToLocalDate(purchaseDate)}
                  maxDate={isoToLocalDate(todayIso)}
                  align="start"
                  onChange={(d) => {
                    setPurchaseDate(localDateToIso(d));
                    clearError('purchaseDate');
                  }}
                />
              </div>
            )}
          </div>
        )}

        {/* Next charge preview */}
        {name.trim() && hasValidPrice && (
          <div
            role="status"
            className="rounded-[12px] border border-black/20 bg-black/[0.03] px-3.5 py-2.5 text-[14px] text-black flex flex-wrap items-center justify-between gap-2"
          >
            <span>
              {isTrial ? 'Trial ends' : 'Next payment'}:{' '}
              <strong className="font-mono">{formatDisplayDate(computedNextDate)}</strong>
            </span>
            <span className="font-mono font-semibold tabular-nums">
              {formatMoney(numericPrice, currencyCode)} ·{' '}
              {formatHowOften(
                useCustomMonths ? 'custom' : cycle,
                useCustomMonths ? customMonths : undefined
              )}
            </span>
          </div>
        )}

        {/* More options (stays closed) */}
        <div className="border-t border-black/10 pt-1">
          <button
            type="button"
            aria-expanded={showMoreOptions}
            onClick={() => setShowMoreOptions((prev) => !prev)}
            className="min-h-[44px] inline-flex items-center gap-1.5 text-[14px] font-semibold text-black hover:underline underline-offset-4 cursor-pointer"
          >
            {showMoreOptions ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
            <span>More options</span>
          </button>

          {showMoreOptions && (
            <div className="mt-2 space-y-4">
              {/* Free trial switch */}
              <div className="rounded-[12px] border border-black/15 bg-black/[0.02] p-3.5 space-y-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer min-h-[44px]">
                  <span className="font-medium text-[15px] text-black">
                    I&apos;m on a free trial
                  </span>
                  <input
                    type="checkbox"
                    role="switch"
                    aria-checked={isTrial}
                    checked={isTrial}
                    onChange={(e) => {
                      setIsTrial(e.target.checked);
                      clearError('trialEndDate');
                      clearError('plan');
                      clearError('price');
                    }}
                    className="accent-black w-5 h-5 rounded cursor-pointer"
                  />
                </label>

                {isTrial && (
                  <>
                    <div className="block font-medium text-[15px] text-black space-y-1.5">
                      <span className="flex items-baseline justify-between gap-2">
                        <span>When does it end?</span>
                        {errors.trialEndDate && (
                          <span role="alert" className="text-[13px] font-semibold text-black">
                            {errors.trialEndDate}
                          </span>
                        )}
                      </span>
                      <DatePill
                        label="Trial end date"
                        value={isoToLocalDate(trialEndDate)}
                        minDate={isoToLocalDate(todayIso)}
                        align="start"
                        onChange={(d) => {
                          setTrialEndDate(localDateToIso(d));
                          clearError('trialEndDate');
                        }}
                      />
                    </div>
                    <label className="block font-medium text-[15px] text-black">
                      <span className="flex items-baseline justify-between gap-2">
                        <span>Price after trial ({currencySymbol})</span>
                        {errors.price && (
                          <span role="alert" className="text-[13px] font-semibold text-black">
                            {errors.price}
                          </span>
                        )}
                      </span>
                      <input
                        name="price"
                        type="number"
                        inputMode="decimal"
                        min="1"
                        max="100000"
                        step="0.01"
                        value={price}
                        onChange={(e) => {
                          setPrice(e.target.value);
                          clearError('price');
                        }}
                        placeholder="e.g. 199"
                        className={INPUT_CLASS}
                      />
                    </label>
                  </>
                )}
              </div>

              {/* How often do you pay? */}
              <label className="block font-medium text-[15px] text-black">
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
                  {useCustomMonths && <option value="custom">Custom months</option>}
                </select>
              </label>

              {/* Fill from screenshot */}
              <div className="rounded-[14px] border border-black/15 bg-black/[0.025] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[14px] text-black">
                      Fill from screenshot
                    </p>
                    <p className="text-[12px] text-black/70">
                      Reads the image in your browser. Nothing is uploaded.
                    </p>
                  </div>
                  <label className="liquid-glass-btn-subtle min-h-[44px] inline-flex items-center justify-center rounded-[10px] px-3.5 py-2 text-[13px] font-medium cursor-pointer">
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
                <label className="block font-medium text-[14px] text-black">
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

                <label className="block font-medium text-[14px] text-black">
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
                <label className="block font-medium text-[14px] text-black">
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

                <label className="block font-medium text-[14px] text-black">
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
          <label className="flex items-start gap-2.5 rounded-[10px] border border-black bg-white p-3 text-[13px] font-medium text-black cursor-pointer">
            <input
              type="checkbox"
              checked={confirmedShot}
              onChange={(e) => {
                setConfirmedShot(e.target.checked);
                clearError('general');
              }}
              className="accent-black w-5 h-5 mt-0.5 rounded shrink-0"
            />
            <span>I checked the details filled from my screenshot and they look right.</span>
          </label>
        )}

        {errors.general && (
          <p
            role="alert"
            className="text-[14px] font-medium text-black border border-black bg-white rounded-[10px] px-3.5 py-2.5"
          >
            {errors.general}
          </p>
        )}

        {confirmDuplicate && duplicates.length > 0 && (
          <div
            role="alert"
            className="rounded-[12px] border border-black bg-white p-3.5 text-[14px] text-black space-y-2.5"
          >
            <p className="font-semibold">
              You already added {name.trim()}. Add another one?
            </p>
            <p className="text-[13px] text-black/75">
              Existing entry: <strong>{duplicates[0].name}</strong> (
              {formatMoney(duplicates[0].amount, currencyCode)}).
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={saving}
                className="liquid-glass-cta min-h-[44px] inline-flex items-center justify-center rounded-full px-5 text-[14px] font-medium cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Yes, add another'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmDuplicate(false)}
                className="liquid-glass-btn-subtle min-h-[44px] inline-flex items-center justify-center rounded-full px-4 text-[14px] font-medium text-black cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        </div>

        <div className="shrink-0 px-4 sm:px-6 py-2.5 pb-[max(10px,env(safe-area-inset-bottom))] bg-white border-t border-black/10">
          {confirmDiscard ? (
            <div role="alert" className="flex items-center justify-between gap-2">
              <p className="font-semibold text-[14px] text-black shrink-0">Discard this?</p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(false)}
                  className="liquid-glass-btn-subtle min-h-[44px] inline-flex items-center justify-center rounded-full px-3 text-[13px] font-medium text-black cursor-pointer whitespace-nowrap"
                >
                  Keep editing
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="liquid-glass-cta min-h-[44px] inline-flex items-center justify-center rounded-full px-4 text-[13px] font-medium cursor-pointer whitespace-nowrap"
                >
                  Discard
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  if (handleBeforeClose()) onClose();
                }}
                className="liquid-glass-btn-subtle min-h-[44px] shrink-0 inline-flex items-center justify-center rounded-full px-4 text-[13.5px] font-medium text-black cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={atLimit || saving || scanning || (fromScreenshot && !confirmedShot)}
                className="liquid-glass-cta min-h-[44px] flex-1 min-w-0 inline-flex items-center justify-center rounded-full px-3 sm:px-5 text-[13.5px] sm:text-[14.5px] font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {saving ? 'Saving…' : 'Show my cancel date'}
              </button>
            </div>
          )}
        </div>
      </form>
    </ModalDialog>
  );
}
