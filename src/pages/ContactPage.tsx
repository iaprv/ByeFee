import { Check, Copy, Instagram, Linkedin, Mail } from 'lucide-react';
import { useState } from 'react';
import { AppShell } from '../components/AppShell';

const SUPPORT_EMAIL = 'byefee.in@gmail.com';
const CARD = 'liquid-glass-card rounded-[20px] p-5 sm:p-8';
const BTN_PRIMARY =
  'liquid-glass-cta inline-flex items-center justify-center gap-2 rounded-[14px] px-5 py-3 text-[15px] font-medium text-white cursor-pointer';
const BTN_SUBTLE =
  'liquid-glass-btn-subtle inline-flex items-center justify-center gap-2 rounded-[14px] px-5 py-3 text-[15px] font-medium text-black cursor-pointer';

export function ContactPage() {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <AppShell
      title="Contact ByeFee"
      intro="Questions, feedback, privacy concerns, or billing help? Reach our team directly by email — no login needed."
    >
      <div className="grid md:grid-cols-2 gap-6">
        <div className={CARD}>
          <p className="text-[12px] uppercase tracking-[0.06em] font-semibold text-black mb-2">
            Support email
          </p>
          <h2 className="font-display font-bold text-[clamp(1.05rem,5vw,1.5rem)] leading-[1.2] tracking-[-0.02em] text-black whitespace-nowrap mb-3">
            {SUPPORT_EMAIL}
          </h2>
          <p className="text-[14.5px] leading-[1.6] text-black mb-6">
            Send us a note about a bug, a missing cancel guide, a feature request, or anything about your account and privacy.
          </p>

          <div className="flex flex-wrap gap-3">
            <a href={`mailto:${SUPPORT_EMAIL}`} className={BTN_PRIMARY}>
              <Mail className="w-4 h-4" aria-hidden="true" />
              <span>Email us</span>
            </a>
            <button type="button" onClick={() => void handleCopy()} className={BTN_SUBTLE}>
              {copied ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>Copy email</span>
                </>
              )}
            </button>
          </div>
          {copied && (
            <p role="status" className="text-[12px] text-black mt-3">
              Copied {SUPPORT_EMAIL} to your clipboard.
            </p>
          )}

          <div className="mt-6 pt-5 border-t border-black/[0.1]">
            <p className="text-[12px] uppercase tracking-[0.06em] font-semibold text-black mb-2.5">
              Connect with the creator
            </p>
            <div className="flex flex-wrap gap-2.5">
              <a
                href="https://www.instagram.com/iaprv/"
                target="_blank"
                rel="noopener noreferrer"
                className="liquid-glass-btn-subtle inline-flex items-center gap-2 rounded-[12px] px-4 py-2.5 text-[14px] font-medium text-black"
              >
                <Instagram className="w-4 h-4" aria-hidden="true" />
                <span>@iaprv</span>
              </a>
              <a
                href="https://www.linkedin.com/in/iaprv"
                target="_blank"
                rel="noopener noreferrer"
                className="liquid-glass-btn-subtle inline-flex items-center gap-2 rounded-[12px] px-4 py-2.5 text-[14px] font-medium text-black"
              >
                <Linkedin className="w-4 h-4" aria-hidden="true" />
                <span>www.linkedin.com/in/iaprv</span>
              </a>
            </div>
          </div>
        </div>

        <div className={`${CARD} space-y-5`}>
          <div>
            <h2 className="font-display font-bold text-[20px] text-black mb-1">
              Keep your details safe
            </h2>
            <p className="text-[14.5px] leading-[1.6] text-black">
              Never email bank passwords, UPI PINs, OTPs, or full card numbers. ByeFee will never ask for them.
            </p>
          </div>

          <div className="pt-4 border-t border-black/[0.1]">
            <h3 className="font-display font-bold text-[17px] text-black mb-2">
              Quick links
            </h3>
            <ul className="space-y-2 text-[14px] font-medium text-black">
              <li>
                <a href="/help" className="apple-link">
                  Help and complaints
                </a>
              </li>
              <li>
                <a href="/report-bug" className="apple-link">
                  Report a bug or glitch
                </a>
              </li>
              <li>
                <a href="/guides" className="apple-link">
                  Cancellation guides
                </a>
              </li>
              <li>
                <a href="/privacy" className="apple-link">
                  Privacy and security
                </a>
              </li>
              <li>
                <a href="/dashboard" className="apple-link">
                  Open dashboard
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
