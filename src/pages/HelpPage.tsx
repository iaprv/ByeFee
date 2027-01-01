import React, { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { VerifyEmailBanner } from '../components/VerifyEmailBanner';
import { useAuth } from '../context/AuthContext';
import { BYEFEE_FAQS } from '../data/faq';
import { navigateTo } from '../lib/router';
import { SupportTicket, TicketType } from '../types';

const CARD = 'liquid-glass-card rounded-[20px] p-6 sm:p-8';
const BTN_PRIMARY =
  'liquid-glass-cta inline-flex items-center justify-center gap-2 rounded-[14px] px-5 py-3 text-[15px] font-medium text-white cursor-pointer disabled:opacity-60';
const INPUT_CLASS =
  'metallic-input mt-1.5 w-full rounded-[12px] px-4 py-2.5 text-[14px] font-normal';

export function HelpPage() {
  const { user } = useAuth();
  const [type, setType] = useState<TicketType>('help');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    setContactEmail(user?.email || '');
  }, [user]);

  useEffect(() => {
    if (!user) {
      setTickets([]);
      return;
    }
    void import('../lib/dataService')
      .then(({ listSupportTickets }) => listSupportTickets(user.uid))
      .then(setTickets)
      .catch((err) => console.error('Could not load tickets', err));
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigateTo('/auth');
      return;
    }
    if (!user.emailVerified) {
      setStatusMsg('Please verify your email address before sending a request.');
      return;
    }
    setSaving(true);
    setStatusMsg('');
    try {
      const { createSupportTicket, listSupportTickets } = await import('../lib/dataService');
      await createSupportTicket(user.uid, {
        type,
        subject,
        message,
        contactEmail: contactEmail || user.email || 'user@byefee.app',
      });
      setSubject('');
      setMessage('');
      const updated = await listSupportTickets(user.uid);
      setTickets(updated);
      setStatusMsg('Your message has been saved to your support log.');
    } catch (err) {
      console.error(err);
      setStatusMsg('Could not submit request. Check your details and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Help and complaints"
      intro="Common questions, screenshot scanning, device-only cancellation proofs, and what to do if you are charged anyway."
    >
      <VerifyEmailBanner />

      <div className={`${CARD} mb-6 grid sm:grid-cols-2 gap-4 text-[14px] leading-[1.55] text-black`}>
        <div>
          <h2 className="font-display font-bold text-[16px] text-black mb-1">
            Scan a screenshot privately
          </h2>
          <p>
            Choose a receipt screenshot in <strong>Add subscription</strong>. It is read right inside your browser so your image never leaves your phone or laptop.
          </p>
        </div>
        <div>
          <h2 className="font-display font-bold text-[16px] text-black mb-1">
            Private cancellation proof
          </h2>
          <p>
            Screenshots, PDFs, or emails (under 5 MB) stay on this device only — nothing is uploaded anywhere. Download a copy so you keep it even if you clear your browser.
          </p>
        </div>
        <div>
          <h2 className="font-display font-bold text-[16px] text-black mb-1">
            Charged anyway? Follow-up plan
          </h2>
          <p>
            Open any subscription to get a ready-to-send complaint message with Day 0, Day 3, Day 7, and Day 30 follow-up dates. Copy it, save it, or add the dates to your calendar.
          </p>
        </div>
        <div>
          <h2 className="font-display font-bold text-[16px] text-black mb-1">
            Private shareable savings card
          </h2>
          <p>
            Draw a PNG card right in your browser from your real cancelled plans. App names stay hidden by default until you turn them on.
          </p>
        </div>
      </div>

      <div className={`${CARD} space-y-6 mb-8`}>
        {BYEFEE_FAQS.map((item) => (
          <div key={item.q}>
            <h2 className="font-display font-bold text-[20px] text-black mb-1">
              {item.q}
            </h2>
            <p className="text-[15px] leading-[1.6] text-black">{item.a}</p>
          </div>
        ))}
      </div>

      <div className={`${CARD} mb-6 flex flex-wrap items-center justify-between gap-3`}>
        <p className="text-[14.5px] leading-[1.55] text-black">
          Prefer email or don’t want to sign in? Reach us directly at{' '}
          <a href="mailto:byefee.in@gmail.com" className="font-semibold underline underline-offset-4">
            byefee.in@gmail.com
          </a>
          .
        </p>
        <div className="flex flex-wrap gap-2.5">
          <a
            href="/report-bug"
            className="liquid-glass-btn-subtle inline-flex items-center justify-center rounded-[12px] px-4 py-2.5 text-[14px] font-medium text-black cursor-pointer"
          >
            Report a bug
          </a>
          <a
            href="/contact"
            className="liquid-glass-btn-subtle inline-flex items-center justify-center rounded-[12px] px-4 py-2.5 text-[14px] font-medium text-black cursor-pointer"
          >
            Contact page
          </a>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className={CARD}>
          <h2 className="font-display font-bold text-[21px] text-black mb-4">
            Send a request or complaint
          </h2>
          {!user ? (
            <div className="space-y-4">
              <p className="text-[14px] text-black">
                Sign in to save a help request, question, or billing complaint to your account.
              </p>
              <a href="/auth" className={BTN_PRIMARY}>
                Login / Register
              </a>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-[13px] font-medium text-black">
              <label className="block">
                Type
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as TicketType)}
                  className={INPUT_CLASS}
                >
                  <option value="help">Help question</option>
                  <option value="contact">General contact</option>
                  <option value="complaint">Billing complaint</option>
                </select>
              </label>

              <label className="block">
                Subject
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Short summary"
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block">
                Reply email
                <input
                  type="email"
                  required
                  maxLength={160}
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block">
                Message
                <textarea
                  required
                  minLength={10}
                  maxLength={2000}
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell us what happened (never share UPI PINs, OTPs, or card numbers)."
                  className={INPUT_CLASS}
                />
              </label>

              <button type="submit" disabled={saving} className={BTN_PRIMARY}>
                {saving ? 'Submitting…' : 'Submit request'}
              </button>

              {statusMsg && (
                <p role="status" className="text-[13px] font-medium text-black">
                  {statusMsg}
                </p>
              )}
            </form>
          )}
        </div>

        <div className={CARD}>
          <h2 className="font-display font-bold text-[21px] text-black mb-4">Your submissions</h2>
          {!user ? (
            <p className="text-[14px] text-black">
              Sign in to view your submitted help requests and complaints.
            </p>
          ) : tickets.length === 0 ? (
            <p className="text-[14px] text-black">No requests submitted yet.</p>
          ) : (
            <ul className="divide-y divide-black/15">
              {tickets.map((t) => (
                <li key={t.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[14px] text-black">
                      {t.subject}
                    </span>
                    <span className="text-[12px] uppercase border border-black/25 px-1.5 py-0.5 rounded-[5px] text-black">
                      {t.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-[13px] text-black mt-1">{t.message}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </AppShell>
  );
}
