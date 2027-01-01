import { Bug, Check, Copy, Mail, Send } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { VerifyEmailBanner } from '../components/VerifyEmailBanner';
import { useAuth } from '../context/AuthContext';
import { navigateTo } from '../lib/router';
import type { SupportTicket } from '../types';

const SUPPORT_EMAIL = 'byefee.in@gmail.com';
const CARD = 'liquid-glass-card rounded-[20px] p-5 sm:p-8';
const BTN_PRIMARY =
  'liquid-glass-cta inline-flex items-center justify-center gap-2 rounded-[14px] px-5 py-3 text-[15px] font-medium text-white cursor-pointer disabled:opacity-60';
const BTN_SUBTLE =
  'liquid-glass-btn-subtle inline-flex items-center justify-center gap-2 rounded-[14px] px-5 py-3 text-[15px] font-medium text-black cursor-pointer disabled:opacity-60';
const INPUT_CLASS =
  'metallic-input mt-1.5 w-full rounded-[12px] px-4 py-2.5 text-[14px] font-normal';

const BUG_CATEGORIES = [
  'Visual glitch or layout issue',
  'Broken button or link',
  'Wrong date or calculation',
  'Calendar or reminder export',
  'Fill from screenshot',
  'Sign-in issue',
  '3D wallet issue',
  'Other bug',
] as const;

function getSafeDeviceInfo(): string {
  if (typeof window === 'undefined') return '';
  const width = window.innerWidth;
  const height = window.innerHeight;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  return `Screen: ${width}x${height} | Browser: ${ua.slice(0, 140)}`;
}

export function ReportBugPage() {
  const { user } = useAuth();
  const [category, setCategory] = useState<string>(BUG_CATEGORIES[0]);
  const [summary, setSummary] = useState('');
  const [pageLocation, setPageLocation] = useState('');
  const [details, setDetails] = useState('');
  const [steps, setSteps] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [includeDeviceInfo, setIncludeDeviceInfo] = useState(true);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [bugTickets, setBugTickets] = useState<SupportTicket[]>([]);

  useEffect(() => {
    setContactEmail(user?.email || '');
  }, [user]);

  useEffect(() => {
    if (!user) {
      setBugTickets([]);
      return;
    }
    void import('../lib/dataService')
      .then(({ listSupportTickets }) => listSupportTickets(user.uid))
      .then((items) => setBugTickets(items.filter((t) => t.subject.startsWith('[Bug]'))))
      .catch((err) => console.error('Could not load bug reports', err));
  }, [user]);

  const formattedReport = useMemo(() => {
    const lines = [
      `Category: ${category}`,
      `Summary: ${summary.trim() || '(not provided)'}`,
      `Page: ${pageLocation.trim() || '(not provided)'}`,
      '',
      'What happened:',
      details.trim() || '(not provided)',
    ];
    if (steps.trim()) {
      lines.push('', 'Steps to reproduce:', steps.trim());
    }
    if (contactEmail.trim()) {
      lines.push('', `Reply email: ${contactEmail.trim()}`);
    }
    if (includeDeviceInfo) {
      const info = getSafeDeviceInfo();
      if (info) lines.push('', info);
    }
    return lines.join('\n');
  }, [category, summary, pageLocation, details, steps, contactEmail, includeDeviceInfo]);

  const mailtoHref = useMemo(() => {
    const subject = `[Bug] ${summary.trim() || category}`.slice(0, 120);
    return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(formattedReport)}`;
  }, [category, summary, formattedReport]);

  const handleCopy = async () => {
    setErrorMsg('');
    try {
      await navigator.clipboard.writeText(formattedReport);
      setCopied(true);
      setStatusMsg('Copied bug report. You can paste it into an email to byefee.in@gmail.com.');
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
      setErrorMsg('Could not copy automatically. Please select and copy your details manually.');
    }
  };

  const handleSaveToLog = async (e: FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');

    const trimmedSummary = summary.trim();
    const trimmedDetails = details.trim();
    if (trimmedSummary.length < 3) {
      setErrorMsg('Please enter a short summary (at least 3 characters).');
      return;
    }
    if (trimmedDetails.length < 10) {
      setErrorMsg('Please describe what happened (at least 10 characters).');
      return;
    }

    if (!user) {
      navigateTo('/auth');
      return;
    }
    if (!user.emailVerified) {
      setErrorMsg('Please verify your email address before saving a report to your account.');
      return;
    }

    setSaving(true);
    try {
      // Reuse supportTickets with type 'help' and a [Bug] subject prefix so existing rules work cleanly.
      const safeSubject = `[Bug] ${trimmedSummary}`.slice(0, 120);
      const safeMessage = formattedReport.slice(0, 2000);
      const safeEmail = (contactEmail.trim() || user.email || 'user@byefee.app').slice(0, 160);

      const { createSupportTicket, listSupportTickets } = await import('../lib/dataService');
      await createSupportTicket(user.uid, {
        type: 'help',
        subject: safeSubject,
        message: safeMessage,
        contactEmail: safeEmail,
      });

      const updated = await listSupportTickets(user.uid);
      setBugTickets(updated.filter((t) => t.subject.startsWith('[Bug]')));
      setSummary('');
      setPageLocation('');
      setDetails('');
      setSteps('');
      setStatusMsg('Saved to your account log. You can also send it by email below so our team sees it right away.');
    } catch (err) {
      console.error(err);
      setErrorMsg('Could not save your bug report. You can still send it by email or copy it below.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Report a bug"
      intro="Spotted a glitch, broken button, wrong date, or layout issue? Share the details below — no login required to send an email."
    >
      <VerifyEmailBanner />

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSaveToLog} className={`${CARD} lg:col-span-7 space-y-4 text-[13px] font-medium text-black`}>
          <div className="flex items-center gap-2.5 pb-1">
            <Bug className="w-5 h-5 shrink-0 text-black" aria-hidden="true" />
            <h2 className="font-display font-bold text-[20px] tracking-[-0.02em] text-black">
              Tell us what went wrong
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block">
              Issue type
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={INPUT_CLASS}
              >
                {BUG_CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              Page or section (optional)
              <input
                type="text"
                maxLength={100}
                value={pageLocation}
                onChange={(e) => setPageLocation(e.target.value)}
                placeholder="e.g. Dashboard, Guides, 3D wallet"
                className={INPUT_CLASS}
              />
            </label>
          </div>

          <label className="block">
            Short summary
            <input
              type="text"
              required
              minLength={3}
              maxLength={110}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="e.g. Close button overlaps on small phone"
              className={INPUT_CLASS}
            />
          </label>

          <label className="block">
            What happened?
            <textarea
              required
              minLength={10}
              maxLength={1000}
              rows={4}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Describe what you saw and what you expected to happen. Never include passwords, OTPs, UPI PINs, or card numbers."
              className={INPUT_CLASS}
            />
          </label>

          <label className="block">
            Steps to reproduce (optional)
            <textarea
              maxLength={600}
              rows={3}
              value={steps}
              onChange={(e) => setSteps(e.target.value)}
              placeholder="1. Open... 2. Tap... 3. Issue appears"
              className={INPUT_CLASS}
            />
          </label>

          <label className="block">
            Reply email (optional)
            <input
              type="email"
              maxLength={160}
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="you@example.com"
              className={INPUT_CLASS}
            />
          </label>

          <label className="flex items-start gap-2.5 text-[13px] font-normal text-black pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={includeDeviceInfo}
              onChange={(e) => setIncludeDeviceInfo(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-black shrink-0"
            />
            <span>Include screen size and browser name to help reproduce the issue.</span>
          </label>

          <div className="flex flex-wrap gap-3 pt-2">
            <a href={mailtoHref} className={BTN_PRIMARY}>
              <Mail className="w-4 h-4" aria-hidden="true" />
              <span>Send via email</span>
            </a>

            <button
              type="button"
              onClick={() => void handleCopy()}
              className={BTN_SUBTLE}
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>Copy report</span>
                </>
              )}
            </button>

            {user && (
              <button type="submit" disabled={saving} className={BTN_SUBTLE}>
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>{saving ? 'Saving…' : 'Save to my log'}</span>
              </button>
            )}
          </div>

          {statusMsg && (
            <p role="status" className="text-[13px] font-medium text-black">
              {statusMsg}
            </p>
          )}
          {errorMsg && (
            <p role="alert" className="text-[13px] font-medium text-black border border-black/25 bg-white rounded-[12px] px-3.5 py-2.5">
              {errorMsg}
            </p>
          )}
        </form>

        <div className="lg:col-span-5 space-y-6">
          <div className={`${CARD} space-y-3`}>
            <h2 className="font-display font-bold text-[19px] text-black">
              Tips for a fast fix
            </h2>
            <ul className="list-disc pl-5 space-y-2 text-[14px] leading-[1.55] text-black">
              <li>Mention whether you were on a phone or desktop.</li>
              <li>Share the exact button or page name that misbehaved.</li>
              <li>Never include bank logins, UPI PINs, OTPs, or card numbers.</li>
            </ul>
            <p className="text-[13.5px] leading-[1.55] text-black pt-2 border-t border-black/[0.1]">
              Email directly anytime:{' '}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="font-semibold underline underline-offset-4 break-normal whitespace-nowrap"
              >
                {SUPPORT_EMAIL}
              </a>
            </p>
          </div>

          {user && (
            <div className={`${CARD} space-y-3`}>
              <h2 className="font-display font-bold text-[19px] text-black">
                Your saved bug reports
              </h2>
              {bugTickets.length === 0 ? (
                <p className="text-[14px] text-black">
                  No bug reports saved to your account log yet.
                </p>
              ) : (
                <ul className="divide-y divide-black/[0.1]">
                  {bugTickets.map((t) => (
                    <li key={t.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-[14px] text-black">
                          {t.subject.replace(/^\[Bug\]\s*/, '')}
                        </span>
                        <span className="text-[12px] uppercase tracking-[0.04em] font-semibold border border-black/25 px-1.5 py-0.5 rounded-[5px] text-black shrink-0">
                          {t.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-[13px] text-black whitespace-pre-line line-clamp-4">
                        {t.message}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className={`${CARD} space-y-2.5 text-[14px] font-medium text-black`}>
            <h3 className="font-display font-bold text-[17px] text-black">
              Other links
            </h3>
            <ul className="space-y-2">
              <li>
                <a href="/help" className="apple-link">
                  Help and FAQs
                </a>
              </li>
              <li>
                <a href="/contact" className="apple-link">
                  Contact ByeFee
                </a>
              </li>
              <li>
                <a href="/guides" className="apple-link">
                  Cancellation guides
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
