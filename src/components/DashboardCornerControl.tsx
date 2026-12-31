import { Layers, X } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';

const DashboardCornerDrawer = lazy(() =>
  import('./DashboardCornerDrawer').then((m) => ({ default: m.DashboardCornerDrawer }))
);

function isDashboardHash(hash: string): boolean {
  return (
    hash.startsWith('#/dashboard') ||
    hash.startsWith('#/calendar') ||
    hash.startsWith('#/reminders') ||
    hash.startsWith('#/sub/')
  );
}

export function DashboardCornerControl() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [onDashboard, setOnDashboard] = useState(() =>
    typeof window !== 'undefined' ? isDashboardHash(window.location.hash || '') : false
  );

  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const handleClose = useCallback(() => {
    setDrawerOpen(false);
    window.requestAnimationFrame(() => buttonRef.current?.focus({ preventScroll: true }));
  }, []);
  const handleNavigate = useCallback(() => setDrawerOpen(false), []);

  useEffect(() => {
    const syncHash = () => {
      setOnDashboard(isDashboardHash(window.location.hash || ''));
      setDrawerOpen(false);
    };
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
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
        className={`fixed top-[calc(max(14px,env(safe-area-inset-top))+2px)] sm:top-[22px] left-3 sm:left-6 z-[60] h-[44px] w-[44px] sm:h-[52px] sm:w-[52px] rounded-full liquid-glass-nav inline-flex items-center justify-center cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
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
