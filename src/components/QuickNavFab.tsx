import { BookOpen, HelpCircle, Home, LayoutDashboard } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { NAV_EVENT, navigateTo } from '../lib/router';
import { GlassActionMenu, type GlassActionMenuItem } from './GlassActionMenu';

function resolveCurrentPage(): 'home' | 'dashboard' | 'guides' | 'faq' | 'other' {
  if (typeof window === 'undefined') return 'home';
  const hash = window.location.hash || '';
  const path = window.location.pathname || '';
  if (
    hash.startsWith('#/dashboard') ||
    hash.startsWith('#/sub/') ||
    path.startsWith('/dashboard') ||
    path.startsWith('/sub/')
  ) {
    return 'dashboard';
  }
  if (hash.startsWith('#/guides') || path.startsWith('/guides')) return 'guides';
  if (hash.startsWith('#/faq') || hash === '#faq' || path.startsWith('/faq')) return 'faq';
  if (!path || path === '/' || path === '/index.html') return 'home';
  return 'other';
}

export function QuickNavFab() {
  const [current, setCurrent] = useState<'home' | 'dashboard' | 'guides' | 'faq' | 'other'>(() =>
    resolveCurrentPage()
  );

  useEffect(() => {
    const sync = () => setCurrent(resolveCurrentPage());
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    window.addEventListener(NAV_EVENT, sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
      window.removeEventListener(NAV_EVENT, sync);
    };
  }, []);

  const items = useMemo<GlassActionMenuItem[]>(
    () => [
      {
        id: 'home',
        label: 'Home',
        icon: Home,
        active: current === 'home',
        onSelect: () => navigateTo('/'),
      },
      {
        id: 'dashboard',
        label: 'Dashboard',
        icon: LayoutDashboard,
        active: current === 'dashboard',
        onSelect: () => navigateTo('/dashboard'),
      },
      {
        id: 'guides',
        label: 'Guides',
        icon: BookOpen,
        active: current === 'guides',
        onSelect: () => navigateTo('/guides'),
      },
      {
        id: 'faq',
        label: 'FAQ',
        icon: HelpCircle,
        active: current === 'faq',
        onSelect: () => navigateTo('/faq'),
      },
    ],
    [current]
  );

  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return (
    <div className="fixed bottom-[calc(max(12px,env(safe-area-inset-bottom))+2px)] right-3 sm:bottom-6 sm:right-6 z-[70]">
      <GlassActionMenu items={items} arrangement="arc" triggerSize={isMobile ? 46 : 56} itemSize={isMobile ? 44 : 48} />
    </div>
  );
}
