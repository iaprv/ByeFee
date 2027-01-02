import {
  BillingCycle,
  clampIntervalMonths,
  CurrencyCode,
  EventType,
  getTodayIso,
  inferCategory,
  isPaymentRail,
  isUpiAppTag,
  isUpiCapType,
  isValidIsoDate,
  PAYMENT_RAIL_META,
  PaymentRail,
  paymentRailToPayVia,
  PayViaMethod,
  payViaToPaymentRail,
  ReminderSettings,
  sanitizeText,
  Subscription,
  SubscriptionCategory,
  SubscriptionEvent,
  SubscriptionPlan,
  SubscriptionStatus,
  SupportTicket,
  TicketType,
  UPIAppTag,
  UPICapType,
  UserProfile,
} from '../types';
import { getDb, handleFirestoreError, OperationType } from './firebase';
import { isSafeProofDataUrl } from './localProofStore';

let fsPromise: Promise<{
  db: Awaited<ReturnType<typeof getDb>>;
  fs: typeof import('firebase/firestore/lite');
}> | null = null;

function loadFirestore() {
  if (!fsPromise) {
    fsPromise = Promise.all([getDb(), import('firebase/firestore/lite')]).then(([db, fs]) => ({
      db,
      fs,
    }));
  }
  return fsPromise;
}

const LEGACY_KEY = 'byefee-v1';

export const MAX_SUBSCRIPTIONS = 100;
export const MAX_SUBSCRIPTIONS_MESSAGE =
  'You have reached the limit of 100 subscriptions. Remove one before adding another.';

function makeId(prefix: string): string {
  let random: string;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    random = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  } else if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    random = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  } else {
    throw new Error('Secure random generator is unavailable in this browser.');
  }
  return `${prefix}_${Date.now()}_${random}`;
}

export function defaultReminders(uid: string): ReminderSettings {
  return {
    uid,
    emailEnabled: true,
    inAppEnabled: true,
    daysBefore: 3,
    leadDays: [7, 3, 1],
    hinglish: false,
    lastCheckup: '',
    priceHikeAlerts: true,
    weeklyDigest: false,
    quietHoursEnabled: true,
    reminderTime: '09:00',
  };
}

export function normalizeSubscription(id: string, raw: Record<string, unknown>): Subscription {
  const status = (raw.status as SubscriptionStatus) || 'active';
  const cancelledOn =
    typeof raw.cancelledOn === 'string'
      ? raw.cancelledOn
      : status === 'cancelled'
        ? getTodayIso()
        : '';
  const payViaRaw = typeof raw.payVia === 'string' ? raw.payVia : 'UPI AutoPay';
  const payVia: PayViaMethod = [
    'UPI AutoPay',
    'Card',
    'Google Play',
    'Apple App Store',
    'Other',
  ].includes(payViaRaw)
    ? (payViaRaw as PayViaMethod)
    : 'Other';
  const cycleRaw = typeof raw.billingCycle === 'string' ? raw.billingCycle : 'monthly';
  const billingCycle: BillingCycle = [
    'weekly',
    'monthly',
    'quarterly',
    'half_yearly',
    'yearly',
  ].includes(cycleRaw)
    ? (cycleRaw as BillingCycle)
    : 'monthly';
  const billingIntervalMonths =
    billingCycle === 'weekly' ? undefined : clampIntervalMonths(raw.billingIntervalMonths);
  const paymentRail: PaymentRail = isPaymentRail(raw.paymentRail)
    ? raw.paymentRail
    : payViaToPaymentRail(payVia);
  const upiApp = paymentRail === 'UPI AutoPay' && isUpiAppTag(raw.upiApp) ? raw.upiApp : undefined;
  const mandateRef =
    paymentRail === 'UPI AutoPay' && typeof raw.mandateRef === 'string'
      ? sanitizeText(raw.mandateRef, 80)
      : '';
  const upiCapType =
    paymentRail === 'UPI AutoPay' && isUpiCapType(raw.upiCapType) ? raw.upiCapType : undefined;
  const mandateValidUntil =
    paymentRail === 'UPI AutoPay' &&
    typeof raw.mandateValidUntil === 'string' &&
    isValidIsoDate(raw.mandateValidUntil)
      ? raw.mandateValidUntil
      : '';

  return {
    id,
    ownerId: String(raw.ownerId || ''),
    name: String(raw.name || 'Subscription'),
    category: (raw.category as SubscriptionCategory) || 'Other',
    amount: Number(raw.amount) || 0,
    billingCycle,
    ...(billingIntervalMonths ? { billingIntervalMonths } : {}),
    nextRenewalDate: String(raw.nextRenewalDate || getTodayIso()),
    status,
    trial: Boolean(raw.trial),
    payVia,
    paymentRail,
    ...(upiApp ? { upiApp } : {}),
    ...(mandateRef ? { mandateRef } : {}),
    ...(upiCapType ? { upiCapType } : {}),
    ...(mandateValidUntil ? { mandateValidUntil } : {}),
    plan: raw.plan === 'cancel' ? 'cancel' : 'keep',
    cancelledOn,
    paymentMethod: String(raw.paymentMethod || ''),
    vendorUrl: String(raw.vendorUrl || ''),
    cancelSteps: String(raw.cancelSteps || ''),
    notes: String(raw.notes || ''),
    proofRef: String(raw.proofRef || ''),
    proofDate: String(raw.proofDate || ''),
    proofNote: String(raw.proofNote || ''),
    reminderDaysBefore: ([0, 1, 3, 7, 14].includes(Number(raw.reminderDaysBefore))
      ? Number(raw.reminderDaysBefore)
      : 3) as 0 | 1 | 3 | 7 | 14,
    previousAmount:
      typeof raw.previousAmount === 'number' && raw.previousAmount > 0 ? raw.previousAmount : 0,
    priceChangedOn:
      typeof raw.priceChangedOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.priceChangedOn)
        ? raw.priceChangedOn
        : '',
    lastUsedCheckMonth:
      typeof raw.lastUsedCheckMonth === 'string' &&
      /^\d{4}-(0[1-9]|1[0-2])$/.test(raw.lastUsedCheckMonth)
        ? raw.lastUsedCheckMonth
        : '',
    lastUsedAnswer:
      raw.lastUsedAnswer === 'yes' || raw.lastUsedAnswer === 'no' ? raw.lastUsedAnswer : '',
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

export function normalizeReminders(uid: string, raw: Record<string, unknown>): ReminderSettings {
  const leadRaw = Array.isArray(raw.leadDays)
    ? raw.leadDays.filter((n) => typeof n === 'number' && [1, 3, 7, 14].includes(n)).slice(0, 4)
    : [7, 3, 1];
  const lastCheckup =
    typeof raw.lastCheckup === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.lastCheckup)
      ? raw.lastCheckup
      : '';
  return {
    uid,
    emailEnabled: raw.emailEnabled !== undefined ? Boolean(raw.emailEnabled) : true,
    inAppEnabled: raw.inAppEnabled !== undefined ? Boolean(raw.inAppEnabled) : true,
    daysBefore: ([1, 3, 7, 14].includes(Number(raw.daysBefore))
      ? Number(raw.daysBefore)
      : 3) as 1 | 3 | 7 | 14,
    leadDays: leadRaw as number[],
    hinglish: Boolean(raw.hinglish),
    lastCheckup,
    priceHikeAlerts: raw.priceHikeAlerts !== undefined ? Boolean(raw.priceHikeAlerts) : true,
    weeklyDigest: Boolean(raw.weeklyDigest),
    quietHoursEnabled: raw.quietHoursEnabled !== undefined ? Boolean(raw.quietHoursEnabled) : true,
    reminderTime:
      typeof raw.reminderTime === 'string' && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(raw.reminderTime)
        ? raw.reminderTime
        : '09:00',
    updatedAt: raw.updatedAt,
  };
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const { db, fs } = await loadFirestore();
    const snap = await fs.getDoc(fs.doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureUserProfile(params: {
  uid: string;
  displayName: string;
  email: string;
}): Promise<UserProfile> {
  const existing = await getUserProfile(params.uid);
  if (existing) return existing;

  const path = `users/${params.uid}`;
  const cleanName = sanitizeText(params.displayName || 'ByeFee User', 80) || 'ByeFee User';
  const cleanEmail = sanitizeText(params.email || 'user@byefee.app', 160);
  const { db, fs } = await loadFirestore();
  const payload = {
    uid: params.uid,
    displayName: cleanName,
    email: cleanEmail,
    currency: 'INR' as CurrencyCode,
    monthlyBudget: 5000,
    createdAt: fs.serverTimestamp(),
    updatedAt: fs.serverTimestamp(),
  };

  try {
    await fs.setDoc(fs.doc(db, 'users', params.uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    uid: payload.uid,
    displayName: payload.displayName,
    email: payload.email,
    currency: payload.currency,
    monthlyBudget: payload.monthlyBudget,
  };
}

export async function updateUserProfile(
  uid: string,
  updates: { displayName: string; currency: CurrencyCode; monthlyBudget: number }
): Promise<void> {
  const path = `users/${uid}`;
  const cleanName = sanitizeText(updates.displayName, 80) || 'ByeFee User';
  const budget = Math.max(0, Math.min(1000000, Number(updates.monthlyBudget) || 0));

  try {
    const { db, fs } = await loadFirestore();
    await fs.updateDoc(fs.doc(db, 'users', uid), {
      displayName: cleanName,
      currency: updates.currency,
      monthlyBudget: budget,
      updatedAt: fs.serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getReminderSettings(uid: string): Promise<ReminderSettings> {
  const path = `users/${uid}/preferences/reminders`;
  try {
    const { db, fs } = await loadFirestore();
    const snap = await fs.getDoc(fs.doc(db, 'users', uid, 'preferences', 'reminders'));
    if (!snap.exists()) return defaultReminders(uid);
    return normalizeReminders(uid, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveReminderSettings(settings: ReminderSettings): Promise<void> {
  const path = `users/${settings.uid}/preferences/reminders`;
  const timeValid = /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(settings.reminderTime)
    ? settings.reminderTime
    : '09:00';
  const days: 1 | 3 | 7 | 14 = ([1, 3, 7, 14].includes(settings.daysBefore)
    ? settings.daysBefore
    : 3) as 1 | 3 | 7 | 14;
  const leadDays = Array.from(
    new Set(settings.leadDays.filter((n) => [1, 3, 7, 14].includes(n)))
  )
    .sort((a, b) => b - a)
    .slice(0, 4);
  const lastCheckup = /^\d{4}-\d{2}-\d{2}$/.test(settings.lastCheckup)
    ? settings.lastCheckup
    : '';

  try {
    const { db, fs } = await loadFirestore();
    const ref = fs.doc(db, 'users', settings.uid, 'preferences', 'reminders');
    const payload = {
      uid: settings.uid,
      emailEnabled: Boolean(settings.emailEnabled),
      inAppEnabled: Boolean(settings.inAppEnabled),
      daysBefore: days,
      leadDays,
      hinglish: Boolean(settings.hinglish),
      lastCheckup,
      priceHikeAlerts: Boolean(settings.priceHikeAlerts),
      weeklyDigest: Boolean(settings.weeklyDigest),
      quietHoursEnabled: Boolean(settings.quietHoursEnabled),
      reminderTime: timeValid,
      updatedAt: fs.serverTimestamp(),
    };

    const snap = await fs.getDoc(ref);
    if (snap.exists()) {
      await fs.updateDoc(ref, {
        emailEnabled: payload.emailEnabled,
        inAppEnabled: payload.inAppEnabled,
        daysBefore: payload.daysBefore,
        leadDays: payload.leadDays,
        hinglish: payload.hinglish,
        lastCheckup: payload.lastCheckup,
        priceHikeAlerts: payload.priceHikeAlerts,
        weeklyDigest: payload.weeklyDigest,
        quietHoursEnabled: payload.quietHoursEnabled,
        reminderTime: payload.reminderTime,
        updatedAt: fs.serverTimestamp(),
      });
    } else {
      await fs.setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listSubscriptions(uid: string): Promise<Subscription[]> {
  const path = `users/${uid}/subscriptions`;
  try {
    const { db, fs } = await loadFirestore();
    const q = fs.query(
      fs.collection(db, 'users', uid, 'subscriptions'),
      fs.where('ownerId', '==', uid),
      fs.limit(MAX_SUBSCRIPTIONS)
    );
    const snap = await fs.getDocs(q);
    return snap.docs
      .map((d) => normalizeSubscription(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.nextRenewalDate.localeCompare(b.nextRenewalDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSubscription(
  uid: string,
  input: {
    name: string;
    category?: SubscriptionCategory;
    amount: number;
    billingCycle: BillingCycle;
    billingIntervalMonths?: number;
    nextRenewalDate: string;
    status?: SubscriptionStatus;
    trial?: boolean;
    payVia?: PayViaMethod;
    paymentRail?: PaymentRail;
    upiApp?: UPIAppTag;
    mandateRef?: string;
    upiCapType?: UPICapType;
    mandateValidUntil?: string;
    plan?: SubscriptionPlan;
    cancelledOn?: string;
    paymentMethod?: string;
    vendorUrl?: string;
    cancelSteps?: string;
    notes?: string;
    reminderDaysBefore?: 0 | 1 | 3 | 7 | 14;
    proofRef?: string;
    proofDate?: string;
    proofNote?: string;
  }
): Promise<string> {
  // Enforce the 100-subscription cap with a bounded query.
  const countPath = `users/${uid}/subscriptions`;
  const { db, fs } = await loadFirestore();
  let existingCount = 0;
  try {
    const countQuery = fs.query(
      fs.collection(db, 'users', uid, 'subscriptions'),
      fs.where('ownerId', '==', uid),
      fs.limit(MAX_SUBSCRIPTIONS)
    );
    const existingSnap = await fs.getDocs(countQuery);
    existingCount = existingSnap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, countPath);
  }
  if (existingCount >= MAX_SUBSCRIPTIONS) {
    throw new Error(MAX_SUBSCRIPTIONS_MESSAGE);
  }

  const cleanName = sanitizeText(input.name, 80);
  if (!cleanName) {
    throw new Error('Please enter a valid subscription name.');
  }
  if (!isValidIsoDate(input.nextRenewalDate)) {
    throw new Error('Date must use YYYY-MM-DD format.');
  }

  const subId = makeId('sub');
  const path = `users/${uid}/subscriptions/${subId}`;
  const cleanAmount = Number(
    Math.max(0.01, Math.min(100000, Number(input.amount) || 0.01)).toFixed(2)
  );
  const rail: PaymentRail =
    input.paymentRail ?? (input.payVia ? payViaToPaymentRail(input.payVia) : 'UPI AutoPay');
  const payVia: PayViaMethod = input.payVia ?? paymentRailToPayVia(rail);
  const defaultSteps = PAYMENT_RAIL_META[rail].steps
    .map((step, i) => `${i + 1}. ${step}`)
    .join('\n');
  const billingIntervalMonths =
    input.billingCycle === 'weekly' ? undefined : clampIntervalMonths(input.billingIntervalMonths);

  const payload: Record<string, unknown> = {
    ownerId: uid,
    name: cleanName,
    category: input.category ?? inferCategory(cleanName),
    amount: cleanAmount,
    billingCycle: input.billingCycle,
    nextRenewalDate: input.nextRenewalDate,
    status: input.status ?? (input.cancelledOn ? 'cancelled' : 'active'),
    trial: Boolean(input.trial),
    payVia,
    paymentRail: rail,
    plan: input.plan ?? 'keep',
    cancelledOn: sanitizeText(input.cancelledOn ?? '', 40),
    paymentMethod: sanitizeText(input.paymentMethod ?? rail, 60),
    vendorUrl: sanitizeText(input.vendorUrl ?? '', 240),
    cancelSteps: sanitizeText(input.cancelSteps ?? defaultSteps, 1200),
    notes: sanitizeText(input.notes ?? '', 800),
    proofRef: sanitizeText(input.proofRef ?? '', 240),
    proofDate: /^\d{4}-\d{2}-\d{2}$/.test(input.proofDate ?? '') ? input.proofDate! : '',
    proofNote: sanitizeText(input.proofNote ?? '', 600),
    reminderDaysBefore: input.reminderDaysBefore ?? 3,
    createdAt: fs.serverTimestamp(),
    updatedAt: fs.serverTimestamp(),
  };
  if (billingIntervalMonths) {
    payload.billingIntervalMonths = billingIntervalMonths;
  }
  if (rail === 'UPI AutoPay') {
    if (input.upiApp && isUpiAppTag(input.upiApp)) payload.upiApp = input.upiApp;
    const cleanRef = sanitizeText(input.mandateRef ?? '', 80);
    if (cleanRef) payload.mandateRef = cleanRef;
    if (input.upiCapType && isUpiCapType(input.upiCapType)) payload.upiCapType = input.upiCapType;
    if (input.mandateValidUntil && isValidIsoDate(input.mandateValidUntil)) {
      payload.mandateValidUntil = input.mandateValidUntil;
    }
  }

  try {
    await fs.setDoc(fs.doc(db, 'users', uid, 'subscriptions', subId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  await addSubscriptionEvent(uid, subId, {
    type: 'created',
    title: payload.trial ? 'Free trial added' : 'Subscription added',
    amount: cleanAmount,
    eventDate: getTodayIso(),
    details: `${input.billingCycle} plan via ${rail} · next date ${input.nextRenewalDate}.`,
  });

  return subId;
}

export async function toggleSubscriptionCancelled(
  uid: string,
  subId: string,
  markCancelled: boolean,
  amount: number
): Promise<void> {
  const path = `users/${uid}/subscriptions/${subId}`;
  const status: SubscriptionStatus = markCancelled ? 'cancelled' : 'active';
  const cancelledOn = markCancelled ? new Date().toISOString() : '';

  try {
    const { db, fs } = await loadFirestore();
    await fs.updateDoc(fs.doc(db, 'users', uid, 'subscriptions', subId), {
      status,
      cancelledOn,
      updatedAt: fs.serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await addSubscriptionEvent(uid, subId, {
    type: markCancelled ? 'cancelled' : 'reactivated',
    title: markCancelled ? 'Marked as cancelled' : 'Restored to active',
    amount,
    eventDate: getTodayIso(),
    details: markCancelled
      ? 'Added to your annual savings jar.'
      : 'Moved back to upcoming payments.',
  });
}

export async function markTrialKept(
  uid: string,
  subId: string,
  amount: number
): Promise<void> {
  const path = `users/${uid}/subscriptions/${subId}`;
  try {
    const { db, fs } = await loadFirestore();
    await fs.updateDoc(fs.doc(db, 'users', uid, 'subscriptions', subId), {
      trial: false,
      updatedAt: fs.serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await addSubscriptionEvent(uid, subId, {
    type: 'updated',
    title: 'Trial kept as paid plan',
    amount,
    eventDate: getTodayIso(),
    details: 'Converted from free trial to active paid subscription.',
  });
}

export async function toggleSubscriptionPlan(
  uid: string,
  subId: string,
  nextPlan: SubscriptionPlan
): Promise<void> {
  const path = `users/${uid}/subscriptions/${subId}`;
  try {
    const { db, fs } = await loadFirestore();
    await fs.updateDoc(fs.doc(db, 'users', uid, 'subscriptions', subId), {
      plan: nextPlan,
      updatedAt: fs.serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateSubscriptionDetails(
  uid: string,
  subId: string,
  input: {
    name: string;
    category: SubscriptionCategory;
    nextRenewalDate: string;
    billingCycle: BillingCycle;
    billingIntervalMonths?: number;
    payVia: PayViaMethod;
    paymentRail?: PaymentRail;
    upiApp?: UPIAppTag;
    mandateRef?: string;
    upiCapType?: UPICapType;
    mandateValidUntil?: string;
    payViaChanged: boolean;
    trial: boolean;
    amount: number;
    details: string;
  }
): Promise<void> {
  const path = `users/${uid}/subscriptions/${subId}`;
  const cleanName = sanitizeText(input.name, 80);
  if (!cleanName) {
    throw new Error('Please enter a valid subscription name.');
  }
  if (!isValidIsoDate(input.nextRenewalDate)) {
    throw new Error('Date must use YYYY-MM-DD format.');
  }
  const rail: PaymentRail = input.paymentRail ?? payViaToPaymentRail(input.payVia);

  try {
    const { db, fs } = await loadFirestore();
    const updates: Record<string, unknown> = {
      name: cleanName,
      category: input.category,
      nextRenewalDate: input.nextRenewalDate,
      billingCycle: input.billingCycle,
      payVia: paymentRailToPayVia(rail),
      paymentRail: rail,
      trial: Boolean(input.trial),
      updatedAt: fs.serverTimestamp(),
    };

    const clamped =
      input.billingCycle === 'weekly' ? undefined : clampIntervalMonths(input.billingIntervalMonths);
    updates.billingIntervalMonths = clamped ?? fs.deleteField();

    if (rail === 'UPI AutoPay') {
      updates.upiApp = input.upiApp && isUpiAppTag(input.upiApp) ? input.upiApp : fs.deleteField();
      const cleanRef = sanitizeText(input.mandateRef ?? '', 80);
      updates.mandateRef = cleanRef || fs.deleteField();
      updates.upiCapType =
        input.upiCapType && isUpiCapType(input.upiCapType) ? input.upiCapType : fs.deleteField();
      updates.mandateValidUntil =
        input.mandateValidUntil && isValidIsoDate(input.mandateValidUntil)
          ? input.mandateValidUntil
          : fs.deleteField();
    } else {
      updates.upiApp = fs.deleteField();
      updates.mandateRef = fs.deleteField();
      updates.upiCapType = fs.deleteField();
      updates.mandateValidUntil = fs.deleteField();
    }

    if (input.payViaChanged) {
      const defaultSteps = PAYMENT_RAIL_META[rail].steps
        .map((step, i) => `${i + 1}. ${step}`)
        .join('\n');
      updates.paymentMethod = sanitizeText(rail, 60);
      updates.cancelSteps = sanitizeText(defaultSteps, 1200);
    }

    await fs.updateDoc(fs.doc(db, 'users', uid, 'subscriptions', subId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await addSubscriptionEvent(uid, subId, {
    type: 'updated',
    title: 'Details updated',
    amount: input.amount,
    eventDate: getTodayIso(),
    details: sanitizeText(input.details || 'Updated subscription details.', 400),
  });
}

export async function updateSubscriptionPrice(
  uid: string,
  subId: string,
  newPrice: number,
  previousPrice: number
): Promise<void> {
  const path = `users/${uid}/subscriptions/${subId}`;
  const cleanAmount = Number(
    Math.max(0.01, Math.min(100000, Number(newPrice) || 0.01)).toFixed(2)
  );
  const cleanPrevious = Number(
    Math.max(0, Math.min(100000, Number(previousPrice) || 0)).toFixed(2)
  );
  const rose = cleanPrevious > 0 && cleanAmount > cleanPrevious;
  try {
    const { db, fs } = await loadFirestore();
    await fs.updateDoc(fs.doc(db, 'users', uid, 'subscriptions', subId), {
      amount: cleanAmount,
      previousAmount: rose ? cleanPrevious : 0,
      priceChangedOn: rose ? getTodayIso() : '',
      updatedAt: fs.serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await addSubscriptionEvent(uid, subId, {
    type: 'price_change',
    title: `Price updated (${Math.round(previousPrice)} → ${Math.round(cleanAmount)})`,
    amount: cleanAmount,
    eventDate: getTodayIso(),
    details: rose ? 'Price increase recorded.' : 'Recorded in price memory.',
  });
}

export async function dismissPriceRiseAlert(uid: string, subId: string): Promise<void> {
  const path = `users/${uid}/subscriptions/${subId}`;
  try {
    const { db, fs } = await loadFirestore();
    await fs.updateDoc(fs.doc(db, 'users', uid, 'subscriptions', subId), {
      previousAmount: 0,
      priceChangedOn: '',
      updatedAt: fs.serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveUsageCheckIn(
  uid: string,
  subId: string,
  monthKey: string,
  answer: 'yes' | 'no'
): Promise<void> {
  const path = `users/${uid}/subscriptions/${subId}`;
  try {
    const { db, fs } = await loadFirestore();
    await fs.updateDoc(fs.doc(db, 'users', uid, 'subscriptions', subId), {
      lastUsedCheckMonth: monthKey,
      lastUsedAnswer: answer,
      updatedAt: fs.serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveSubscriptionProof(
  uid: string,
  subId: string,
  input: {
    proofRef: string;
    proofDate: string;
    proofNote: string;
    markCancelled?: boolean;
    amount: number;
  }
): Promise<void> {
  const path = `users/${uid}/subscriptions/${subId}`;

  try {
    const { db, fs } = await loadFirestore();
    const updates: Record<string, unknown> = {
      proofRef: sanitizeText(input.proofRef, 240),
      proofDate: /^\d{4}-\d{2}-\d{2}$/.test(input.proofDate) ? input.proofDate : '',
      proofNote: sanitizeText(input.proofNote, 600),
      updatedAt: fs.serverTimestamp(),
    };
    if (input.markCancelled) {
      updates.status = 'cancelled';
      updates.cancelledOn = new Date().toISOString();
    }
    await fs.updateDoc(fs.doc(db, 'users', uid, 'subscriptions', subId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await addSubscriptionEvent(uid, subId, {
    type: 'proof_added',
    title: input.markCancelled ? 'Cancelled with proof saved' : 'Proof record saved',
    amount: input.amount,
    eventDate: input.proofDate || getTodayIso(),
    details: sanitizeText(input.proofRef || input.proofNote || 'Proof metadata saved.', 400),
  });
}

export function getLocalProofKey(uid: string, subId: string): string {
  return `byefee-proof-${uid}-${subId}`;
}

export function saveLocalProofFile(
  uid: string,
  subId: string,
  name: string,
  dataUrl: string
): boolean {
  if (!isSafeProofDataUrl(dataUrl)) return false;
  try {
    localStorage.setItem(getLocalProofKey(uid, subId), JSON.stringify({ name, data: dataUrl }));
    return true;
  } catch {
    return false;
  }
}

export function getLocalProofFile(
  uid: string,
  subId: string
): { name: string; data: string } | null {
  try {
    const raw = localStorage.getItem(getLocalProofKey(uid, subId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { name?: string; data?: string };
    if (typeof parsed.name === 'string' && typeof parsed.data === 'string' && isSafeProofDataUrl(parsed.data)) {
      return { name: parsed.name, data: parsed.data };
    }
    return null;
  } catch {
    return null;
  }
}

export async function deleteSubscription(uid: string, subId: string): Promise<void> {
  const eventsPath = `users/${uid}/subscriptions/${subId}/events`;
  try {
    const { db, fs } = await loadFirestore();
    const eventsSnap = await fs.getDocs(
      fs.query(
        fs.collection(db, 'users', uid, 'subscriptions', subId, 'events'),
        fs.where('ownerId', '==', uid),
        fs.limit(100)
      )
    );
    const batch = fs.writeBatch(db);
    eventsSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(fs.doc(db, 'users', uid, 'subscriptions', subId));
    await batch.commit();
    try {
      localStorage.removeItem(getLocalProofKey(uid, subId));
    } catch {
      // Ignore storage removal errors
    }
    try {
      const { deleteDeviceProof } = await import('./localProofStore');
      await deleteDeviceProof(uid, subId);
    } catch {
      // Ignore IndexedDB cleanup errors
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, eventsPath);
  }
}

export async function listSubscriptionEvents(
  uid: string,
  subId: string
): Promise<SubscriptionEvent[]> {
  const path = `users/${uid}/subscriptions/${subId}/events`;
  try {
    const { db, fs } = await loadFirestore();
    const q = fs.query(
      fs.collection(db, 'users', uid, 'subscriptions', subId, 'events'),
      fs.where('ownerId', '==', uid),
      fs.limit(50)
    );
    const snap = await fs.getDocs(q);
    return snap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<SubscriptionEvent, 'id'>),
      }))
      .sort((a, b) => b.eventDate.localeCompare(a.eventDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addSubscriptionEvent(
  uid: string,
  subId: string,
  input: {
    type: EventType;
    title: string;
    amount: number;
    eventDate: string;
    details: string;
  }
): Promise<void> {
  const eventId = makeId('evt');
  const path = `users/${uid}/subscriptions/${subId}/events/${eventId}`;
  try {
    const { db, fs } = await loadFirestore();
    await fs.setDoc(fs.doc(db, 'users', uid, 'subscriptions', subId, 'events', eventId), {
      ownerId: uid,
      subId,
      type: input.type,
      title: sanitizeText(input.title, 120),
      amount: Math.max(0, Math.min(100000, Number(input.amount) || 0)),
      eventDate: input.eventDate,
      details: sanitizeText(input.details, 400),
      createdAt: fs.serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listSupportTickets(uid: string): Promise<SupportTicket[]> {
  const path = 'supportTickets';
  try {
    const { db, fs } = await loadFirestore();
    const q = fs.query(
      fs.collection(db, 'supportTickets'),
      fs.where('ownerId', '==', uid),
      fs.limit(50)
    );
    const snap = await fs.getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SupportTicket, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSupportTicket(
  uid: string,
  input: {
    type: TicketType;
    subject: string;
    message: string;
    contactEmail: string;
  }
): Promise<string> {
  const cleanSubject = sanitizeText(input.subject, 120);
  const cleanMessage = sanitizeText(input.message, 2000);
  const cleanEmail = sanitizeText(input.contactEmail, 160);
  if (cleanSubject.length < 3) {
    throw new Error('Subject must be at least 3 characters.');
  }
  if (cleanMessage.length < 10) {
    throw new Error('Message must be at least 10 characters.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid contact email address.');
  }

  const ticketId = makeId('tkt');
  const path = `supportTickets/${ticketId}`;
  try {
    const { db, fs } = await loadFirestore();
    await fs.setDoc(fs.doc(db, 'supportTickets', ticketId), {
      ownerId: uid,
      type: input.type,
      subject: cleanSubject,
      message: cleanMessage,
      contactEmail: cleanEmail,
      status: 'open',
      createdAt: fs.serverTimestamp(),
    });
    return ticketId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAllUserData(uid: string): Promise<void> {
  const { db, fs } = await loadFirestore();
  for (let pass = 0; pass < 20; pass++) {
    const subs = await listSubscriptions(uid);
    if (subs.length === 0) break;
    for (const sub of subs) {
      await deleteSubscription(uid, sub.id);
    }
  }
  for (let pass = 0; pass < 20; pass++) {
    const tickets = await listSupportTickets(uid);
    if (tickets.length === 0) break;
    for (const t of tickets) {
      try {
        await fs.deleteDoc(fs.doc(db, 'supportTickets', t.id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `supportTickets/${t.id}`);
      }
    }
  }
  try {
    await fs.deleteDoc(fs.doc(db, 'users', uid, 'preferences', 'reminders'));
  } catch {
    // Ignore if reminders doc was never created
  }
  try {
    await fs.deleteDoc(fs.doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

export async function buildExportPayload(uid: string) {
  const [profile, reminders, subscriptions, tickets] = await Promise.all([
    getUserProfile(uid),
    getReminderSettings(uid),
    listSubscriptions(uid),
    listSupportTickets(uid),
  ]);

  const historyBySub: Record<string, SubscriptionEvent[]> = {};
  for (const sub of subscriptions) {
    historyBySub[sub.id] = await listSubscriptionEvents(uid, sub.id);
  }

  return {
    exportedAt: new Date().toISOString(),
    app: 'ByeFee',
    profile,
    reminders,
    subscriptions: subscriptions.map((s) => ({
      ...s,
      events: historyBySub[s.id] ?? [],
    })),
    supportTickets: tickets,
  };
}

interface LegacySub {
  name?: string;
  price?: number;
  date?: string;
  cycle?: string;
  trial?: boolean;
  payVia?: string;
  plan?: string;
  cancelledOn?: string;
  proof?: { name?: string; data?: string };
  history?: { price?: number; on?: string }[];
}

interface LegacyState {
  subs?: LegacySub[];
  leadDays?: number[];
  hinglish?: boolean;
  lastCheckup?: string;
}

export function getLegacyLocalData(): LegacyState | null {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LegacyState;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function importLegacyLocalData(uid: string): Promise<number> {
  const legacy = getLegacyLocalData();
  if (!legacy || !Array.isArray(legacy.subs) || legacy.subs.length === 0) return 0;

  const existing = await listSubscriptions(uid);
  let remaining = Math.max(0, MAX_SUBSCRIPTIONS - existing.length);
  let imported = 0;
  for (const item of legacy.subs.slice(0, 50)) {
    if (remaining <= 0) break;
    if (!item.name || !item.price || !item.date) continue;
    const billingCycle: BillingCycle = ['weekly', 'monthly', 'quarterly', 'yearly'].includes(
      String(item.cycle)
    )
      ? (item.cycle as BillingCycle)
      : 'monthly';
    const payVia: PayViaMethod = [
      'UPI AutoPay',
      'Card',
      'Google Play',
      'Apple App Store',
      'Other',
    ].includes(String(item.payVia))
      ? (item.payVia as PayViaMethod)
      : 'UPI AutoPay';

    const subId = await createSubscription(uid, {
      name: item.name,
      amount: Number(item.price),
      billingCycle,
      nextRenewalDate: /^\d{4}-\d{2}-\d{2}$/.test(item.date) ? item.date : getTodayIso(),
      trial: Boolean(item.trial),
      payVia,
      plan: item.plan === 'cancel' ? 'cancel' : 'keep',
      cancelledOn: typeof item.cancelledOn === 'string' ? item.cancelledOn : '',
      status: item.cancelledOn ? 'cancelled' : 'active',
      proofRef: item.proof?.name || '',
      proofDate: item.proof?.name ? getTodayIso() : '',
    });

    if (item.proof?.name && item.proof?.data) {
      saveLocalProofFile(uid, subId, item.proof.name, item.proof.data);
    }

    if (Array.isArray(item.history) && item.history.length > 1) {
      for (const h of item.history.slice(1, 10)) {
        if (typeof h.price === 'number' && typeof h.on === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(h.on)) {
          await addSubscriptionEvent(uid, subId, {
            type: 'price_change',
            title: `Imported price (${Math.round(h.price)})`,
            amount: h.price,
            eventDate: h.on,
            details: 'Migrated from browser history.',
          });
        }
      }
    }

    imported += 1;
    remaining -= 1;
  }

  if (Array.isArray(legacy.leadDays) || typeof legacy.hinglish === 'boolean' || legacy.lastCheckup) {
    const base = await getReminderSettings(uid);
    await saveReminderSettings({
      ...base,
      leadDays: Array.isArray(legacy.leadDays) ? legacy.leadDays : base.leadDays,
      hinglish: typeof legacy.hinglish === 'boolean' ? legacy.hinglish : base.hinglish,
      lastCheckup:
        typeof legacy.lastCheckup === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(legacy.lastCheckup)
          ? legacy.lastCheckup
          : base.lastCheckup,
    });
  }

  return imported;
}
