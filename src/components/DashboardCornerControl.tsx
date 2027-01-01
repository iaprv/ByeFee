import { Layers, X } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';

import { isAppDashboardPath, NAV_EVENT } from '../lib/router';

const DashboardCornerDrawer = lazy(() =>
  import('./DashboardCornerDrawer').then((m) => ({ default: m.DashboardCornerDrawer }))
);

function checkOnDashboard(): boolean {
  if (typeof window === 'undefined') return false;
  return isAppDashboardPath(window.location.pathname || '', window.location.hash || '');
}

export function DashboardCornerControl() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [onDashboard, setOnDashboard] = useState(() => checkOnDashboard());

  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const handleClose = useCallback(() => {
    setDrawerOpen(false);
    window.requestAnimationFrame(() => buttonRef.current?.focus({ preventScroll: true }));
  }, []);
  const handleNavigate = useCallback(() => setDrawerOpen(false), []);

  useEffect(() => {
    const syncRoute = () => {
      setOnDashboard(checkOnDashboard());
      setDrawerOpen(false);
    };
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    window.addEventListener(NAV_EVENT, syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener(NAV_EVENT, syncRoute);
    };
  }, []);

  useEffect(() => {
    let rafId: number | null = null;
    const update = () => {
      rafId = null;
      const next = window.scrollY > 18;
      setScrolled((prev) => (prev === next ? prev : next));
    };
    const onScroll = () => {
      if (rafId === null) rafId = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const toggleDrawer = () => {
    setHasOpened(true);
    setDrawerOpen((prev) => !prev);
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        data-scrolled={scrolled ? 'true' : 'false'}
        aria-label={drawerOpen ? 'Close dashboard wallet' : 'Open dashboard wallet'}
        aria-expanded={drawerOpen}
        title="Dashboard"
        onClick={toggleDrawer}
        onMouseEnter={() => {
          if (import.meta.env.PROD) void import('./DashboardCornerDrawer');
        }}
        onFocus={() => {
          if (import.meta.env.PROD) void import('./DashboardCornerDrawer');
        }}
        className={`fixed top-[calc(max(12px,env(safe-area-inset-top))+1px)] sm:top-[21px] left-3 sm:left-6 z-[60] h-[40px] w-[40px] sm:h-[44px] sm:w-[44px] rounded-full liquid-glass-nav inline-flex items-center justify-center cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
          drawerOpen || onDashboard ? 'border-black/40! text-black' : 'text-black/80 hover:text-black'
        }`}
      >
        {drawerOpen ? (
          <X className="w-[18px] h-[18px] sm:w-[20px] sm:h-[20px]" aria-hidden="true" />
        ) : (
          <Layers className="w-[18px] h-[18px] sm:w-[20px] sm:h-[20px]" aria-hidden="true" />
        )}
      </button>

      {hasOpened && (
        <Suspense fallback={null}>
          <DashboardCornerDrawer
            open={drawerOpen}
            onClose={handleClose}
            onNavigate={handleNavigate}
          />
        </Suspense>
      )}
    </>
  );
}
