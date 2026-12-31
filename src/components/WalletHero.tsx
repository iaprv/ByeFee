import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import type { WalletController, WalletSelectedApp } from '../lib/wallet3d';
import { ButtonWithIcon } from '@/components/ui/button-witn-icon';

interface WalletHeroProps {
  onAdd: (name?: string) => void;
}

export function WalletHero({ onAdd }: WalletHeroProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const ctrlRef = useRef<WalletController | null>(null);
  const onAddRef = useRef(onAdd);
  onAddRef.current = onAdd;

  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [isOpen, setIsOpen] = useState(false);
  const [selected, setSelected] = useState<WalletSelectedApp | null>(null);
  const [, setExpanded] = useState(false);

  const { subscriptions } = useAuth();
  const activeNames = useMemo(
    () =>
      subscriptions
        .filter((s) => !s.cancelledOn && s.status !== 'cancelled')
        .map((s) => s.name),
    [subscriptions]
  );

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    let cancelled = false;
    let started = false;
    let idleId: number | null = null;
    let timerId: number | null = null;
    let observer: IntersectionObserver | null = null;

    const cleanupTriggers = () => {
      observer?.disconnect();
      observer = null;
      if (idleId !== null && 'cancelIdleCallback' in window && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
        idleId = null;
      }
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
      el.removeEventListener('pointerenter', loadNow);
      el.removeEventListener('pointerdown', loadNow);
      el.removeEventListener('touchstart', loadNow);
      el.removeEventListener('focus', loadNow);
      window.removeEventListener('load', scheduleWhenVisible);
    };

    const loadNow = () => {
      if (cancelled || started) return;
      started = true;
      cleanupTriggers();
      import('../lib/wallet3d')
        .then(({ mountWallet }) => {
          if (cancelled || !hostRef.current) return;
          const ctrl = mountWallet(hostRef.current, {
            onOpenChange: setIsOpen,
            onSelect: setSelected,
            onExpandChange: setExpanded,
            onAdd: (name) => onAddRef.current(name),
          });
          ctrlRef.current = ctrl;
          setStatus('ready');
        })
        .catch((err) => {
          console.warn('3D wallet could not start', err);
          if (!cancelled) setStatus('failed');
        });
    };

    let isVisible = !('IntersectionObserver' in window);

    const scheduleWhenVisible = () => {
      if (cancelled || started || !isVisible) return;
      if (document.readyState !== 'complete') {
        window.addEventListener('load', scheduleWhenVisible, { once: true });
        return;
      }
      if ('requestIdleCallback' in window && typeof window.requestIdleCallback === 'function') {
        idleId = window.requestIdleCallback(loadNow, { timeout: 1200 });
      } else {
        timerId = window.setTimeout(loadNow, 180);
      }
    };

    el.addEventListener('pointerenter', loadNow, { passive: true, once: true });
    el.addEventListener('pointerdown', loadNow, { passive: true, once: true });
    el.addEventListener('touchstart', loadNow, { passive: true, once: true });
    el.addEventListener('focus', loadNow, { once: true });

    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            isVisible = true;
            observer?.disconnect();
            observer = null;
            scheduleWhenVisible();
          }
        },
        { rootMargin: '120px' }
      );
      observer.observe(el);
    } else {
      scheduleWhenVisible();
    }

    return () => {
      cancelled = true;
      cleanupTriggers();
      ctrlRef.current?.dispose();
      ctrlRef.current = null;
    };
  }, []);

  const namesKey = activeNames.join('|');
  useEffect(() => {
    if (status === 'ready') {
      ctrlRef.current?.setUserApps(activeNames);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, namesKey]);

  useEffect(() => {
    if (!isOpen) return;
    document.documentElement.dataset.wallet = 'open';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
        e.preventDefault();
        ctrlRef.current?.clear();
        ctrlRef.current?.toggle();
        hostRef.current?.focus({ preventScroll: true });
      }
    };
    let closedByLink = false;
    const onDocumentClick = (e: MouseEvent) => {
      if (closedByLink) return;
      const target = e.target as Element | null;
      if (target?.closest('a[href^="#"]')) {
        closedByLink = true;
        ctrlRef.current?.clear();
        ctrlRef.current?.toggle();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('click', onDocumentClick, true);
    return () => {
      delete document.documentElement.dataset.wallet;
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('click', onDocumentClick, true);
    };
  }, [isOpen]);

  const alreadyTracked = Boolean(
    selected && activeNames.some((n) => n.toLowerCase() === selected.name.toLowerCase())
  );

  const closeWallet = () => {
    ctrlRef.current?.clear();
    if (isOpen) {
      ctrlRef.current?.toggle();
    }
    hostRef.current?.focus({ preventScroll: true });
  };

  return (
    <div className="relative w-full h-[320px] sm:h-[460px] lg:h-[540px] xl:h-[580px]">
      <div
        ref={hostRef}
        tabIndex={0}
        role="group"
        aria-label="Interactive 3D wallet. Press Enter or Space to open or close it."
        className="peer relative w-full h-full rounded-[24px] outline-none focus:outline-none focus-visible:outline-none"
      />

      {!isOpen && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 opacity-0 peer-focus-visible:opacity-100 transition-opacity duration-150 inline-flex items-center rounded-full bg-white/95 border border-black/80 px-3 py-1 text-[11px] font-medium text-black shadow-sm whitespace-nowrap ring-2 ring-black ring-offset-2 ring-offset-white"
        >
          Press Enter to open
        </span>
      )}

      {isOpen && (
        <button
          type="button"
          onClick={closeWallet}
          aria-label="Close wallet"
          className={`wallet-fade liquid-glass-btn-subtle pointer-events-auto fixed left-1/2 -translate-x-1/2 z-[65] inline-flex items-center justify-center gap-2 min-h-[44px] rounded-full border-black/35 px-5 py-2.5 text-[14px] font-semibold text-black shadow-[0_8px_24px_-12px_rgba(0,0,0,0.3)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
            selected
              ? 'top-[calc(max(14px,env(safe-area-inset-top))+64px)] sm:top-auto sm:bottom-[max(20px,env(safe-area-inset-bottom))]'
              : 'bottom-[max(20px,env(safe-area-inset-bottom))]'
          }`}
        >
          <X className="w-4 h-4" aria-hidden="true" />
          <span>Close wallet</span>
        </button>
      )}

      {status === 'failed' && (
        <p
          role="status"
          className="absolute inset-0 flex items-center justify-center text-[13px] text-black pointer-events-none px-6 text-center"
        >
          The 3D wallet could not load. Use “Get Started Now” to add an app.
        </p>
      )}

      {selected && (
        <div className="wallet-fade fixed bottom-[max(16px,env(safe-area-inset-bottom))] left-3 right-3 sm:bottom-auto sm:left-auto sm:right-5 sm:top-24 z-[70] sm:w-[248px] apple-glass-card rounded-[20px] p-4">
          <div className="flex items-center gap-2.5">
            <span
              className="w-3 h-3 rounded-[4px] shrink-0 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)] transition-transform duration-300"
              style={{ background: selected.color }}
            />
            <span className="font-semibold text-[15px] tracking-[-0.015em] text-black truncate">
              {selected.name}
            </span>
            <button
              type="button"
              aria-label="Close app details"
              onClick={() => ctrlRef.current?.clear()}
              className="ml-auto p-1.5 rounded-full text-black/70 hover:text-black hover:bg-black/[0.06] transition-all duration-200 active:scale-90 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center justify-between my-2 text-[12px] text-black tabular-nums">
            <button
              type="button"
              aria-label="Previous app"
              onClick={() => ctrlRef.current?.prev()}
              className="p-1 rounded-full hover:bg-neutral-100 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <span>
              {selected.position} of {selected.total}
            </span>
            <button
              type="button"
              aria-label="Next app"
              onClick={() => ctrlRef.current?.next()}
              className="p-1 rounded-full hover:bg-neutral-100 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {alreadyTracked ? (
            <a
              href="#/dashboard"
              className="liquid-glass-btn-subtle inline-flex items-center justify-center gap-2 rounded-[12px] px-4 py-2.5 text-[14px] font-medium w-full cursor-pointer"
            >
              View in dashboard
            </a>
          ) : (
            <ButtonWithIcon
              label="Add to dashboard"
              onClick={() => onAdd(selected.name)}
              size="md"
              icon="plus"
              fullWidth
            />
          )}
        </div>
      )}
    </div>
  );
}
