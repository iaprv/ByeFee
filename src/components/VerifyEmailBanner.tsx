import { MailCheck, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export function VerifyEmailBanner() {
  const { user, sendVerification, reloadAuthUser } = useAuth();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  if (!user || user.emailVerified) return null;

  const handleResend = async () => {
    setBusy(true);
    setStatus('');
    try {
      await sendVerification();
      setStatus('Verification email sent. Check your inbox and spam folder.');
    } catch {
      setStatus('Please wait a moment before requesting another verification email.');
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    setBusy(true);
    setStatus('');
    try {
      const ok = await reloadAuthUser();
      if (!ok) {
        setStatus('Not verified yet. Open the link in your email, then click refresh.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="liquid-glass-card rounded-[20px] px-5 py-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <MailCheck className="w-5 h-5 text-black shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="text-[14px] font-semibold text-black">
            Verify your email to save changes
          </p>
          <p className="text-[13px] text-black mt-0.5">
            We sent a confirmation link to <span className="font-medium text-black">{user.email}</span>.
            {status ? ` ${status}` : ''}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          disabled={busy}
          onClick={handleResend}
          className="liquid-glass-btn-subtle rounded-[10px] px-3.5 py-2 text-[13px] font-medium cursor-pointer disabled:opacity-50"
        >
          Resend link
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={handleRefresh}
          className="liquid-glass-cta inline-flex items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-[13px] font-medium text-white cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>I verified</span>
        </button>
      </div>
    </div>
  );
}
