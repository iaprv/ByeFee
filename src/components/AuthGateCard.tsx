import { ArrowRight, Lock } from 'lucide-react';

interface AuthGateCardProps {
  title?: string;
  description?: string;
  onNavigate?: (path: string) => void;
}

export function AuthGateCard({
  title = 'Sign in to access your ByeFee account',
  description = 'Your subscriptions, free trials, cancel-by dates, and reminder preferences sync privately across devices.',
  onNavigate,
}: AuthGateCardProps) {
  const handleGo = () => {
    try {
      const current = window.location.hash;
      if (current.startsWith('#/') && !current.startsWith('#/auth')) {
        sessionStorage.setItem('byefee-return-to', current.slice(1));
      }
    } catch {
      // Ignore storage errors
    }
    if (onNavigate) {
      onNavigate('/auth');
    } else {
      window.location.hash = '#/auth';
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
      <button
        type="button"
        onClick={handleGo}
        className="liquid-glass-cta inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-[15px] font-medium text-white cursor-pointer"
      >
        <span>Login / Register</span>
        <ArrowRight className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}
