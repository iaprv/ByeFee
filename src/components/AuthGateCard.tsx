import { Lock } from 'lucide-react';
import LinkButton from '@/components/ui/link-button';
import { navigateTo } from '../lib/router';

interface AuthGateCardProps {
  title?: string;
  description?: string;
  onNavigate?: (path: string) => void;
}

export function AuthGateCard({
  title = 'Sign in to access your ByeFee account',
  description = 'Your subscriptions, free trials, cancel-by dates, and reminders stay private on all your devices.',
  onNavigate,
}: AuthGateCardProps) {
  const handleGo = () => {
    try {
      const path = window.location.pathname || '/';
      if (path.startsWith('/') && path !== '/' && !path.startsWith('/auth')) {
        sessionStorage.setItem('byefee-return-to', path);
      } else if (window.location.hash.startsWith('#/') && !window.location.hash.startsWith('#/auth')) {
        sessionStorage.setItem('byefee-return-to', window.location.hash.slice(1));
      }
    } catch {
      // Ignore storage errors
    }
    if (onNavigate) {
      onNavigate('/auth');
    } else {
      navigateTo('/auth');
    }
  };

  return (
    <div className="liquid-glass-card rounded-[20px] p-8 sm:p-10 text-center max-w-[540px]">
      <div className="mx-auto mb-5 w-12 h-12 rounded-[14px] bg-white border border-black text-black flex items-center justify-center">
        <Lock className="w-5 h-5" aria-hidden="true" />
      </div>
      <h2 className="font-display font-bold text-[26px] sm:text-[30px] leading-[1.1] tracking-[-0.025em] text-black mb-3 text-balance">
        {title}
      </h2>
      <p className="text-[15px] leading-[1.6] text-black max-w-[42ch] mx-auto mb-7">
        {description}
      </p>
      <LinkButton
        btnText="Login / Register"
        mobileText="Login / Register"
        textColor="currentColor"
        hoverColor="currentColor"
        clickedColor="currentColor"
        compact={false}
        disableNavigation
        liquidGlass
        onClick={handleGo}
        iconClassName="size-4 max-[1025px]:size-4 max-md:size-4"
        className="mx-auto inline-flex items-center justify-center rounded-full px-6 py-3 text-[15px] max-[1025px]:text-[15px] max-md:text-[15px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
      />
    </div>
  );
}
