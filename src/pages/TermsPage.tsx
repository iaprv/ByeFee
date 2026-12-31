import { AppShell } from '../components/AppShell';

const BLOCKS = [
  [
    'What ByeFee does',
    'It helps you record subscriptions and remember dates. It does not cancel them or move money.',
  ],
  [
    'Your responsibility',
    'Check prices, dates and notice periods with each service. Some need more than one day’s notice.',
  ],
  [
    'Reminders',
    'Calendar reminders depend on your device. Missed or late reminders are possible.',
  ],
  [
    'Brand names',
    'App names are shortcuts only. ByeFee is not affiliated with those companies.',
  ],
];

export function TermsPage() {
  return (
    <AppShell
      title="Terms of use"
      intro="Plain-language terms for using ByeFee."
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
      </div>
    </AppShell>
  );
}
