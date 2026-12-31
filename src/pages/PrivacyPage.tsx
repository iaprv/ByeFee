import { AppShell } from '../components/AppShell';

const BLOCKS = [
  [
    'What we never ask for',
    'Bank login, card number, UPI PIN, OTP, or access to your SMS or email inbox.',
  ],
  [
    'Where your data lives',
    'Your subscriptions, reminders, and settings save automatically right in your browser so you can start without signing up. If you choose to sign in, they are synced privately across your devices.',
  ],
  [
    'Screenshot reading (stays on your device)',
    'When you pick a screenshot to add a subscription, ByeFee reads it right inside your browser. Your photo never leaves your device and is never uploaded to any server. You always check the details before saving.',
  ],
  [
    'Cancellation proof (stays on your device)',
    'Proof screenshots, PDFs, or emails (under 5 MB) are saved only on this device. They are never uploaded online. Clearing your browser data removes them, so download a copy to keep safe.',
  ],
  [
    'Complaint messages & follow-up dates',
    '“Charged anyway?” messages are created right in your browser using your saved details. Nothing is sent or filed automatically.',
  ],
  [
    'Shareable savings card',
    'Your savings card image is created directly in your browser using only your cancelled plans. App names stay hidden unless you choose to show them.',
  ],
  [
    'Reminders & offline use',
    'Reminders work through calendar files (.ics) you add to your own calendar app and in-app alerts when you open ByeFee. There are no automated email, SMS, or WhatsApp reminders yet. Installing ByeFee to your home screen keeps it working offline.',
  ],
  [
    'Your control',
    'Download your subscription list for Excel/Google Sheets or clear all saved browser data anytime from Profile. If signed in, you can also delete your account and all synced data after confirming your identity.',
  ],
];

export function PrivacyPage() {
  return (
    <AppShell
      title="Privacy and security"
      intro="What ByeFee keeps, and what it never asks for."
    >
      <div className="liquid-glass-card rounded-[20px] p-6 sm:p-8 space-y-6">
        {BLOCKS.map(([heading, body]) => (
          <div key={heading}>
            <h2 className="font-display font-bold text-[20px] text-black mb-1">
              {heading}
            </h2>
            <p className="text-[15px] leading-[1.6] text-black">{body}</p>
          </div>
        ))}
        <div>
          <h2 className="font-display font-bold text-[20px] text-black mb-1">
            Contact us
          </h2>
          <p className="text-[15px] leading-[1.6] text-black">
            Questions about privacy or your data? Email{' '}
            <a href="mailto:byefee.in@gmail.com" className="font-semibold underline underline-offset-4">
              byefee.in@gmail.com
            </a>{' '}
            or visit our{' '}
            <a href="#/contact" className="font-semibold underline underline-offset-4">
              Contact page
            </a>
            .
          </p>
        </div>
      </div>
    </AppShell>
  );
}
