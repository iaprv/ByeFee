import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[90] inline-flex items-center gap-1.5 sm:gap-2 rounded-full bg-black text-white px-3 sm:px-4 py-1.5 sm:py-2 text-[11.5px] sm:text-[13px] font-medium shadow-lg max-w-[calc(100vw-110px)] whitespace-nowrap"
    >
      <WifiOff className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">You’re offline. Showing cached pages.</span>
    </div>
  );
}
