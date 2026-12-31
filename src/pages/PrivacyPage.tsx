import { AppShell } from '../components/AppShell';

const BLOCKS = [
  [
    'What we never ask for',
    'Bank login, card number, UPI PIN, OTP, or access to your SMS or email inbox.',
  ],
  [
    'Where your account data lives',
    'Your subscription list (name, price, cycle, renewal date, payment method, category), price memory, reminder preferences, and support requests are stored in your private Firebase account and protected so only you can read or edit them.',
  ],
  [
    'Screenshot scanning (on this device)',
    'When you choose a screenshot to add a subscription, ByeFee reads the text right inside your browser using the free Tesseract.js library. The image never leaves your device and is never uploaded to any server. You must review and confirm the pre-filled details before saving.',
  ],
  [
    'Cancellation proof (no cloud uploads)',
    'Proof screenshots, PDFs, or emails (under 5 MB) are saved strictly on this device in browser storage (IndexedDB). They are never uploaded to ByeFee or Firebase. Clearing your browser data or switching devices removes access to them, so download a copy to keep safe.',
  ],
  [
    'Complaint drafts & follow-up dates',
    '“Charged anyway?” drafts are generated in your browser from your saved subscription details and optional charge date or UTR reference. Nothing is emailed or filed automatically.',
  ],
  [
    'Shareable savings card',
    'Your savings card PNG is drawn directly in your browser using only your real cancelled plans. Cancelled app names are hidden by default unless you choose to turn them on.',
  ],
  [
    'Reminders & offline app (PWA)',
    'ByeFee does not currently send live email, WhatsApp, SMS, or scheduled push reminders. Reminders work today through calendar (.ics) files with 7, 3, and 1 day alerts plus in-app Dashboard alerts for the next 7 days. Optional WhatsApp and email alerts (ByeFee Plus) are planned and marked coming soon. Installing the app caches the interface locally so pages open offline, and local-only mode keeps your list on this device until you sign in.',
  ],
  [
    'Your control',
    'Export your saved account data as JSON or CSV, or permanently delete your account and saved records anytime from the Profile page.',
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
