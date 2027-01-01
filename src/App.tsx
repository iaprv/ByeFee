import { type ComponentType, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppSectionKey, AppSectionTabs } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { QuickNavFab } from './components/QuickNavFab';
import { ThemeToggle } from './components/ThemeToggle';
import { TopDatePill } from './components/TopDatePill';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import {
  getLoadedRouteComponent,
  type LazyPageKey,
  loadRouteComponent,
  prefetchRoute,
  scheduleIdlePrefetch,
} from './lib/routePrefetch';
import { getStaticPageTitle, NAV_EVENT, navigateTo, toCleanHref } from './lib/router';
import { HomePage } from './pages/HomePage';

const AddSubscriptionModal = lazy(() =>
  import('./components/AddSubscriptionModal').then((m) => ({ default: m.AddSubscriptionModal }))
);

const HOME_ANCHORS = new Set(['home', 'features', 'company', 'pricing', 'faq']);
const SCROLL_STATE_KEY = '__bfEntryId';

type PageKey = 'home' | LazyPageKey;

type RouteState = {
  page: PageKey;
  id: string;
  hash: string;
};

interface HistoryNavSnapshot {
  hash: string;
  entryId: string;
  isTraversal: boolean;
}

function createEntryId(): string {
  return `bf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function readCurrentEntryId(): string | null {
  try {
    const state = window.history.state as Record<string, unknown> | null;
    return state && typeof state[SCROLL_STATE_KEY] === 'string'
      ? (state[SCROLL_STATE_KEY] as string)
      : null;
  } catch {
    return null;
  }
}

function stampEntryId(entryId: string) {
  try {
    const current =
      window.history.state && typeof window.history.state === 'object'
        ? (window.history.state as Record<string, unknown>)
        : {};
    if (current[SCROLL_STATE_KEY] === entryId) return;
    window.history.replaceState({ ...current, [SCROLL_STATE_KEY]: entryId }, '');
  } catch {
    // Ignore history API restrictions
  }
}

function parseHashRoute(hash: string): RouteState {
  if (!hash || hash === '#') {
    return { page: 'home', id: '', hash };
  }

  if (hash.startsWith('#/')) {
    const clean = hash.slice(2).split('?')[0].replace(/\/+$/, '');
    if (!clean) return { page: 'home', id: '', hash };
    const parts = clean.split('/');
    const head = parts[0];
    const arg = parts[1] || '';

    if (parts.length === 1) {
      switch (head) {
        case 'dashboard':
        case 'reminders':
        case 'profile':
        case 'guides':
        case 'privacy':
        case 'terms':
        case 'help':
        case 'contact':
        case 'about':
        case 'pricing':
        case 'auth':
          return { page: head, id: '', hash };
        case 'calendar':
          return { page: 'dashboard', id: '', hash: '#calendar' };
        case 'faq':
          return { page: 'faq', id: '', hash };
        case 'how-it-works':
          return { page: 'home', id: '', hash: '#how-to-use' };
        case 'report-bug':
        case 'bugs':
          return { page: 'reportBug', id: '', hash };
        case 'home':
          return { page: 'home', id: '', hash };
        default:
          return { page: 'notfound', id: '', hash };
      }
    }

    if (parts.length === 2 && arg) {
      if (head === 'sub' || head === 'subscription') {
        return { page: 'sub', id: arg, hash };
      }
      if (head === 'guides') {
        return { page: 'guideDetail', id: arg, hash };
      }
    }

    return { page: 'notfound', id: '', hash };
  }

  const anchor = hash.slice(1);
  if (anchor === 'faq') {
    return { page: 'faq', id: '', hash: '#/faq' };
  }
  if (anchor === 'company') {
    return { page: 'home', id: '', hash: '#how-to-use' };
  }
  if (anchor === 'pricing') {
    return { page: 'pricing', id: '', hash };
  }
  if (anchor === 'calendar' || anchor === 'features') {
    return { page: 'dashboard', id: '', hash: '#calendar' };
  }
  if (HOME_ANCHORS.has(anchor)) {
    return { page: 'home', id: '', hash };
  }

  return { page: 'notfound', id: '', hash };
}

function getRouteKey(r: RouteState): string {
  return `${r.page}:${r.id}`;
}

function scrollToHomeHash(hash: string, behavior: ScrollBehavior) {
  if (hash === '#home' || hash === '#' || hash === '' || hash === '#/home') {
    window.scrollTo({ top: 0, behavior });
    return;
  }
  const targetId = hash.slice(1);
  const target =
    document.getElementById(targetId) ??
    (targetId === 'calendar' ? document.getElementById('dashboard-calendar-heading') : null);
  if (target) {
    target.scrollIntoView({ behavior });
  } else {
    window.scrollTo({ top: 0, behavior });
  }
}

function parseCleanPathRoute(pathname: string): RouteState {
  const trimmed = pathname.replace(/\/+$/, '');
  if (!trimmed || trimmed === '/') {
    return { page: 'home', id: '', hash: '' };
  }
  const clean = trimmed.replace(/^\/+/, '');
  const parts = clean.split('/');
  const head = parts[0];
  const arg = parts[1] || '';

  if (parts.length === 1) {
    switch (head) {
      case 'dashboard':
      case 'reminders':
      case 'profile':
      case 'guides':
      case 'privacy':
      case 'terms':
      case 'help':
      case 'contact':
      case 'about':
      case 'pricing':
      case 'auth':
        return { page: head, id: '', hash: `#/${head}` };
      case 'calendar':
        return { page: 'dashboard', id: '', hash: '#calendar' };
      case 'faq':
        return { page: 'faq', id: '', hash: '#/faq' };
      case 'how-it-works':
        return { page: 'home', id: '', hash: '#how-to-use' };
      case 'report-bug':
      case 'bugs':
        return { page: 'reportBug', id: '', hash: `#/${head}` };
      case 'home':
        return { page: 'home', id: '', hash: '#home' };
      default:
        return { page: 'notfound', id: '', hash: '' };
    }
  }

  if (parts.length === 2 && arg) {
    if (head === 'sub' || head === 'subscription') {
      return { page: 'sub', id: arg, hash: `#/sub/${arg}` };
    }
    if (head === 'guides') {
      return { page: 'guideDetail', id: arg, hash: `#/guides/${arg}` };
    }
  }

  return { page: 'notfound', id: '', hash: '' };
}

function getEffectiveRouteLocation(): { pathname: string; hash: string; legacyHash: string } {
  const hash = window.location.hash || '';
  const pathname = window.location.pathname || '/';
  if (hash && hash.startsWith('#/')) {
    return { pathname, hash, legacyHash: hash };
  }
  return { pathname, hash, legacyHash: '' };
}

function getEffectiveHash(): string {
  const { pathname, hash, legacyHash } = getEffectiveRouteLocation();
  if (legacyHash) return legacyHash;
  if (hash && hash !== '#') return hash;
  if (pathname && pathname !== '/' && pathname !== '/index.html') {
    const parsed = parseCleanPathRoute(pathname);
    if (parsed.hash) return parsed.hash;
  }
  return hash;
}

function getRouteFromLocation(hashOverride?: string): RouteState {
  const hash = hashOverride ?? window.location.hash ?? '';
  if (hash && hash !== '#') {
    return parseHashRoute(hash);
  }
  const pathname = window.location.pathname || '/';
  if (pathname && pathname !== '/' && pathname !== '/index.html') {
    return parseCleanPathRoute(pathname);
  }
  return { page: 'home', id: '', hash };
}

function getInitialNavSnapshot(): HistoryNavSnapshot {
  // Normalize legacy #/... URLs (e.g. /guides#/guides/netflix -> /guides/netflix) on load.
  if (window.location.hash && window.location.hash.startsWith('#/')) {
    const clean = toCleanHref(window.location.hash);
    try {
      window.history.replaceState(window.history.state, '', clean);
    } catch {
      // Ignore history API restrictions
    }
  }
  const hash = getEffectiveHash();
  const existing = readCurrentEntryId();
  if (existing) {
    return { hash, entryId: existing, isTraversal: false };
  }
  const entryId = createEntryId();
  stampEntryId(entryId);
  return { hash, entryId, isTraversal: false };
}

function getAppSection(page: PageKey): AppSectionKey | null {
  if (page === 'dashboard' || page === 'sub') return 'dashboard';
  if (page === 'reminders') return 'reminders';
  if (page === 'profile') return 'profile';
  return null;
}

function resolvePageComponent(page: PageKey): ComponentType<any> | null {
  if (page === 'home') return HomePage;
  return getLoadedRouteComponent(page);
}

function AppContent() {
  const [nav, setNav] = useState<HistoryNavSnapshot>(() => getInitialNavSnapshot());
  const [displayedRoute, setDisplayedRoute] = useState<RouteState>(() =>
    getRouteFromLocation(nav.hash)
  );
  const [loadedComponent, setLoadedComponent] = useState<ComponentType<any> | null>(() =>
    resolvePageComponent(getRouteFromLocation(nav.hash).page)
  );
  const [loadErrorRoute, setLoadErrorRoute] = useState<RouteState | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [addModalName, setAddModalName] = useState<string | null>(null);
  const [renderTick, setRenderTick] = useState(0);

  const navRequestIdRef = useRef(0);
  const displayedRouteRef = useRef<RouteState>(displayedRoute);
  const isFirstRunRef = useRef(true);
  const retryPendingRef = useRef(false);

  const activeEntryIdRef = useRef<string>(nav.entryId);
  const scrollPositionsRef = useRef<Map<string, number>>(new Map());
  const restoringScrollRef = useRef(false);
  const pendingScrollActionRef = useRef<
    | { type: 'restore'; y: number }
    | { type: 'anchor'; hash: string; behavior: ScrollBehavior }
    | { type: 'top'; behavior: ScrollBehavior }
    | null
  >(null);

  const openAddModal = useCallback((initialName = '') => {
    setAddModalName(initialName);
  }, []);

  // Use manual scroll restoration so Back/Forward waits until the page finishes rendering.
  useEffect(() => {
    if (!('scrollRestoration' in window.history)) return;
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => {
      window.history.scrollRestoration = previous;
    };
  }, []);

  // Preload the likely next page during idle time and prefetch links on hover/touch.
  useEffect(() => {
    const cancelIdle = scheduleIdlePrefetch();
    const onIntent = (e: Event) => {
      const target = e.target as Element | null;
      const link = target?.closest?.('a[href^="#/"], a[href^="/"]') as HTMLAnchorElement | null;
      const href = link?.getAttribute('href');
      if (href && !href.startsWith('/assets/') && !href.startsWith('/fonts/')) {
        prefetchRoute(href);
      }
    };
    document.addEventListener('pointerover', onIntent, { passive: true });
    document.addEventListener('touchstart', onIntent, { passive: true });
    return () => {
      cancelIdle();
      document.removeEventListener('pointerover', onIntent);
      document.removeEventListener('touchstart', onIntent);
    };
  }, []);

  // Intercept same-origin internal clean path links so navigation stays SPA-fast without reloads.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as Element | null;
      const link = target?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!link) return;
      if (link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const rawHref = link.getAttribute('href') || '';
      if (
        !rawHref ||
        rawHref.startsWith('http://') ||
        rawHref.startsWith('https://') ||
        rawHref.startsWith('mailto:') ||
        rawHref.startsWith('tel:') ||
        rawHref.startsWith('data:') ||
        rawHref.startsWith('blob:')
      ) {
        return;
      }
      if (
        rawHref.startsWith('/assets/') ||
        rawHref.startsWith('/fonts/') ||
        rawHref.startsWith('/api/') ||
        rawHref === '/robots.txt' ||
        rawHref === '/sitemap.xml' ||
        rawHref === '/manifest.webmanifest'
      ) {
        return;
      }
      if (rawHref.startsWith('#/') || rawHref.startsWith('/')) {
        e.preventDefault();
        navigateTo(rawHref);
      }
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  // Continuously record scroll position for the active history entry when idle.
  useEffect(() => {
    let rafId: number | null = null;
    const recordScroll = () => {
      rafId = null;
      if (restoringScrollRef.current) return;
      scrollPositionsRef.current.set(activeEntryIdRef.current, window.scrollY);
    };
    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(recordScroll);
      }
    };
    scrollPositionsRef.current.set(activeEntryIdRef.current, window.scrollY);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Listen to popstate, hashchange, and clean navigate events to distinguish Back/Forward from new link clicks.
  useEffect(() => {
    const syncNavigation = () => {
      if (window.location.hash && window.location.hash.startsWith('#/')) {
        const clean = toCleanHref(window.location.hash);
        try {
          window.history.replaceState(window.history.state, '', clean);
        } catch {
          // Ignore history API restrictions
        }
      }
      const hash = getEffectiveHash();
      const existingId = readCurrentEntryId();
      const prevEntryId = activeEntryIdRef.current;

      // Save the leaving page's scroll position.
      if (!restoringScrollRef.current) {
        scrollPositionsRef.current.set(prevEntryId, window.scrollY);
      }

      if (existingId && scrollPositionsRef.current.has(existingId)) {
        if (existingId === prevEntryId && hash === getEffectiveHash()) {
          setNav((prev) => (prev.hash === hash && prev.entryId === existingId ? prev : { hash, entryId: existingId, isTraversal: true }));
          return;
        }
        activeEntryIdRef.current = existingId;
        setNav({ hash, entryId: existingId, isTraversal: true });
        return;
      }

      const newEntryId = existingId ?? createEntryId();
      if (!existingId) stampEntryId(newEntryId);
      activeEntryIdRef.current = newEntryId;
      setNav({ hash, entryId: newEntryId, isTraversal: false });
    };

    window.addEventListener('popstate', syncNavigation);
    window.addEventListener('hashchange', syncNavigation);
    window.addEventListener(NAV_EVENT, syncNavigation);
    return () => {
      window.removeEventListener('popstate', syncNavigation);
      window.removeEventListener('hashchange', syncNavigation);
      window.removeEventListener(NAV_EVENT, syncNavigation);
    };
  }, []);

  // Run scroll changes before paint so the incoming page never flashes at the old scroll offset.
  useLayoutEffect(() => {
    const action = pendingScrollActionRef.current;
    if (!action) return;
    pendingScrollActionRef.current = null;

    if (action.type === 'top') {
      window.scrollTo({ top: 0, behavior: action.behavior });
      return;
    }

    if (action.type === 'anchor') {
      scrollToHomeHash(action.hash, action.behavior);
      return;
    }

    // Back/Forward restoration: wait for layout to settle, cancel immediately on manual input.
    const targetY = Math.max(0, action.y);
    restoringScrollRef.current = true;
    let cancelled = false;
    let attempts = 0;
    let timer = 0;
    let raf = 0;

    const finish = () => {
      if (cancelled) return;
      cancelled = true;
      restoringScrollRef.current = false;
      window.clearTimeout(timer);
      window.cancelAnimationFrame(raf);
      window.removeEventListener('wheel', finish);
      window.removeEventListener('touchstart', finish);
      window.removeEventListener('keydown', finish);
    };

    window.addEventListener('wheel', finish, { passive: true, once: true });
    window.addEventListener('touchstart', finish, { passive: true, once: true });
    window.addEventListener('keydown', finish, { once: true });

    const attemptScroll = () => {
      if (cancelled) return;
      window.scrollTo({ top: targetY, behavior: 'instant' as ScrollBehavior });
      attempts += 1;
      const reached = Math.abs(window.scrollY - targetY) <= 4;
      if (reached || attempts >= 8) {
        finish();
        return;
      }
      timer = window.setTimeout(() => {
        raf = window.requestAnimationFrame(attemptScroll);
      }, 45);
    };

    raf = window.requestAnimationFrame(() => {
      raf = window.requestAnimationFrame(attemptScroll);
    });

    return finish;
  }, [renderTick]);

  // Instant route switching without exit/enter animations.
  useEffect(() => {
    const requestId = ++navRequestIdRef.current;

    const nextRoute = getRouteFromLocation(nav.hash);
    const currentRoute = displayedRouteRef.current;
    const targetKey = getRouteKey(nextRoute);
    const currentKey = getRouteKey(currentRoute);
    const isTraversal = nav.isTraversal;
    const savedY = isTraversal ? scrollPositionsRef.current.get(nav.entryId) ?? 0 : 0;

    const queueScrollForNextRoute = (behavior: ScrollBehavior = 'instant' as ScrollBehavior) => {
      if (isTraversal) {
        pendingScrollActionRef.current = { type: 'restore', y: savedY };
      } else if (
        (nextRoute.page === 'home' || nextRoute.page === 'dashboard') &&
        !nextRoute.hash.startsWith('#/') &&
        nextRoute.hash.length > 1
      ) {
        pendingScrollActionRef.current = { type: 'anchor', hash: nextRoute.hash, behavior };
      } else {
        pendingScrollActionRef.current = { type: 'top', behavior };
      }
    };

    // First mount: load a direct secondary route without flashing "Loading…".
    if (isFirstRunRef.current) {
      isFirstRunRef.current = false;
      if (nextRoute.page === 'home') {
        if (
          !nextRoute.hash.startsWith('#/') &&
          nextRoute.hash.length > 1 &&
          nextRoute.hash !== '#home'
        ) {
          pendingScrollActionRef.current = {
            type: 'anchor',
            hash: nextRoute.hash,
            behavior: 'instant' as ScrollBehavior,
          };
          setRenderTick((t) => t + 1);
        }
        return;
      }

      const cached = resolvePageComponent(nextRoute.page);
      if (cached) {
        setLoadErrorRoute(null);
        setLoadedComponent(() => cached);
        return;
      }

      loadRouteComponent(nextRoute.page)
        .then((Comp) => {
          if (navRequestIdRef.current !== requestId) return;
          setLoadErrorRoute(null);
          displayedRouteRef.current = nextRoute;
          setDisplayedRoute(nextRoute);
          setLoadedComponent(() => Comp);
          if (
            nextRoute.page === 'dashboard' &&
            !nextRoute.hash.startsWith('#/') &&
            nextRoute.hash.length > 1
          ) {
            pendingScrollActionRef.current = {
              type: 'anchor',
              hash: nextRoute.hash,
              behavior: 'instant' as ScrollBehavior,
            };
          }
          setRenderTick((t) => t + 1);
        })
        .catch(() => {
          if (navRequestIdRef.current !== requestId) return;
          setLoadErrorRoute(nextRoute);
          setLoadedComponent(null);
        });
      return;
    }

    // Retrying a failed route should always bypass the same-route shortcut.
    const forceRetry = retryPendingRef.current;
    retryPendingRef.current = false;
    const sameRouteWithoutError = !forceRetry && targetKey === currentKey && !loadErrorRoute;

    if (sameRouteWithoutError) {
      if (nextRoute.hash !== currentRoute.hash) {
        displayedRouteRef.current = nextRoute;
        setDisplayedRoute(nextRoute);
      }
      if (isTraversal) {
        pendingScrollActionRef.current = { type: 'restore', y: savedY };
        setRenderTick((t) => t + 1);
      } else if ((nextRoute.page === 'home' || nextRoute.page === 'dashboard') && !nextRoute.hash.startsWith('#/')) {
        scrollToHomeHash(nextRoute.hash, 'smooth');
      } else if (nextRoute.hash !== currentRoute.hash) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
      return;
    }

    const loadPromise: Promise<ComponentType<any>> =
      nextRoute.page === 'home'
        ? Promise.resolve(HomePage)
        : loadRouteComponent(nextRoute.page);

    void loadPromise
      .then((Comp) => {
        if (navRequestIdRef.current !== requestId) return;
        setLoadErrorRoute(null);
        displayedRouteRef.current = nextRoute;
        setDisplayedRoute(nextRoute);
        setLoadedComponent(() => Comp);
        queueScrollForNextRoute('instant' as ScrollBehavior);
        setRenderTick((t) => t + 1);
      })
      .catch(() => {
        if (navRequestIdRef.current !== requestId) return;
        displayedRouteRef.current = nextRoute;
        setDisplayedRoute(nextRoute);
        setLoadErrorRoute(nextRoute);
        setLoadedComponent(null);
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      });
  }, [nav, retryCount]);

  const handleRetryLoad = () => {
    retryPendingRef.current = true;
    setLoadErrorRoute(null);
    setRetryCount((c) => c + 1);
  };

  const { page, id } = displayedRoute;
  const appSection = getAppSection(page);
  const displayedKey = getRouteKey(displayedRoute);
  const ActiveComponent = loadedComponent;

  // Keep document.title unique and descriptive for every route.
  useEffect(() => {
    document.title = getStaticPageTitle(page);
  }, [page, id]);

  const renderPage = () => {
    if (loadErrorRoute) {
      return (
        <section className="max-w-[560px] mx-auto px-5 sm:px-8 pt-16 sm:pt-24 pb-20">
          <div role="alert" className="liquid-glass-card rounded-[20px] p-6 sm:p-8 space-y-4">
            <h1 className="font-display font-bold text-[24px] tracking-[-0.02em] text-black">
              Couldn’t load this page
            </h1>
            <p className="text-[15px] leading-[1.6] text-black">
              Check your internet connection and try again. Your saved subscriptions are safe.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={handleRetryLoad}
                className="liquid-glass-cta inline-flex items-center justify-center rounded-[14px] px-5 py-2.5 text-[15px] font-medium text-white cursor-pointer"
              >
                Retry
              </button>
              <a
                href="/"
                className="liquid-glass-btn-subtle inline-flex items-center justify-center rounded-[14px] px-5 py-2.5 text-[15px] font-medium text-black cursor-pointer"
              >
                Go home
              </a>
            </div>
          </div>
        </section>
      );
    }

    if (!ActiveComponent) {
      return null;
    }

    if (page === 'dashboard') return <ActiveComponent onAdd={openAddModal} />;
    if (page === 'sub') return <ActiveComponent id={id} />;
    if (page === 'guideDetail') return <ActiveComponent slug={id} onAdd={openAddModal} />;
    if (page === 'auth') {
      return (
        <ActiveComponent
          onNavigate={(path: string) => {
            navigateTo(path);
          }}
        />
      );
    }
    if (page === 'home') return <ActiveComponent onAdd={openAddModal} />;
    if (page === 'pricing') return <ActiveComponent onAdd={openAddModal} />;
    return <ActiveComponent />;
  };

  return (
    <div className="relative min-h-[100dvh] bg-[var(--bg-page)] text-black overflow-x-clip">
      <div className="relative z-10">
        <Navbar />

        <main className="min-h-[100dvh]">
          {appSection && <AppSectionTabs active={appSection} onAdd={() => openAddModal('')} />}
          <div key={`${displayedKey}:${retryCount}`}>
            {renderPage()}
          </div>
        </main>

        <Footer />
      </div>

      {addModalName !== null && (
        <Suspense fallback={null}>
          <AddSubscriptionModal
            initialName={addModalName}
            onClose={() => setAddModalName(null)}
          />
        </Suspense>
      )}

      <TopDatePill showMiniCard={page === 'home'} />
      <ThemeToggle />
      <QuickNavFab />
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
