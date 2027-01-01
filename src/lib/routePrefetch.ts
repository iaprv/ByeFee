import type { ComponentType } from 'react';

export type LazyPageKey =
  | 'dashboard'
  | 'calendar'
  | 'reminders'
  | 'profile'
  | 'guides'
  | 'guideDetail'
  | 'privacy'
  | 'terms'
  | 'help'
  | 'contact'
  | 'reportBug'
  | 'about'
  | 'howItWorks'
  | 'pricing'
  | 'auth'
  | 'sub'
  | 'notfound';

// Typed loaders keep each page in its own lazy Vite chunk while allowing
// App.tsx to preload a page's module BEFORE swapping the view.
const ROUTE_LOADERS: Record<LazyPageKey, () => Promise<{ default: ComponentType<any> }>> = {
  dashboard: () => import('../pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
  calendar: () => import('../pages/CalendarPage').then((m) => ({ default: m.CalendarPage })),
  reminders: () => import('../pages/RemindersPage').then((m) => ({ default: m.RemindersPage })),
  profile: () => import('../pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
  guides: () => import('../pages/GuidesPage').then((m) => ({ default: m.GuidesPage })),
  guideDetail: () =>
    import('../pages/GuideDetailPage').then((m) => ({ default: m.GuideDetailPage })),
  privacy: () => import('../pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage })),
  terms: () => import('../pages/TermsPage').then((m) => ({ default: m.TermsPage })),
  help: () => import('../pages/HelpPage').then((m) => ({ default: m.HelpPage })),
  contact: () => import('../pages/ContactPage').then((m) => ({ default: m.ContactPage })),
  reportBug: () => import('../pages/ReportBugPage').then((m) => ({ default: m.ReportBugPage })),
  about: () => import('../pages/AboutPage').then((m) => ({ default: m.AboutPage })),
  howItWorks: () =>
    import('../pages/HowItWorksPage').then((m) => ({ default: m.HowItWorksPage })),
  pricing: () => import('../pages/PricingPage').then((m) => ({ default: m.PricingPage })),
  auth: () => import('../pages/AuthPage').then((m) => ({ default: m.AuthPage })),
  sub: () =>
    import('../pages/SubscriptionDetailPage').then((m) => ({ default: m.SubscriptionDetailPage })),
  notfound: () => import('../pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
};

const IDLE_PREFETCH_ORDER: LazyPageKey[] = [];

interface NetworkInfo {
  saveData?: boolean;
  effectiveType?: string;
  downlink?: number;
}

function getConnection(): NetworkInfo | undefined {
  if (typeof navigator === 'undefined') return undefined;
  return (navigator as Navigator & { connection?: NetworkInfo }).connection;
}

function isVerySlowConnection(): boolean {
  const conn = getConnection();
  if (!conn) return false;
  if (conn.saveData) return true;
  return conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g';
}

function shouldSkipIdlePrefetch(): boolean {
  const conn = getConnection();
  if (!conn) return false;
  if (conn.saveData) return true;
  if (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g' || conn.effectiveType === '3g') {
    return true;
  }
  return typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 1.5;
}

const loadedComponents = new Map<LazyPageKey, ComponentType<any>>();
const inflightLoads = new Map<LazyPageKey, Promise<ComponentType<any>>>();

function isLazyPageKey(key: string): key is LazyPageKey {
  return key in ROUTE_LOADERS;
}

function resolveKey(hrefOrKey: string): LazyPageKey | null {
  if (isLazyPageKey(hrefOrKey)) return hrefOrKey;
  const normalized = hrefOrKey.startsWith('#/')
    ? hrefOrKey.slice(1)
    : hrefOrKey.startsWith('/')
      ? hrefOrKey
      : '';
  if (!normalized) return null;
  if (normalized.startsWith('/guides/')) return 'guideDetail';
  if (normalized.startsWith('/sub/') || normalized.startsWith('/subscription/')) return 'sub';
  if (normalized.startsWith('/report-bug') || normalized.startsWith('/bug')) return 'reportBug';
  if (normalized.startsWith('/how-it-works')) return 'howItWorks';
  const key = normalized.slice(1).split(/[/?#]/)[0];
  return isLazyPageKey(key) ? key : null;
}

export function getLoadedRouteComponent(key: LazyPageKey): ComponentType<any> | null {
  return loadedComponents.get(key) ?? null;
}

export function loadRouteComponent(key: LazyPageKey): Promise<ComponentType<any>> {
  const cached = loadedComponents.get(key);
  if (cached) return Promise.resolve(cached);

  const pending = inflightLoads.get(key);
  if (pending) return pending;

  const promise = ROUTE_LOADERS[key]()
    .then((mod) => {
      loadedComponents.set(key, mod.default);
      inflightLoads.delete(key);
      return mod.default;
    })
    .catch((err) => {
      inflightLoads.delete(key);
      throw err;
    });

  inflightLoads.set(key, promise);
  return promise;
}

export function prefetchRoute(hrefOrKey: string) {
  // Avoid bursting unbundled module requests through the dev preview proxy.
  if (!import.meta.env.PROD || isVerySlowConnection()) return;
  const key = resolveKey(hrefOrKey);
  if (!key || loadedComponents.has(key) || inflightLoads.has(key)) return;
  void loadRouteComponent(key).catch(() => {
    // Silent during opportunistic prefetch; navigation shows an error + Retry.
  });
}

export function scheduleIdlePrefetch(): () => void {
  if (typeof window === 'undefined' || !import.meta.env.PROD) return () => {};
  if (shouldSkipIdlePrefetch()) return () => {};

  let cancelled = false;
  let idleHandle: number | null = null;
  let timerHandle: number | null = null;
  let idx = 0;

  const requestIdle = (cb: () => void) => {
    if ('requestIdleCallback' in window && typeof window.requestIdleCallback === 'function') {
      idleHandle = window.requestIdleCallback(cb, { timeout: 2500 });
    } else {
      timerHandle = window.setTimeout(cb, 350);
    }
  };

  const pumpNext = () => {
    if (cancelled || shouldSkipIdlePrefetch()) return;
    while (idx < IDLE_PREFETCH_ORDER.length) {
      const key = IDLE_PREFETCH_ORDER[idx++];
      if (loadedComponents.has(key) || inflightLoads.has(key)) continue;
      void loadRouteComponent(key).catch(() => {
        // Ignore background prefetch errors.
      });
      return;
    }
  };

  const start = () => {
    if (cancelled) return;
    timerHandle = window.setTimeout(() => {
      if (!cancelled) requestIdle(pumpNext);
    }, 1500);
  };

  if (document.readyState === 'complete') {
    start();
  } else {
    window.addEventListener('load', start, { once: true });
  }

  return () => {
    cancelled = true;
    window.removeEventListener('load', start);
    if (idleHandle !== null && 'cancelIdleCallback' in window && typeof window.cancelIdleCallback === 'function') {
      window.cancelIdleCallback(idleHandle);
    }
    if (timerHandle !== null) {
      window.clearTimeout(timerHandle);
    }
  };
}
