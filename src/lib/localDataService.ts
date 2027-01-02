import {
  BillingCycle,
  CATEGORIES,
  clampIntervalMonths,
  CURRENCIES,
  CurrencyCode,
  EventType,
  getPaymentRail,
  getTodayIso,
  inferCategory,
  isPaymentRail,
  isUpiAppTag,
  isUpiCapType,
  isValidIsoDate,
  PAY_VIA_OPTIONS,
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
  UPIAppTag,
  UPICapType,
  UserProfile,
} from '../types';

export const LOCAL_UID = 'local';
export const LOCAL_STORE_KEY = 'byefee-local-v2';
const LEGACY_KEY = 'byefee-v1';
export const LOCAL_MAX_SUBSCRIPTIONS = 100;
const LOCAL_MAX_SUBSCRIPTIONS_MSG =
  'You have reached the limit of 100 subscriptions. Remove one before adding another.';

interface LocalStoreData {
  version: 2;
  syncOwnerUid?: string;
  profile: UserProfile;
  reminders: ReminderSettings;
  subscriptions: Subscription[];
  events: Record<string, SubscriptionEvent[]>;
}

export function computeSubscriptionSyncKey(
  sub: Pick<Subscription, 'name' | 'amount' | 'billingCycle' | 'nextRenewalDate'>
): string {
  const cleanName = sub.name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const cleanAmt = Math.round(Number(sub.amount) * 100);
  return `${cleanName}|${cleanAmt}|${sub.billingCycle}|${sub.nextRenewalDate}`;
}

function makeLocalId(prefix: string): string {
  let random: string;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    random = crypto.randomUUID().replace(/-/g, '').slice(0, 14);
  } else if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(7);
    crypto.getRandomValues(bytes);
    random = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  } else {
    throw new Error('Secure random generator is unavailable in this browser.');
  }
  return `${prefix}_${Date.now()}_${random}`;
}

export function defaultLocalProfile(): UserProfile {
  return {
    uid: LOCAL_UID,
    displayName: '',
    email: '',
    currency: 'INR',
    monthlyBudget: 5000,
  };
}

export function defaultLocalReminders(): ReminderSettings {
  return {
    uid: LOCAL_UID,
    emailEnabled: false,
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

function emptyStore(): LocalStoreData {
  return {
    version: 2,
    profile: defaultLocalProfile(),
    reminders: defaultLocalReminders(),
    subscriptions: [],
    events: {},
  };
}

function isCurrencyCode(val: unknown): val is CurrencyCode {
  return CURRENCIES.some((c) => c.code === val);
}

function isCategory(val: unknown): val is SubscriptionCategory {
  return typeof val === 'string' && (CATEGORIES as readonly string[]).includes(val);
}

function isBillingCycle(val: unknown): val is BillingCycle {
  return (
    val === 'weekly' ||
    val === 'monthly' ||
    val === 'quarterly' ||
    val === 'half_yearly' ||
    val === 'yearly'
  );
}

function isPayVia(val: unknown): val is PayViaMethod {
  return typeof val === 'string' && (PAY_VIA_OPTIONS as readonly string[]).includes(val);
}

function normalizeLocalSub(id: string, raw: Record<string, unknown>): Subscription {
  const status: SubscriptionStatus =
    raw.status === 'cancelled' || raw.status === 'paused' ? raw.status : 'active';
  const cancelledOn =
    typeof raw.cancelledOn === 'string'
      ? raw.cancelledOn
      : status === 'cancelled'
        ? getTodayIso()
        : '';
  const name = sanitizeText(String(raw.name || 'Subscription'), 80) || 'Subscription';
  const paymentRail: PaymentRail = isPaymentRail(raw.paymentRail)
    ? raw.paymentRail
    : isPayVia(raw.payVia)
      ? payViaToPaymentRail(raw.payVia)
      : 'UPI AutoPay';
  const payVia: PayViaMethod = isPayVia(raw.payVia)
    ? raw.payVia
    : paymentRailToPayVia(paymentRail);
  const billingCycle: BillingCycle = isBillingCycle(raw.billingCycle) ? raw.billingCycle : 'monthly';
  const billingIntervalMonths =
    billingCycle === 'weekly' ? undefined : clampIntervalMonths(raw.billingIntervalMonths);
  const category: SubscriptionCategory = isCategory(raw.category)
    ? raw.category
    : inferCategory(name);
  const amount = Number(
    Math.max(0.01, Math.min(100000, Number(raw.amount) || 0.01)).toFixed(2)
  );
  const nextRenewalDate =
    typeof raw.nextRenewalDate === 'string' && isValidIsoDate(raw.nextRenewalDate)
      ? raw.nextRenewalDate
      : getTodayIso();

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
    ownerId: LOCAL_UID,
    name,
    category,
    amount,
    billingCycle,
    ...(billingIntervalMonths ? { billingIntervalMonths } : {}),
    nextRenewalDate,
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
    paymentMethod: sanitizeText(String(raw.paymentMethod || paymentRail), 60),
    vendorUrl: sanitizeText(String(raw.vendorUrl || ''), 240),
    cancelSteps: sanitizeText(
      String(
        raw.cancelSteps ||
          PAYMENT_RAIL_META[paymentRail].steps.map((step, i) => `${i + 1}. ${step}`).join('\n')
      ),
      1200
    ),
    notes: sanitizeText(String(raw.notes || ''), 800),
    proofRef: sanitizeText(String(raw.proofRef || ''), 240),
    proofDate:
      typeof raw.proofDate === 'string' && isValidIsoDate(raw.proofDate) ? raw.proofDate : '',
    proofNote: sanitizeText(String(raw.proofNote || ''), 600),
    reminderDaysBefore: ([0, 1, 3, 7, 14].includes(Number(raw.reminderDaysBefore))
      ? Number(raw.reminderDaysBefore)
      : 3) as 0 | 1 | 3 | 7 | 14,
    previousAmount:
      typeof raw.previousAmount === 'number' && raw.previousAmount > 0 ? raw.previousAmount : 0,
    priceChangedOn:
      typeof raw.priceChangedOn === 'string' && isValidIsoDate(raw.priceChangedOn)
        ? raw.priceChangedOn
        : '',
    lastUsedCheckMonth:
      typeof raw.lastUsedCheckMonth === 'string' &&
      /^\d{4}-(0[1-9]|1[0-2])$/.test(raw.lastUsedCheckMonth)
        ? raw.lastUsedCheckMonth
        : '',
    lastUsedAnswer:
      raw.lastUsedAnswer === 'yes' || raw.lastUsedAnswer === 'no' ? raw.lastUsedAnswer : '',
  };
}

function normalizeLocalReminders(raw: unknown): ReminderSettings {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const leadRaw = Array.isArray(obj.leadDays)
    ? Array.from(
        new Set(
          obj.leadDays.filter((n): n is number => typeof n === 'number' && [1, 3, 7, 14].includes(n))
        )
      )
        .sort((a, b) => b - a)
        .slice(0, 4)
    : [7, 3, 1];
  const lastCheckup =
    typeof obj.lastCheckup === 'string' && isValidIsoDate(obj.lastCheckup) ? obj.lastCheckup : '';
  return {
    ...defaultLocalReminders(),
    daysBefore: ([1, 3, 7, 14].includes(Number(obj.daysBefore))
      ? Number(obj.daysBefore)
      : 3) as 1 | 3 | 7 | 14,
    leadDays: leadRaw,
    hinglish: Boolean(obj.hinglish),
    lastCheckup,
    priceHikeAlerts: obj.priceHikeAlerts !== undefined ? Boolean(obj.priceHikeAlerts) : true,
    weeklyDigest: Boolean(obj.weeklyDigest),
    quietHoursEnabled: obj.quietHoursEnabled !== undefined ? Boolean(obj.quietHoursEnabled) : true,
    reminderTime:
      typeof obj.reminderTime === 'string' && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(obj.reminderTime)
        ? obj.reminderTime
        : '09:00',
  };
}

function migrateLegacyV1(): LocalStoreData | null {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      subs?: Array<{
        name?: string;
        price?: number;
        date?: string;
        cycle?: string;
        trial?: boolean;
        payVia?: string;
        plan?: string;
        cancelledOn?: string;
        proof?: { name?: string };
      }>;
      leadDays?: number[];
      hinglish?: boolean;
      lastCheckup?: string;
    };
    if (!parsed || typeof parsed !== 'object') return null;

    const store = emptyStore();
    if (Array.isArray(parsed.subs)) {
      for (const item of parsed.subs.slice(0, LOCAL_MAX_SUBSCRIPTIONS)) {
        if (!item?.name || !item.price) continue;
        const id = makeLocalId('sub');
        store.subscriptions.push(
          normalizeLocalSub(id, {
            name: item.name,
            amount: item.price,
            nextRenewalDate: item.date,
            billingCycle: item.cycle,
            trial: item.trial,
            payVia: item.payVia,
            plan: item.plan,
            status: item.cancelledOn ? 'cancelled' : 'active',
            cancelledOn: item.cancelledOn,
            proofRef: item.proof?.name || '',
            proofDate: item.proof?.name ? getTodayIso() : '',
          })
        );
      }
    }
    store.reminders = normalizeLocalReminders(parsed);
    return store;
  } catch {
    return null;
  }
}

function readStore(): LocalStoreData {
  try {
    const raw = localStorage.getItem(LOCAL_STORE_KEY);
    if (!raw) {
      const migrated = migrateLegacyV1();
      if (migrated) {
        writeStore(migrated);
        return migrated;
      }
      return emptyStore();
    }
    const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
    if (!parsed || typeof parsed !== 'object') return emptyStore();

    const profObj =
      parsed.profile && typeof parsed.profile === 'object'
        ? (parsed.profile as unknown as Record<string, unknown>)
        : {};
    const profile: UserProfile = {
      uid: LOCAL_UID,
      displayName: sanitizeText(String(profObj.displayName || ''), 80),
      email: '',
      currency: isCurrencyCode(profObj.currency) ? profObj.currency : 'INR',
      monthlyBudget:
        profObj.monthlyBudget !== undefined &&
        profObj.monthlyBudget !== null &&
        profObj.monthlyBudget !== '' &&
        Number.isFinite(Number(profObj.monthlyBudget))
          ? Math.max(0, Math.min(1000000, Number(profObj.monthlyBudget)))
          : 5000,
    };

    const subscriptions = Array.isArray(parsed.subscriptions)
      ? parsed.subscriptions
          .slice(0, LOCAL_MAX_SUBSCRIPTIONS)
          .filter((s): s is Subscription => Boolean(s && typeof s === 'object'))
          .map((s) =>
            normalizeLocalSub(
              typeof s.id === 'string' && s.id.trim() ? s.id : makeLocalId('sub'),
              s as unknown as Record<string, unknown>
            )
          )
      : [];

    const events: Record<string, SubscriptionEvent[]> = {};
    if (parsed.events && typeof parsed.events === 'object') {
      for (const [subId, list] of Object.entries(parsed.events)) {
        if (Array.isArray(list)) {
          events[subId] = list
            .filter((e): e is SubscriptionEvent => Boolean(e && typeof e === 'object'))
            .slice(0, 50);
        }
      }
    }

    return {
      version: 2,
      ...(typeof parsed.syncOwnerUid === 'string' ? { syncOwnerUid: parsed.syncOwnerUid } : {}),
      profile,
      reminders: normalizeLocalReminders(parsed.reminders),
      subscriptions: subscriptions.sort((a, b) => a.nextRenewalDate.localeCompare(b.nextRenewalDate)),
      events,
    };
  } catch {
    return emptyStore();
  }
}

function writeStore(store: LocalStoreData): void {
  try {
    localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(store));
  } catch {
    throw new Error('Browser storage is full or blocked. Please free up space or check browser settings.');
  }
}

function appendEvent(
  store: LocalStoreData,
  subId: string,
  input: {
    type: EventType;
    title: string;
    amount: number;
    eventDate: string;
    details: string;
  }
) {
  const existing = store.events[subId] ?? [];
  const next: SubscriptionEvent = {
    id: makeLocalId('evt'),
    ownerId: LOCAL_UID,
    subId,
    type: input.type,
    title: sanitizeText(input.title, 120),
    amount: Math.max(0, Math.min(100000, Number(input.amount) || 0)),
    eventDate: isValidIsoDate(input.eventDate) ? input.eventDate : getTodayIso(),
    details: sanitizeText(input.details, 400),
  };
  store.events[subId] = [next, ...existing].slice(0, 50);
}

export function loadLocalWorkspace(): {
  syncOwnerUid?: string;
  profile: UserProfile;
  reminders: ReminderSettings;
  subscriptions: Subscription[];
} {
  const store = readStore();
  return {
    syncOwnerUid: store.syncOwnerUid,
    profile: store.profile,
    reminders: store.reminders,
    subscriptions: store.subscriptions,
  };
}

export function mirrorSyncedWorkspaceToLocal(input: {
  ownerUid: string;
  profile: UserProfile;
  reminders: ReminderSettings;
  subscriptions: Subscription[];
}): void {
  try {
    const existing = readStore();
    const store: LocalStoreData = {
      version: 2,
      syncOwnerUid: input.ownerUid,
      profile: {
        uid: LOCAL_UID,
        displayName: sanitizeText(input.profile.displayName || '', 80),
        email: '',
        currency: isCurrencyCode(input.profile.currency) ? input.profile.currency : 'INR',
        monthlyBudget: Math.max(0, Math.min(1000000, Number(input.profile.monthlyBudget) || 0)),
      },
      reminders: normalizeLocalReminders(input.reminders),
      subscriptions: input.subscriptions
        .slice(0, LOCAL_MAX_SUBSCRIPTIONS)
        .map((s) => normalizeLocalSub(s.id, s as unknown as Record<string, unknown>))
        .sort((a, b) => a.nextRenewalDate.localeCompare(b.nextRenewalDate)),
      events: existing.syncOwnerUid === input.ownerUid ? existing.events : {},
    };
    writeStore(store);
  } catch {
    // Non-fatal: keep app running even if browser storage is blocked or full.
  }
}

export function updateLocalProfile(updates: {
  displayName: string;
  currency: CurrencyCode;
  monthlyBudget: number;
}): UserProfile {
  const store = readStore();
  store.profile = {
    uid: LOCAL_UID,
    displayName: sanitizeText(updates.displayName, 80),
    email: '',
    currency: isCurrencyCode(updates.currency) ? updates.currency : 'INR',
    monthlyBudget: Math.max(0, Math.min(1000000, Number(updates.monthlyBudget) || 0)),
  };
  writeStore(store);
  return store.profile;
}

export function saveLocalReminderSettings(settings: Partial<ReminderSettings>): ReminderSettings {
  const store = readStore();
  store.reminders = normalizeLocalReminders({ ...store.reminders, ...settings });
  writeStore(store);
  return store.reminders;
}

export function createLocalSubscription(input: {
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
}): string {
  const store = readStore();
  if (store.subscriptions.length >= LOCAL_MAX_SUBSCRIPTIONS) {
    throw new Error(LOCAL_MAX_SUBSCRIPTIONS_MSG);
  }
  const id = makeLocalId('sub');
  const rail: PaymentRail = input.paymentRail ?? (input.payVia ? payViaToPaymentRail(input.payVia) : 'UPI AutoPay');
  const sub = normalizeLocalSub(id, {
    ...input,
    paymentRail: rail,
    payVia: input.payVia ?? paymentRailToPayVia(rail),
    category: input.category ?? inferCategory(input.name),
    status: input.status ?? (input.cancelledOn ? 'cancelled' : 'active'),
  });
  store.subscriptions.push(sub);
  appendEvent(store, id, {
    type: 'created',
    title: sub.trial ? 'Free trial added' : 'Subscription added',
    amount: sub.amount,
    eventDate: getTodayIso(),
    details: `${sub.billingCycle} plan via ${getPaymentRail(sub)} · next date ${sub.nextRenewalDate}.`,
  });
  writeStore(store);
  return id;
}

export function toggleLocalSubscriptionCancelled(
  subId: string,
  markCancelled: boolean,
  amount: number
): void {
  const store = readStore();
  const target = store.subscriptions.find((s) => s.id === subId);
  if (!target) return;
  target.status = markCancelled ? 'cancelled' : 'active';
  target.cancelledOn = markCancelled ? new Date().toISOString() : '';
  appendEvent(store, subId, {
    type: markCancelled ? 'cancelled' : 'reactivated',
    title: markCancelled ? 'Marked as cancelled' : 'Restored to active',
    amount,
    eventDate: getTodayIso(),
    details: markCancelled
      ? 'Added to your annual savings jar.'
      : 'Moved back to upcoming payments.',
  });
  writeStore(store);
}

export function markLocalTrialKept(subId: string, amount: number): void {
  const store = readStore();
  const target = store.subscriptions.find((s) => s.id === subId);
  if (!target) return;
  target.trial = false;
  appendEvent(store, subId, {
    type: 'updated',
    title: 'Trial kept as paid plan',
    amount,
    eventDate: getTodayIso(),
    details: 'Converted from free trial to active paid subscription.',
  });
  writeStore(store);
}

export function toggleLocalSubscriptionPlan(subId: string, nextPlan: SubscriptionPlan): void {
  const store = readStore();
  const target = store.subscriptions.find((s) => s.id === subId);
  if (!target) return;
  target.plan = nextPlan;
  writeStore(store);
}

export function updateLocalSubscriptionDetails(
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
): void {
  const store = readStore();
  const target = store.subscriptions.find((s) => s.id === subId);
  if (!target) return;
  const rail: PaymentRail = input.paymentRail ?? payViaToPaymentRail(input.payVia);
  target.name = sanitizeText(input.name, 80) || target.name;
  target.category = input.category;
  target.nextRenewalDate = input.nextRenewalDate;
  target.billingCycle = input.billingCycle;
  if (input.billingCycle === 'weekly') {
    delete target.billingIntervalMonths;
  } else {
    const clamped = clampIntervalMonths(input.billingIntervalMonths);
    if (clamped) target.billingIntervalMonths = clamped;
    else delete target.billingIntervalMonths;
  }
  target.paymentRail = rail;
  target.payVia = paymentRailToPayVia(rail);
  if (rail === 'UPI AutoPay') {
    if (input.upiApp && isUpiAppTag(input.upiApp)) target.upiApp = input.upiApp;
    else delete target.upiApp;
    const cleanRef = sanitizeText(input.mandateRef ?? '', 80);
    if (cleanRef) target.mandateRef = cleanRef;
    else delete target.mandateRef;
    if (input.upiCapType && isUpiCapType(input.upiCapType)) target.upiCapType = input.upiCapType;
    else delete target.upiCapType;
    if (input.mandateValidUntil && isValidIsoDate(input.mandateValidUntil)) {
      target.mandateValidUntil = input.mandateValidUntil;
    } else {
      delete target.mandateValidUntil;
    }
  } else {
    delete target.upiApp;
    delete target.mandateRef;
    delete target.upiCapType;
    delete target.mandateValidUntil;
  }
  target.trial = Boolean(input.trial);
  if (input.payViaChanged) {
    target.paymentMethod = sanitizeText(rail, 60);
    target.cancelSteps = sanitizeText(
      PAYMENT_RAIL_META[rail].steps.map((step, i) => `${i + 1}. ${step}`).join('\n'),
      1200
    );
  }
  appendEvent(store, subId, {
    type: 'updated',
    title: 'Details updated',
    amount: input.amount,
    eventDate: getTodayIso(),
    details: sanitizeText(input.details || 'Updated subscription details.', 400),
  });
  writeStore(store);
}

export function updateLocalSubscriptionPrice(
  subId: string,
  newPrice: number,
  previousPrice: number
): void {
  const store = readStore();
  const target = store.subscriptions.find((s) => s.id === subId);
  if (!target) return;
  const cleanAmount = Number(
    Math.max(0.01, Math.min(100000, Number(newPrice) || 0.01)).toFixed(2)
  );
  const cleanPrevious = Number(
    Math.max(0, Math.min(100000, Number(previousPrice) || 0)).toFixed(2)
  );
  const rose = cleanPrevious > 0 && cleanAmount > cleanPrevious;
  target.amount = cleanAmount;
  target.previousAmount = rose ? cleanPrevious : 0;
  target.priceChangedOn = rose ? getTodayIso() : '';
  appendEvent(store, subId, {
    type: 'price_change',
    title: `Price updated (${Math.round(previousPrice)} → ${Math.round(cleanAmount)})`,
    amount: cleanAmount,
    eventDate: getTodayIso(),
    details: rose ? 'Price increase recorded.' : 'Recorded in price memory.',
  });
  writeStore(store);
}

export function dismissLocalPriceRiseAlert(subId: string): void {
  const store = readStore();
  const target = store.subscriptions.find((s) => s.id === subId);
  if (!target) return;
  target.previousAmount = 0;
  target.priceChangedOn = '';
  writeStore(store);
}

export function saveLocalUsageCheckIn(
  subId: string,
  monthKey: string,
  answer: 'yes' | 'no'
): void {
  const store = readStore();
  const target = store.subscriptions.find((s) => s.id === subId);
  if (!target) return;
  target.lastUsedCheckMonth = monthKey;
  target.lastUsedAnswer = answer;
  writeStore(store);
}

export async function deleteLocalSubscription(subId: string): Promise<void> {
  const store = readStore();
  store.subscriptions = store.subscriptions.filter((s) => s.id !== subId);
  delete store.events[subId];
  writeStore(store);
  try {
    const { deleteDeviceProof } = await import('./localProofStore');
    await deleteDeviceProof(LOCAL_UID, subId);
  } catch {
    // Ignore IndexedDB cleanup errors
  }
}

export function listLocalSubscriptionEvents(subId: string): SubscriptionEvent[] {
  const store = readStore();
  const list = store.events[subId] ?? [];
  return [...list].sort((a, b) => b.eventDate.localeCompare(a.eventDate));
}

export function buildLocalExportPayload() {
  const store = readStore();
  return {
    exportedAt: new Date().toISOString(),
    app: 'ByeFee',
    storageMode: 'local',
    profile: store.profile,
    reminders: store.reminders,
    subscriptions: store.subscriptions.map((s) => ({
      ...s,
      events: store.events[s.id] ?? [],
    })),
  };
}

export async function deleteAllLocalData(): Promise<void> {
  const store = readStore();
  try {
    const { deleteDeviceProof } = await import('./localProofStore');
    for (const sub of store.subscriptions) {
      await deleteDeviceProof(LOCAL_UID, sub.id);
    }
  } catch {
    // Ignore IndexedDB cleanup errors
  }
  try {
    localStorage.removeItem(LOCAL_STORE_KEY);
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export interface ValidatedBackupPayload {
  profile: UserProfile | null;
  reminders: ReminderSettings | null;
  subscriptions: Array<
    Subscription & {
      events: SubscriptionEvent[];
    }
  >;
}

const VALID_EVENT_TYPES = new Set<EventType>([
  'created',
  'updated',
  'cancelled',
  'reactivated',
  'price_change',
  'proof_added',
]);

export function validateAndParseBackupJson(rawText: string): ValidatedBackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('This file could not be read. Please choose a ByeFee backup file.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('This file is not a valid ByeFee backup.');
  }

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.subscriptions)) {
    throw new Error('No saved subscriptions were found in this file.');
  }
  if (obj.subscriptions.length > LOCAL_MAX_SUBSCRIPTIONS) {
    throw new Error(`This backup has more than ${LOCAL_MAX_SUBSCRIPTIONS} subscriptions.`);
  }

  const subscriptions: ValidatedBackupPayload['subscriptions'] = [];
  for (let i = 0; i < obj.subscriptions.length; i++) {
    const rawItem = obj.subscriptions[i];
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) {
      throw new Error(`Entry #${i + 1} in this file could not be read.`);
    }
    const item = rawItem as Record<string, unknown>;
    const rawName = typeof item.name === 'string' ? item.name.trim() : '';
    if (!rawName) {
      throw new Error(`Entry #${i + 1} is missing an app name.`);
    }
    const rawAmount = Number(item.amount);
    if (!Number.isFinite(rawAmount) || rawAmount <= 0 || rawAmount > 100000) {
      throw new Error(`"${rawName}" has an invalid price.`);
    }
    const rawDate = typeof item.nextRenewalDate === 'string' ? item.nextRenewalDate : '';
    if (!isValidIsoDate(rawDate)) {
      throw new Error(`"${rawName}" has an invalid payment date.`);
    }

    const id =
      typeof item.id === 'string' && item.id.trim()
        ? sanitizeText(item.id, 80)
        : makeLocalId('sub');
    const normalized = normalizeLocalSub(id, item);

    const events: SubscriptionEvent[] = [];
    if (Array.isArray(item.events)) {
      for (const rawEv of item.events.slice(0, 50)) {
        if (!rawEv || typeof rawEv !== 'object' || Array.isArray(rawEv)) continue;
        const ev = rawEv as Record<string, unknown>;
        const evType = VALID_EVENT_TYPES.has(ev.type as EventType)
          ? (ev.type as EventType)
          : 'updated';
        events.push({
          id:
            typeof ev.id === 'string' && ev.id.trim()
              ? sanitizeText(ev.id, 80)
              : makeLocalId('evt'),
          ownerId: LOCAL_UID,
          subId: id,
          type: evType,
          title: sanitizeText(String(ev.title || 'Imported event'), 120),
          amount: Math.max(0, Math.min(100000, Number(ev.amount) || 0)),
          eventDate:
            typeof ev.eventDate === 'string' && isValidIsoDate(ev.eventDate)
              ? ev.eventDate
              : getTodayIso(),
          details: sanitizeText(String(ev.details || ''), 400),
        });
      }
    }

    subscriptions.push({ ...normalized, events });
  }

  let profile: UserProfile | null = null;
  if (obj.profile && typeof obj.profile === 'object' && !Array.isArray(obj.profile)) {
    const p = obj.profile as Record<string, unknown>;
    profile = {
      uid: LOCAL_UID,
      displayName: sanitizeText(String(p.displayName || ''), 80),
      email: '',
      currency: isCurrencyCode(p.currency) ? p.currency : 'INR',
      monthlyBudget: Math.max(0, Math.min(1000000, Number(p.monthlyBudget) || 0)),
    };
  }

  const reminders =
    obj.reminders && typeof obj.reminders === 'object' && !Array.isArray(obj.reminders)
      ? normalizeLocalReminders(obj.reminders)
      : null;

  return { profile, reminders, subscriptions };
}

export function importValidatedBackupToLocal(payload: ValidatedBackupPayload): number {
  const store = emptyStore();
  if (payload.profile) {
    store.profile = payload.profile;
  }
  if (payload.reminders) {
    store.reminders = payload.reminders;
  }
  const seenIds = new Set<string>();
  for (const entry of payload.subscriptions.slice(0, LOCAL_MAX_SUBSCRIPTIONS)) {
    let subId = entry.id;
    if (seenIds.has(subId)) {
      subId = makeLocalId('sub');
    }
    seenIds.add(subId);
    const { events, ...sub } = entry;
    store.subscriptions.push({ ...sub, id: subId, ownerId: LOCAL_UID });
    if (events.length > 0) {
      store.events[subId] = events.map((ev) => ({ ...ev, subId, ownerId: LOCAL_UID }));
    }
  }
  store.subscriptions.sort((a, b) => a.nextRenewalDate.localeCompare(b.nextRenewalDate));
  writeStore(store);
  return store.subscriptions.length;
}

export function mergeValidatedBackupToLocal(payload: ValidatedBackupPayload): {
  added: number;
  skipped: number;
} {
  const store = readStore();
  if (payload.profile && !store.profile.displayName && payload.profile.displayName) {
    store.profile.displayName = payload.profile.displayName;
  }
  const existingIds = new Set(store.subscriptions.map((s) => s.id));
  const existingKeys = new Set(
    store.subscriptions.map((s) =>
      [s.name.trim().toLowerCase(), Math.round(Number(s.amount) * 100), s.billingCycle, s.nextRenewalDate].join('|')
    )
  );

  let added = 0;
  let skipped = 0;
  for (const entry of payload.subscriptions) {
    if (store.subscriptions.length >= LOCAL_MAX_SUBSCRIPTIONS) {
      skipped += 1;
      continue;
    }
    const key = [
      entry.name.trim().toLowerCase(),
      Math.round(Number(entry.amount) * 100),
      entry.billingCycle,
      entry.nextRenewalDate,
    ].join('|');
    if (existingIds.has(entry.id) || existingKeys.has(key)) {
      skipped += 1;
      continue;
    }
    const subId = existingIds.has(entry.id) ? makeLocalId('sub') : entry.id;
    const { events, ...sub } = entry;
    store.subscriptions.push({ ...sub, id: subId, ownerId: LOCAL_UID });
    if (events.length > 0) {
      store.events[subId] = events.map((ev) => ({ ...ev, subId, ownerId: LOCAL_UID }));
    }
    existingIds.add(subId);
    existingKeys.add(key);
    added += 1;
  }
  store.subscriptions.sort((a, b) => a.nextRenewalDate.localeCompare(b.nextRenewalDate));
  writeStore(store);
  return { added, skipped };
}

