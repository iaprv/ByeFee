import { Download, Share, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'nav' | 'card';
}

export function PWAInstallButton({ variant = 'card' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!showIOSGuide) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIOSGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showIOSGuide]);

  if (isInstalled || (!isInstallable && !isIOS)) {
    return null;
  }

  const handleClick = async () => {
    if (isIOS) {
      setShowIOSGuide(true);
      return;
    }
    await promptInstall();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        aria-label="Install ByeFee app"
        className={
          variant === 'nav'
            ? 'inline-flex items-center gap-1.5 rounded-full px-2 sm:px-3 py-1.5 text-[12.5px] font-medium text-black border border-black/15 hover:bg-black/[0.055] active:scale-[0.96] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black'
            : 'liquid-glass-btn-subtle inline-flex items-center justify-center gap-2 rounded-[12px] px-4 py-2.5 text-[14px] font-medium text-black cursor-pointer'
        }
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span className={variant === 'nav' ? 'hidden sm:inline' : ''}>
          {variant === 'nav' ? 'Install' : 'Install ByeFee app'}
        </span>
      </button>

      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-ios-title"
          className="backdrop-scrim fixed inset-0 z-[100] flex items-center justify-center p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-[20px] bg-white border border-black/15 p-6 text-black shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 id="pwa-ios-title" className="font-display font-bold text-[20px] text-black">
                Install ByeFee
              </h2>
              <button
                type="button"
                aria-label="Close install instructions"
                onClick={() => setShowIOSGuide(false)}
                className="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-black/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-[14px] text-black">
              Add ByeFee to your home screen for quick access:
            </p>
            <ol className="list-decimal pl-5 space-y-2 text-[14px] text-black">
              <li>
                Tap the <Share className="inline w-4 h-4 align-text-bottom mx-0.5" aria-hidden="true" />{' '}
                <strong>Share</strong> button in Safari.
              </li>
              <li>
                Scroll down and choose <strong>Add to Home Screen</strong>.
              </li>
              <li>
                Tap <strong>Add</strong> in the top-right corner.
              </li>
            </ol>
            <p className="rounded-[12px] border border-black/15 bg-neutral-50 px-3.5 py-2.5 text-[12.5px] leading-[1.45] text-black">
              <strong>Using iPhone or iPad without signing in?</strong> Installing ByeFee to your Home Screen or exporting a JSON backup in Profile helps protect your locally saved data from Safari storage cleanup.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="liquid-glass-cta w-full rounded-[12px] py-2.5 text-[14px] font-medium text-white cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
