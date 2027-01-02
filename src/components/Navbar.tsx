import { LayoutDashboard, LogOut, Menu, User, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import LinkButton from '@/components/ui/link-button';
import { useAuth } from '../context/AuthContext';
import { prefetchRoute } from '../lib/routePrefetch';
import { NAV_EVENT, navigateTo } from '../lib/router';
import { ByeFeeLogo } from './ByeFeeLogo';
import { GlassSegments, type GlassSegmentItem } from './GlassSegments';
import { PWAInstallButton } from './PWAInstallButton';

const NAV_LINKS: GlassSegmentItem[] = [
  { key: 'home', label: 'Home', href: '/' },
  { key: 'dashboard', label: 'Dashboard', href: '/dashboard' },
  { key: 'guides', label: 'Guides', href: '/guides' },
  { key: 'faq', label: 'FAQ', href: '/faq' },
  { key: 'pricing', label: 'Pricing', href: '/pricing' },
  { key: 'about', label: 'About', href: '/about' },
];

function resolveActiveNavIndex(): number {
  if (typeof window === 'undefined') return -1;
  const hash = window.location.hash || '';
  const path = window.location.pathname || '';
  if (hash && hash !== '#') {
    if (hash === '#/' || hash === '#/home' || hash === '#home') {
      return 0;
    }
    if (
      hash.startsWith('#/dashboard') ||
      hash.startsWith('#/calendar') ||
      hash === '#calendar' ||
      hash.startsWith('#/sub/')
    ) {
      return 1;
    }
    if (hash.startsWith('#/guides')) return 2;
    if (hash.startsWith('#/faq') || hash === '#faq') return 3;
    if (hash === '#pricing' || hash.startsWith('#/pricing')) return 4;
    if (hash.startsWith('#/about')) return 5;
    return -1;
  }
  if (!path || path === '/' || path === '/index.html' || path === '/home') return 0;
  if (
    path.startsWith('/dashboard') ||
    path.startsWith('/calendar') ||
    path.startsWith('/sub/')
  ) {
    return 1;
  }
  if (path.startsWith('/guides')) return 2;
  if (path.startsWith('/how-it-works') || path.startsWith('/faq')) return 3;
  if (path.startsWith('/pricing')) return 4;
  if (path.startsWith('/about')) return 5;
  return -1;
}

export function Navbar() {
  const { user, profile, signOut } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [activeNavIdx, setActiveNavIdx] = useState<number>(() => resolveActiveNavIndex());
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const profileTriggerRef = useRef<HTMLDivElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  const displayName =
    profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Account';
  const displayFirstName = displayName.split(' ')[0];

  useEffect(() => {
    let rafId: number | null = null;
    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        setScrolled(window.scrollY > 14);
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    const syncRoute = () => {
      setActiveNavIdx(resolveActiveNavIndex());
      setMenuOpen(false);
      setProfileOpen(false);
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
    if (!menuOpen && !profileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setProfileOpen(false);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!profileOpen) return;
      const target = e.target as Node;
      if (
        !profileTriggerRef.current?.contains(target) &&
        !profileMenuRef.current?.contains(target)
      ) {
        setProfileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [menuOpen, profileOpen]);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      setProfileOpen(false);
      navigateTo('/');
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="sticky top-[max(10px,env(safe-area-inset-top))] sm:top-[20px] z-50 w-full pl-[46px] pr-[46px] sm:pl-[82px] sm:pr-[82px] lg:pl-[92px] lg:pr-[92px] pointer-events-none">
      <div className="w-fit max-w-full mx-auto relative pointer-events-auto">
        <header
          data-scrolled={scrolled ? 'true' : 'false'}
          className="liquid-glass-nav w-fit max-w-full h-[36px] sm:h-[46px] rounded-full pl-2.5 pr-1 sm:pl-4 sm:pr-1.5 flex items-center gap-1.5 sm:gap-3"
        >
          <a
            href="/"
            onClick={() => {
              setActiveNavIdx(0);
              setMenuOpen(false);
              setProfileOpen(false);
            }}
            aria-label="ByeFee Home"
            className="inline-flex items-center shrink-0 py-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black rounded-sm"
          >
            <ByeFeeLogo className="h-[13.5px] sm:h-[19px]" />
          </a>

          <div className="hidden lg:flex items-center min-w-0">
            <GlassSegments
              asNav
              variant="nav"
              ariaLabel="Primary navigation"
              items={NAV_LINKS}
              activeIndex={activeNavIdx}
              onSelect={(idx) => setActiveNavIdx(idx)}
              onItemEnter={(item) => {
                if (item.href) prefetchRoute(item.href);
              }}
            />
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <span className="hidden sm:inline-flex">
              <PWAInstallButton variant="nav" />
            </span>

            {user ? (
              <div ref={profileTriggerRef} className="relative">
                <button
                  type="button"
                  aria-label={`Account menu (${displayFirstName})`}
                  aria-expanded={profileOpen}
                  aria-haspopup="menu"
                  onClick={() => {
                    setMenuOpen(false);
                    setProfileOpen((prev) => !prev);
                  }}
                  className="liquid-glass-cta inline-flex items-center justify-center rounded-full min-h-0 h-[26px] sm:h-[32px] px-2 sm:px-3.5 max-w-[78px] sm:max-w-[140px] gap-1 sm:gap-1.5 text-[10.5px] sm:text-[12px] font-medium text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black whitespace-nowrap"
                >
                  <User className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{displayFirstName}</span>
                </button>
              </div>
            ) : (
              <LinkButton
                href="/auth"
                btnText="Login"
                mobileText="Login"
                aria-label="Log in to ByeFee"
                textColor="currentColor"
                hoverColor="currentColor"
                clickedColor="currentColor"
                compact={false}
                liquidGlass
                onMouseEnter={() => prefetchRoute('/auth')}
                onFocus={() => prefetchRoute('/auth')}
                iconClassName="size-2.5 sm:size-3 shrink-0"
                className="inline-flex items-center justify-center rounded-full min-h-0 h-[26px] sm:h-[32px] px-2 sm:px-3.5 max-w-[72px] sm:max-w-none overflow-hidden gap-1 sm:gap-1.5 text-[10.5px] sm:text-[12px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black whitespace-nowrap"
              />
            )}

            <button
              type="button"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              onClick={() => {
                setProfileOpen(false);
                setMenuOpen((prev) => !prev);
              }}
              className="lg:hidden inline-flex items-center justify-center w-[26px] h-[26px] sm:w-8 sm:h-8 rounded-full border border-black/15 text-black hover:bg-black/[0.06] cursor-pointer transition-colors shrink-0"
            >
              {menuOpen ? <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" /> : <Menu className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />}
            </button>
          </div>
        </header>

        {user && profileOpen && (
          <div
            ref={profileMenuRef}
            role="menu"
            aria-label="Account menu"
            className="absolute right-0 top-[calc(100%+8px)] sm:top-[calc(100%+10px)] w-[min(212px,calc(100vw-24px))] sm:w-[232px] rounded-[16px] sm:rounded-[18px] nav-popover-surface p-1.5 sm:p-2 z-50"
          >
            <div className="px-2.5 sm:px-3 py-1.5 sm:py-2 border-b border-black/10 mb-1 min-w-0">
              <p className="text-[12.5px] sm:text-[13px] font-semibold text-black truncate">
                {displayName}
              </p>
              {user.email && (
                <p className="text-[10.5px] sm:text-[11.5px] text-black/65 truncate mt-0.5">
                  {user.email}
                </p>
              )}
            </div>
            <a
              href="/dashboard"
              role="menuitem"
              onClick={() => setProfileOpen(false)}
              onMouseEnter={() => prefetchRoute('/dashboard')}
              className="flex items-center gap-2 rounded-[10px] px-2.5 sm:px-3 py-1.5 sm:py-2 text-[12.5px] sm:text-[13.5px] font-medium text-black hover:bg-black/[0.06] transition-colors"
            >
              <LayoutDashboard className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
              <span>Dashboard</span>
            </a>
            <button
              type="button"
              role="menuitem"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
              className="w-full flex items-center gap-2 rounded-[10px] px-2.5 sm:px-3 py-1.5 sm:py-2 text-[12.5px] sm:text-[13.5px] font-medium text-[#ef4444] hover:bg-[#ef4444]/[0.1] transition-colors cursor-pointer disabled:opacity-60"
            >
              <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
              <span>{signingOut ? 'Signing out…' : 'Sign out'}</span>
            </button>
          </div>
        )}

        {menuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="lg:hidden absolute left-1/2 -translate-x-1/2 top-[calc(100%+8px)] w-[min(210px,78vw)] rounded-[18px] nav-popover-surface p-2 z-50"
          >
            <ul className="space-y-0.5">
              {NAV_LINKS.map((item, idx) => {
                const isActive = idx === activeNavIdx;
                return (
                  <li key={item.key}>
                    <a
                      href={item.href}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => {
                        setActiveNavIdx(idx);
                        setMenuOpen(false);
                      }}
                      className={`block rounded-[10px] px-3 py-2 text-[13px] font-medium transition-colors ${
                        isActive ? 'bg-black text-white' : 'text-black hover:bg-black/[0.06]'
                      }`}
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
            <div className="sm:hidden mt-1.5 pt-1.5 border-t border-black/10 empty:hidden">
              <PWAInstallButton variant="card" />
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}
