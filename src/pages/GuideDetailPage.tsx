import { ArrowLeft, BadgeCheck, Bell, Check, Copy, ExternalLink } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import {
  findGuideBySlug,
  getStepsForMethod,
  GUIDE_DETAIL_METHODS,
  GuidePayMethod,
  MYUPI_NOTE,
  slugifyGuideName,
} from '../data/guides';
import { toggleLocalSubscriptionCancelled } from '../lib/localDataService';
import { goBack } from '../lib/router';
import {
  downloadIcsReminders,
  getPaymentRail,
  isSubCancelled,
  PAYMENT_RAIL_META,
} from '../types';

interface GuideDetailPageProps {
  slug: string;
  onAdd: (initialName?: string) => void;
}

const BTN_SUBTLE =
  'liquid-glass-btn-subtle min-h-[44px] inline-flex items-center justify-center gap-2 rounded-[12px] px-4 py-2.5 text-[14px] font-medium text-black cursor-pointer disabled:opacity-60 text-center';
const BTN_PRIMARY =
  'liquid-glass-cta min-h-[44px] inline-flex items-center justify-center gap-2 rounded-[12px] px-5 py-2.5 text-[14px] font-medium text-white cursor-pointer disabled:opacity-60 text-center';

function renderStepText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={idx} className="font-semibold text-black">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

const DEFAULT_COMPLAINT_MESSAGE = (appName: string) =>
  `Hello, I cancelled my ${appName} subscription on [date], but I was charged [amount] on [charge date] via [payment method / last 4 digits]. My account email is [your email]. I have attached a screenshot showing my cancellation. Please confirm the cancellation, stop future charges, and refund this charge if eligible.`;

export function GuideDetailPage({ slug, onAdd }: GuideDetailPageProps) {
  const guide = findGuideBySlug(slug);
  const { user, isLocalMode, profile, reminders, subscriptions, refreshUserData } = useAuth();

  // Match this guide to a subscription in the user's list, if present.
  const trackedSub = useMemo(() => {
    if (!guide) return undefined;
    return subscriptions.find((s) => {
      const subSlug = slugifyGuideName(s.name);
      return (
        subSlug === guide.slug ||
        subSlug.includes(guide.slug) ||
        guide.slug.includes(subSlug)
      );
    });
  }, [guide, subscriptions]);

  const initialMethod: GuidePayMethod = useMemo(() => {
    if (trackedSub) {
      const rail = getPaymentRail(trackedSub);
      if (GUIDE_DETAIL_METHODS.some((m) => m.key === rail)) return rail;
    }
    return 'Direct Billing';
  }, [trackedSub]);

  const [method, setMethod] = useState<GuidePayMethod>(initialMethod);
  const [copied, setCopied] = useState(false);
  const [busyCancel, setBusyCancel] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    setMethod(initialMethod);
  }, [initialMethod, slug]);

  useEffect(() => {
    document.title = guide
      ? `How to cancel ${guide.name} — ByeFee`
      : 'Guide Not Found — ByeFee';
  }, [guide]);

  if (!guide) {
    return (
      <AppShell
        title="Guide not found"
        intro="We don’t have a guide for that app yet. Browse all guides or use the general payment method steps."
      >
        <div className="flex flex-wrap gap-3">
          <a href="/guides" className={BTN_PRIMARY}>
            All guides
          </a>
          <a href="/" className={BTN_SUBTLE}>
            Home
          </a>
        </div>
      </AppShell>
    );
  }

  const steps = getStepsForMethod(guide, method);
  const railMeta = PAYMENT_RAIL_META[method];
  const methodNote = guide.methodNotes?.[method];
  const confirmationInfo = guide.checkItWorked?.[method];
  const complaintText =
    guide.stillCharged?.complaintMessage ?? DEFAULT_COMPLAINT_MESSAGE(guide.name);
  const isTrackedCancelled = trackedSub ? isSubCancelled(trackedSub) : false;

  const handleCopyComplaint = async () => {
    try {
      await navigator.clipboard.writeText(complaintText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setStatusMsg('Could not copy automatically. Please select and copy the message.');
    }
  };

  const handleSetReminder = () => {
    if (!trackedSub) {
      onAdd(guide.name);
      return;
    }
    const leadDays = reminders?.leadDays ?? [3, 1];
    const hinglish = Boolean(reminders?.hinglish);
    const currency = profile?.currency ?? 'INR';
    const ok = downloadIcsReminders([trackedSub], leadDays, hinglish, currency);
    setStatusMsg(
      ok
        ? `Downloaded calendar reminder for ${trackedSub.name}.`
        : `No upcoming payment date found for ${trackedSub.name}.`
    );
  };

  const handleToggleCancelled = async () => {
    if (!trackedSub) return;
    setBusyCancel(true);
    setStatusMsg('');
    try {
      if (isLocalMode || !user) {
        toggleLocalSubscriptionCancelled(
          trackedSub.id,
          !isTrackedCancelled,
          trackedSub.amount
        );
      } else {
        const { toggleSubscriptionCancelled } = await import('../lib/dataService');
        await toggleSubscriptionCancelled(
          user.uid,
          trackedSub.id,
          !isTrackedCancelled,
          trackedSub.amount
        );
      }
      await refreshUserData();
      setStatusMsg(
        !isTrackedCancelled
          ? `Marked ${trackedSub.name} as cancelled.`
          : `${trackedSub.name} is back on your list.`
      );
    } catch (err) {
      console.error(err);
      setStatusMsg('Could not update subscription status.');
    } finally {
      setBusyCancel(false);
    }
  };

  return (
    <AppShell
      title={`How to cancel ${guide.name}`}
      intro={
        guide.note ||
        (guide.verified
          ? 'Verified against official help documentation.'
          : 'Not yet checked.')
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => goBack('/guides')} className={BTN_SUBTLE}>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>All guides</span>
        </button>
        <span
          className={`inline-flex items-center gap-1.5 text-[11.5px] uppercase tracking-[0.05em] font-semibold px-2.5 py-1 rounded-full ${
            guide.verified
              ? 'bg-black text-white'
              : 'border border-black/25 bg-white text-black'
          }`}
        >
          {guide.verified && (
            <BadgeCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{guide.verified ? 'Verified' : 'Not yet checked'}</span>
        </span>
      </div>

      <div className="liquid-glass-card rounded-[20px] p-4 sm:p-8 space-y-7 overflow-hidden">
        {/* 2. Where did you pay? */}
        <section aria-labelledby="where-paid-heading" className="space-y-3">
          <h2
            id="where-paid-heading"
            className="font-display font-bold text-[19px] sm:text-[21px] text-black"
          >
            Where did you pay?
          </h2>
          <div
            role="tablist"
            aria-label="Where did you pay?"
            className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2"
          >
            {GUIDE_DETAIL_METHODS.map((opt) => {
              const active = method === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMethod(opt.key)}
                  className={`min-h-[44px] rounded-[12px] px-3.5 py-2 text-[13.5px] font-medium text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
                    active
                      ? 'liquid-glass-cta text-white'
                      : 'liquid-glass-btn-subtle text-black'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {methodNote && (
            <p className="text-[13px] text-black/80 leading-[1.55] rounded-[12px] bg-black/[0.03] border border-black/10 p-3">
              {methodNote}
            </p>
          )}
        </section>

        {/* 3. Numbered steps */}
        <section aria-labelledby="steps-heading" className="space-y-3 pt-5 border-t border-black/10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="steps-heading"
              className="font-display font-bold text-[19px] sm:text-[21px] text-black"
            >
              Steps
            </h2>
            <span className="text-[12px] text-black/65">{railMeta.where}</span>
          </div>
          <ol className="list-decimal pl-5 space-y-2.5 text-[15px] leading-[1.6] text-black">
            {steps.map((step) => (
              <li key={step} className="break-words">
                {renderStepText(step)}
              </li>
            ))}
          </ol>

          {method === 'UPI AutoPay' && !guide.verified && (
            <div className="rounded-[14px] border border-black/15 bg-white p-4 space-y-2 mt-3">
              <h3 className="font-display font-bold text-[16px] text-black">
                {MYUPI_NOTE.title}
              </h3>
              <p className="text-[13.5px] text-black/75">{MYUPI_NOTE.intro}</p>
              <ol className="list-decimal pl-5 space-y-1.5 text-[13.5px] leading-[1.55] text-black">
                {MYUPI_NOTE.steps.map((step) => (
                  <li key={step} className="break-words">
                    {renderStepText(step)}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>

        {/* 4. Check it worked */}
        <section
          aria-labelledby="check-worked-heading"
          className="space-y-2 pt-5 border-t border-black/10"
        >
          <h2
            id="check-worked-heading"
            className="font-display font-bold text-[19px] sm:text-[21px] text-black"
          >
            Check it worked
          </h2>
          {confirmationInfo ? (
            <div className="space-y-2 text-[14.5px] leading-[1.6] text-black">
              <p>
                <strong>Look for:</strong> {confirmationInfo.confirmation}
              </p>
              <p>
                <strong>Save as proof:</strong> {confirmationInfo.proof}
              </p>
            </div>
          ) : (
            <div className="space-y-2 text-[14.5px] leading-[1.6] text-black">
              <p>
                <strong>Look for:</strong> a cancelled status or end date inside your{' '}
                {railMeta.where.toLowerCase()}.
              </p>
              <p>
                <strong>Save as proof:</strong> take a screenshot of the confirmation screen and keep any cancellation email or SMS.
              </p>
            </div>
          )}
        </section>

        {/* 5. What happens next */}
        <section
          aria-labelledby="what-next-heading"
          className="space-y-2 pt-5 border-t border-black/10"
        >
          <h2
            id="what-next-heading"
            className="font-display font-bold text-[19px] sm:text-[21px] text-black"
          >
            What happens next
          </h2>
          {guide.whatHappensNext ? (
            <div className="space-y-2 text-[14.5px] leading-[1.6] text-black">
              <p>
                <strong>Access:</strong> {guide.whatHappensNext.access}
              </p>
              <p>
                <strong>Refunds:</strong> {guide.whatHappensNext.refunds}
              </p>
            </div>
          ) : (
            <p className="text-[14px] text-black/75 leading-[1.6]">
              Access end date and refund rules for {guide.name} are{' '}
              <strong className="text-black">not yet checked</strong>. Check what the cancel screen says before you confirm.
            </p>
          )}
        </section>

        {/* 6. Still charged? */}
        <section
          aria-labelledby="still-charged-heading"
          className="space-y-3 pt-5 border-t border-black/10"
        >
          <h2
            id="still-charged-heading"
            className="font-display font-bold text-[19px] sm:text-[21px] text-black"
          >
            Still charged?
          </h2>
          {guide.stillCharged ? (
            <ul className="list-disc pl-5 space-y-1.5 text-[14px] leading-[1.55] text-black">
              {guide.stillCharged.steps.map((item) => (
                <li key={item} className="break-words">
                  {item}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14px] leading-[1.6] text-black/80">
              Stop the automatic payment inside your UPI app, bank app, Google Play, or Apple Subscriptions, then contact {guide.name} support with your screenshot using the message below.
            </p>
          )}

          <div className="rounded-[14px] border border-black/15 bg-black/[0.03] p-4 space-y-3">
            <p className="text-[11.5px] uppercase tracking-[0.06em] font-semibold text-black/65">
              Complaint message (ready to copy)
            </p>
            <p className="text-[13.5px] leading-[1.6] text-black whitespace-pre-line break-words">
              {complaintText}
            </p>
            <button
              type="button"
              onClick={() => void handleCopyComplaint()}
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
                  <span>Copy message</span>
                </>
              )}
            </button>
          </div>
        </section>

        {/* 7. Official help link & Last checked */}
        <section
          aria-label="Official help and check status"
          className="space-y-2 pt-5 border-t border-black/10 text-[14px] text-black"
        >
          {guide.officialHelpUrl ? (
            <p>
              <a
                href={guide.officialHelpUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium underline underline-offset-4 hover:opacity-70 break-words"
              >
                <span>{guide.officialHelpLabel ?? `${guide.name} official help page`}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
            </p>
          ) : guide.officialHelpNote ? (
            <p className="text-black/80">
              <strong>Official help:</strong> {guide.officialHelpNote}
            </p>
          ) : (
            <p className="text-black/75">
              Official help link: <strong className="text-black">Not yet checked</strong>
            </p>
          )}

          {guide.verified && guide.lastChecked ? (
            <p className="text-[13px] text-black/70">
              Last verified: <span className="font-mono text-black">{guide.lastChecked}</span>
            </p>
          ) : (
            <p className="text-[13px] font-medium text-black/75">Not yet checked</p>
          )}
        </section>

        {/* 8. Report a wrong step */}
        <div className="pt-4 border-t border-black/10">
          <a
            href="/report-bug"
            className="text-[14px] font-medium text-black underline underline-offset-4 hover:opacity-70"
          >
            Report a wrong step
          </a>
        </div>

        {/* 9. Set a reminder & I cancelled it */}
        <section
          aria-label="Actions"
          className="pt-5 border-t border-black/10 space-y-3"
        >
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2.5 w-full">
            <button
              type="button"
              onClick={handleSetReminder}
              className={BTN_PRIMARY}
            >
              <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Set a reminder</span>
            </button>

            {trackedSub && (
              <button
                type="button"
                disabled={busyCancel}
                onClick={() => void handleToggleCancelled()}
                className={BTN_SUBTLE}
              >
                {isTrackedCancelled ? 'Undo cancel' : 'I cancelled it'}
              </button>
            )}
          </div>

          {statusMsg && (
            <p role="status" className="text-[13px] font-medium text-black">
              {statusMsg}
            </p>
          )}

          <p className="text-[12px] text-black/65">
            ByeFee is not affiliated with {guide.name}. Never share your UPI PIN, OTP, or password.
          </p>
        </section>
      </div>
    </AppShell>
  );
}
