import { Menu, X } from 'lucide-react';
import { type MouseEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { prefetchRoute } from '../lib/routePrefetch';
import { ButtonWithIcon } from '@/components/ui/button-witn-icon';
import { ByeFeeLogo } from './ByeFeeLogo';
import { type GlassSegmentItem, GlassSegments } from './GlassSegments';
import { PWAInstallButton } from './PWAInstallButton';

interface NavLinkItem {
  key: string;
  label: string;
  href: string;
}

const NAV_LINKS: NavLinkItem[] = [
  { key: 'home', label: 'Home', href: '#home' },
  { key: 'company', label: 'How it works', href: '#company' },
  { key: 'calendar', label: 'Calendar', href: '#calendar' },
  { key: 'pricing', label: 'Pricing', href: '#pricing' },
  { key: 'guides', label: 'Guides', href: '#/guides' },
  { key: 'about', label: 'About', href: '#/about' },
  { key: 'dashboard', label: 'Dashboard', href: '#/dashboard' },
];

const HOME_SECTION_IDS = ['home', 'company', 'calendar', 'pricing'] as const;

function resolveNavKeyFromLocation(): string {
  if (typeof window === 'undefined') return 'home';
  const hash = window.location.hash || '';
  if (hash && hash !== '#') {
    if (hash === '#home') return 'home';
    if (hash === '#company') return 'company';
    if (hash === '#calendar' || hash === '#features') return 'calendar';
    if (hash === '#pricing') return 'pricing';
    if (hash.startsWith('#/guides')) return 'guides';
    if (hash.startsWith('#/about')) return 'about';
    if (
      hash.startsWith('#/dashboard') ||
      hash.startsWith('#/calendar') ||
      hash.startsWith('#/reminders') ||
      hash.startsWith('#/sub/')
    ) {
      return 'dashboard';
    }
    return '';
  }

  const pathname = (window.location.pathname || '/').replace(/\/+$/, '');
  if (!pathname || pathname === '/index.html') return 'home';
  if (pathname.startsWith('/guides')) return 'guides';
  if (pathname.startsWith('/about')) return 'about';
  if (
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/calendar') ||
    pathname.startsWith('/reminders') ||
    pathname.startsWith('/sub/') ||
    pathname.startsWith('/subscription/')
  ) {
    return 'dashboard';
  }
  return '';
}

function scrollToSectionIfSameHash(e: MouseEvent<HTMLElement> | undefined, href: string) {
  if (!e || !href.startsWith('#') || href.startsWith('#/')) return;
  const currentHash = window.location.hash || '';
  const isHomeHref = href === '#home';
  const matchesCurrent =
    currentHash === href || (isHomeHref && (currentHash === '' || currentHash === '#'));
  if (!matchesCurrent) return;

  e.preventDefault();
  const behavior: ScrollBehavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 'auto'
    : 'smooth';
  if (isHomeHref) {
    window.scrollTo({ top: 0, behavior });
    return;
  }
  const el = document.getElementById(href.slice(1));
  if (el) {
    el.scrollIntoView({ behavior });
  }
}

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuRendered, setMenuRendered] = useState(false);
  const [menuClosing, setMenuClosing] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeKey, setActiveKey] = useState<string>(() => resolveNavKeyFromLocation());
  const containerRef = useRef<HTMLDivElement | null>(null);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const menuRenderedRef = useRef(false);
  menuRenderedRef.current = menuRendered;
  const menuExitTimerRef = useRef<number | null>(null);
  const navLockUntilRef = useRef<number>(0);
  const { user, profile } = useAuth();

  const lockScrollSpy = useCallback(() => {
    navLockUntilRef.current = performance.now() + 1000;
  }, []);

  const openMenu = useCallback(() => {
    if (menuExitTimerRef.current !== null) {
      window.clearTimeout(menuExitTimerRef.current);
      menuExitTimerRef.current = null;
    }
    setMenuClosing(false);
    setMenuRendered(true);
    setMenuOpen(true);
  }, []);

  const closeMenu = useCallback((restoreFocus = false) => {
    setMenuOpen(false);
    if (restoreFocus) {
      menuBtnRef.current?.focus();
    }
    if (menuExitTimerRef.current !== null) {
      window.clearTimeout(menuExitTimerRef.current);
      menuExitTimerRef.current = null;
    }
    if (!menuRenderedRef.current) return;
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setMenuClosing(false);
      setMenuRendered(false);
      return;
    }
    setMenuClosing(true);
    menuExitTimerRef.current = window.setTimeout(() => {
      menuExitTimerRef.current = null;
      setMenuClosing(false);
      setMenuRendered(false);
    }, 160);
  }, []);

  useEffect(() => {
    return () => {
      if (menuExitTimerRef.current !== null) {
        window.clearTimeout(menuExitTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const syncFromLocation = () => {
      setActiveKey(resolveNavKeyFromLocation());
      closeMenu();
    };
    window.addEventListener('hashchange', syncFromLocation);
    window.addEventListener('popstate', syncFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncFromLocation);
      window.removeEventListener('popstate', syncFromLocation);
    };
  }, [closeMenu]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu(true);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        closeMenu();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [menuOpen, closeMenu]);

  useEffect(() => {
    let rafId: number | null = null;
    const clearLock = () => {
      navLockUntilRef.current = 0;
    };
    const update = () => {
      rafId = null;
      const nextScrolled = window.scrollY > 18;
      setScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));

      if (performance.now() < navLockUntilRef.current) return;

      const hash = window.location.hash || '';
      const pathname = (window.location.pathname || '/').replace(/\/+$/, '');
      const isCleanHome = !pathname || pathname === '/index.html';
      const isHome = (!hash || !hash.startsWith('#/') || hash === '#/home') && (hash ? true : isCleanHome);
      if (!isHome) return;

      const probeY = Math.min(window.innerHeight * 0.35, 280);
      let foundAny = false;
      let nextKey = 'home';
      for (let i = 0; i < HOME_SECTION_IDS.length; i++) {
        const el = document.getElementById(HOME_SECTION_IDS[i]);
        if (!el) continue;
        foundAny = true;
        if (el.getBoundingClientRect().top <= probeY) {
          nextKey = HOME_SECTION_IDS[i];
        }
      }
      if (!foundAny) return;
      setActiveKey((prev) => (prev === nextKey ? prev : nextKey));
    };
    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(update);
      }
    };
    const onManualKey = (e: KeyboardEvent) => {
      if (
        e.key === 'ArrowDown' ||
        e.key === 'ArrowUp' ||
        e.key === 'PageDown' ||
        e.key === 'PageUp' ||
        e.key === 'Home' ||
        e.key === 'End' ||
        e.key === ' '
      ) {
        clearLock();
      }
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', clearLock, { passive: true });
    window.addEventListener('touchstart', clearLock, { passive: true });
    window.addEventListener('keydown', onManualKey);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', clearLock);
      window.removeEventListener('touchstart', clearLock);
      window.removeEventListener('keydown', onManualKey);
    };
  }, []);

  const segmentItems = useMemo<GlassSegmentItem[]>(
    () => NAV_LINKS.map((link) => ({ key: link.key, label: link.label, href: link.href })),
    []
  );

  const activeIndex = useMemo(
    () => NAV_LINKS.findIndex((link) => link.key === activeKey),
    [activeKey]
  );

  const handleSegmentSelect = useCallback(
    (_index: number, item: GlassSegmentItem, event?: MouseEvent<HTMLElement>) => {
      lockScrollSpy();
      if (item.href) {
        scrollToSectionIfSameHash(event, item.href);
      }
      setActiveKey(item.key);
    },
    [lockScrollSpy]
  );

  const handleSegmentHover = useCallback((item: GlassSegmentItem) => {
    if (item.href) prefetchRoute(item.href);
  }, []);

  const displayFirstName = (
    profile?.displayName ||
    user?.displayName ||
    user?.email?.split('@')[0] ||
    'Profile'
  )
    .trim()
    .split(/\s+/)[0];

  return (
    <div
      ref={containerRef}
      className="sticky top-[max(14px,env(safe-area-inset-top))] sm:top-[22px] z-50 flex w-full justify-center pl-[60px] pr-[60px] sm:pl-[84px] sm:pr-[84px] lg:px-[88px] xl:px-4 pointer-events-none"
    >
      <header
        data-scrolled={scrolled ? 'true' : 'false'}
        className="pointer-events-auto liquid-glass-nav w-fit max-w-full h-[48px] sm:h-[52px] rounded-full pl-3 pr-1 sm:pl-5 sm:pr-2 flex items-center gap-1.5 sm:gap-3 lg:gap-3.5 xl:gap-4 overflow-hidden"
      >
        <a
          href="#home"
          onClick={(e) => {
            lockScrollSpy();
            scrollToSectionIfSameHash(e, '#home');
            closeMenu();
            setActiveKey('home');
          }}
          aria-label="ByeFee Home"
          className="inline-flex items-center whitespace-nowrap shrink-0 transition-opacity duration-150 hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black rounded-sm py-0.5"
        >
          <ByeFeeLogo className="h-[18px] sm:h-[20px]" />
        </a>

        <div className="hidden lg:flex items-center shrink-0">
          <GlassSegments
            items={segmentItems}
            activeIndex={activeIndex}
            onSelect={handleSegmentSelect}
            onItemEnter={handleSegmentHover}
            ariaLabel="Primary navigation"
            variant="nav"
            asNav
            size="sm"
          />
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <PWAInstallButton variant="nav" />

          <ButtonWithIcon
            href={user ? '#/profile' : '#/auth'}
            label={user ? displayFirstName : 'Login'}
            onMouseEnter={() => prefetchRoute(user ? '#/profile' : '#/auth')}
            onFocus={() => prefetchRoute(user ? '#/profile' : '#/auth')}
            size="sm"
            icon="arrow"
            className="max-w-[96px] sm:max-w-[144px]"
          />

          <button
            ref={menuBtnRef}
            type="button"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            onClick={() => (menuOpen ? closeMenu() : openMenu())}
            className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-full text-black hover:bg-black/[0.06] active:scale-90 transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
          >
            {menuOpen ? (
              <X className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Menu className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {menuRendered && (
        <nav
          aria-label="Mobile navigation"
          className={`${menuClosing ? 'exit-fade' : 'wallet-fade'} pointer-events-auto lg:hidden fixed top-[calc(max(14px,env(safe-area-inset-top))+58px)] sm:top-[84px] left-3 right-3 sm:left-1/2 sm:-translate-x-1/2 sm:right-auto sm:w-[280px] apple-glass-card rounded-[22px] p-2 z-50`}
        >
          <div className="flex flex-col gap-0.5 rounded-[16px] bg-black/[0.04] p-1">
            {NAV_LINKS.map((link) => {
              const isActive = link.key === activeKey;
              return (
                <a
                  key={link.key}
                  href={link.href}
                  aria-current={isActive ? 'page' : undefined}
                  onMouseEnter={() => prefetchRoute(link.href)}
                  onFocus={() => prefetchRoute(link.href)}
                  onClick={(e) => {
                    lockScrollSpy();
                    scrollToSectionIfSameHash(e, link.href);
                    setActiveKey(link.key);
                    closeMenu();
                  }}
                  className={`px-3.5 py-2.5 rounded-[12px] text-[14.5px] font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
                    isActive
                      ? 'bg-white text-black shadow-[0_1px_4px_rgba(0,0,0,0.1),0_0_0_0.5px_rgba(0,0,0,0.07)]'
                      : 'text-black/65 hover:text-black hover:bg-black/[0.04]'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
