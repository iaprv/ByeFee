export const NAV_EVENT = 'byefee:navigate';

const HISTORY_DEPTH_KEY = '__bfDepth';

function readHistoryDepth(): number {
  try {
    const state = window.history.state as Record<string, unknown> | null;
    if (state && typeof state[HISTORY_DEPTH_KEY] === 'number') {
      return state[HISTORY_DEPTH_KEY] as number;
    }
  } catch {
    // Ignore history API restrictions
  }
  return 0;
}

export function toCleanHref(href: string): string {
  if (!href || href === '#' || href === '#home' || href === '#/home') return '/';
  if (href.startsWith('#/')) {
    const rest = href.slice(1); // starts with '/'
    return rest || '/';
  }
  if (href.startsWith('#')) {
    return `/${href}`;
  }
  return href;
}

export function navigateTo(target: string, options?: { replace?: boolean }): void {
  if (typeof window === 'undefined') return;
  const clean = toCleanHref(target);
  const current = `${window.location.pathname}${window.location.hash}`;
  const currentDepth = readHistoryDepth();
  if (options?.replace) {
    const prev =
      window.history.state && typeof window.history.state === 'object'
        ? (window.history.state as Record<string, unknown>)
        : {};
    window.history.replaceState({ ...prev, [HISTORY_DEPTH_KEY]: currentDepth }, '', clean);
  } else if (clean !== current) {
    window.history.pushState({ [HISTORY_DEPTH_KEY]: currentDepth + 1 }, '', clean);
  }
  window.dispatchEvent(new CustomEvent(NAV_EVENT, { detail: { href: clean, replace: Boolean(options?.replace) } }));
}

export function goBack(fallbackHref: string): void {
  if (typeof window === 'undefined') return;
  if (readHistoryDepth() > 0) {
    window.history.back();
    return;
  }
  navigateTo(fallbackHref);
}

export function isAppDashboardPath(pathname: string, hash: string): boolean {
  const path = pathname || '';
  const h = hash || '';
  return (
    path.startsWith('/dashboard') ||
    path.startsWith('/calendar') ||
    path.startsWith('/reminders') ||
    path.startsWith('/sub/') ||
    path.startsWith('/subscription/') ||
    h.startsWith('#/dashboard') ||
    h.startsWith('#/calendar') ||
    h.startsWith('#/reminders') ||
    h.startsWith('#/sub/') ||
    h.startsWith('#/subscription/')
  );
}

export function getStaticPageTitle(page: string): string {
  switch (page) {
    case 'home':
      return 'ByeFee — Cancel smarter, save faster';
    case 'dashboard':
      return 'My list — ByeFee';
    case 'calendar':
      return 'My list — ByeFee';
    case 'reminders':
      return 'Reminders — ByeFee';
    case 'profile':
      return 'Profile & Settings — ByeFee';
    case 'guides':
      return 'Cancel Guides — ByeFee';
    case 'about':
      return 'About ByeFee — Our Story';
    case 'faq':
    case 'howItWorks':
      return 'FAQ — ByeFee';
    case 'pricing':
      return 'Pricing — ByeFee';
    case 'help':
      return 'Help & FAQ — ByeFee';
    case 'contact':
      return 'Contact — ByeFee';
    case 'reportBug':
      return 'Report a Bug — ByeFee';
    case 'privacy':
      return 'Privacy Policy — ByeFee';
    case 'terms':
      return 'Terms of Use — ByeFee';
    case 'auth':
      return 'Sign In — ByeFee';
    case 'sub':
      return 'Subscription Details — ByeFee';
    case 'guideDetail':
      return 'Cancel Guide — ByeFee';
    default:
      return 'Page Not Found — ByeFee';
  }
}
