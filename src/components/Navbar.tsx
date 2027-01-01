import { Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import LinkButton from '@/components/ui/link-button';
import { useAuth } from '../context/AuthContext';
import { prefetchRoute } from '../lib/routePrefetch';
import { NAV_EVENT } from '../lib/router';
import { ByeFeeLogo } from './ByeFeeLogo';
import { GlassSegments, type GlassSegmentItem } from './GlassSegments';
import { PWAInstallButton } from './PWAInstallButton';

const NAV_LINKS: GlassSegmentItem[] = [
  { key: 'home', label: 'Home', href: '/' },
  { key: 'how', label: 'How it works', href: '/how-it-works' },
  { key: 'calendar', label: 'Calendar', href: '/calendar' },
  { key: 'pricing', label: 'Pricing', href: '/pricing' },
  { key: 'guides', label: 'Guides', href: '/guides' },
  { key: 'about', label: 'About', href: '/about' },
  { key: 'dashboard', label: 'Dashboard', href: '/dashboard' },
];

function resolveActiveNavIndex(): number {
  if (typeof window === 'undefined') return 0;
  const hash = window.location.hash || '';
  const path = window.location.pathname || '';
  if (hash && hash !== '#') {
    if (hash === '#home' || hash === '#/home') return 0;
    if (hash === '#company' || hash === '#features') return 1;
    if (hash === '#calendar' || hash.startsWith('#/calendar')) return 2;
    if (hash === '#pricing') return 3;
    if (hash.startsWith('#/guides')) return 4;
    if (hash.startsWith('#/about')) return 5;
    if (
      hash.startsWith('#/dashboard') ||
      hash.startsWith('#/sub/') ||
      hash.startsWith('#/reminders') ||
      hash.startsWith('#/profile')
    ) {
      return 6;
    }
    return -1;
  }
  if (!path || path === '/' || path === '/index.html') return 0;
  if (path.startsWith('/how-it-works')) return 1;
  if (path.startsWith('/calendar')) return 2;
  if (path.startsWith('/pricing')) return 3;
  if (path.startsWith('/guides')) return 4;
  if (path.startsWith('/about')) return 5;
  if (
    path.startsWith('/dashboard') ||
    path.startsWith('/sub/') ||
    path.startsWith('/reminders') ||
    path.startsWith('/profile')
  ) {
    return 6;
  }
  return -1;
}

export function Navbar() {
  const { user, profile } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [activeNavIdx, setActiveNavIdx] = useState<number>(() => resolveActiveNavIndex());
  const [menuOpen, setMenuOpen] = useState(false);

  const displayFirstName =
    (profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Account').split(
      ' '
    )[0];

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
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  return (
    <div className="sticky top-[max(12px,env(safe-area-inset-top))] sm:top-[20px] z-50 w-full px-3 sm:px-6 lg:px-10 pl-[62px] sm:pl-[86px] pr-[62px] sm:pr-[86px] pointer-events-none">
      <div className="w-fit max-w-full mx-auto relative pointer-events-auto">
        <header
          data-scrolled={scrolled ? 'true' : 'false'}
          className="liquid-glass-nav w-fit max-w-full h-[42px] sm:h-[46px] rounded-full pl-3.5 pr-1.5 sm:pl-4 sm:pr-1.5 flex items-center gap-2.5 sm:gap-3.5"
        >
          <a
            href="/"
            onClick={() => {
              setActiveNavIdx(0);
              setMenuOpen(false);
            }}
            aria-label="ByeFee Home"
            className="inline-flex items-center shrink-0 py-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black rounded-sm"
          >
            <ByeFeeLogo className="h-[17px] sm:h-[19px]" />
          </a>

          <div className="hidden lg:flex items-center min-w-0">
            <GlassSegments
              asNav
              variant="nav"
              sounds
              ariaLabel="Primary navigation"
              items={NAV_LINKS}
              activeIndex={activeNavIdx}
              onSelect={(idx) => setActiveNavIdx(idx)}
              onItemEnter={(item) => {
                if (item.href) prefetchRoute(item.href);
              }}
            />
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton variant="nav" />

            <LinkButton
              href={user ? '/dashboard' : '/auth'}
              btnText={user ? displayFirstName : 'Login'}
              mobileText={user ? displayFirstName : 'Login'}
              aria-label={user ? `Open dashboard (${displayFirstName})` : 'Log in to ByeFee'}
              textColor="currentColor"
              hoverColor="currentColor"
              clickedColor="currentColor"
              compact={false}
              liquidGlass
              onMouseEnter={() => prefetchRoute(user ? '/dashboard' : '/auth')}
              onFocus={() => prefetchRoute(user ? '/dashboard' : '/auth')}
              iconClassName="size-3.5 max-[1025px]:size-3.5 max-md:size-3.5"
              className="inline-flex items-center justify-center rounded-full px-3.5 h-8 text-[12px] sm:text-[12.5px] max-[1025px]:text-[12px] max-md:text-[12px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black whitespace-nowrap"
            />

            <button
              type="button"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-full border border-black/15 text-black hover:bg-black/[0.06] cursor-pointer transition-colors"
            >
              {menuOpen ? <X className="w-4 h-4" aria-hidden="true" /> : <Menu className="w-4 h-4" aria-hidden="true" />}
            </button>
          </div>
        </header>

        {menuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="lg:hidden absolute left-1/2 -translate-x-1/2 top-[calc(100%+8px)] w-[min(240px,82vw)] rounded-[22px] liquid-glass-card p-3 shadow-xl border border-black/12"
          >
            <ul className="space-y-1">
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
                      className={`block rounded-[12px] px-3.5 py-2.5 text-[15px] font-medium transition-colors ${
                        isActive ? 'bg-black text-white' : 'text-black hover:bg-black/[0.06]'
                      }`}
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
      </div>
    </div>
  );
}
