export interface FaqItem {
  q: string;
  a: string;
}

export const BYEFEE_FAQS: FaqItem[] = [
  {
    q: 'Does ByeFee ask for my bank login, card number, UPI PIN, or OTP?',
    a: 'No. ByeFee never asks for bank logins, card numbers, UPI PINs, OTPs, or SMS/email inbox access. You add subscriptions manually and stay in control.',
  },
  {
    q: 'Can ByeFee cancel a subscription for me?',
    a: 'No. You cancel inside the app, in your UPI app’s automatic payments section, or in Google Play / Apple App Store. ByeFee reminds you before renewal, shows general steps, and lets you keep proof on this device.',
  },
  {
    q: 'What does ByeFee track right now?',
    a: 'Upcoming cancel-by dates, free trial countdowns, monthly and yearly totals, a payment calendar with daily amounts, a savings jar for cancelled entries, price-rise alerts when you update a price, duplicate plan warnings, and a monthly “Still using this?” check-in.',
  },
  {
    q: 'How much does ByeFee cost?',
    a: 'ByeFee Free is ₹0 forever with no card needed. ByeFee Plus (₹49/month or ₹499/year) is planned for automated WhatsApp and email renewal alerts — it is coming soon and not on sale yet.',
  },
  {
    q: 'Do you send email, WhatsApp, SMS, or push reminders?',
    a: 'No. Automated email, WhatsApp, SMS, and push reminders are not active yet. Today, reminders work through Google Calendar or your phone calendar (with 3-day and 1-day alerts plus cancel steps) and in-app alerts when you open ByeFee.',
  },
  {
    q: 'What if I am charged after cancelling?',
    a: 'Open that subscription and use the “Charged anyway?” section. ByeFee builds a complaint draft from your saved details and generates Day 0, Day 3, Day 7, and Day 30 follow-up dates you can copy or add to your calendar.',
  },
  {
    q: 'How does screenshot reading work?',
    a: 'Inside Add subscription, you can pick “Fill from screenshot” under More options to read details right inside your browser. Your image never leaves your device, and you always check the details before saving.',
  },
  {
    q: 'Are my cancellation proof files uploaded to the cloud?',
    a: 'No. Proof files (under 5 MB) stay strictly on this device in browser storage with no cloud uploads. You can preview image proofs, download a copy, or remove them anytime. Clearing browser data removes them, so download a copy if you need it.',
  },
  {
    q: 'How does the shareable savings card work?',
    a: 'On the Dashboard, click “Share savings card” under Savings jar to render a PNG in your browser from your cancelled plans. App names stay hidden unless you choose to include them.',
  },
  {
    q: 'How are the cancel guides verified?',
    a: 'Guides show general steps based on how you pay (UPI automatic payment, Card, Google Play, or Apple App Store) and carry a “Not yet verified” tag until checked directly. Always double-check exact menus inside the app.',
  },
  {
    q: 'Where is my data saved and can I delete it?',
    a: 'Everything saves automatically in your browser so you can use ByeFee without signing in. Without signing in, your list stays only on this device. Sign in if you want it on all your devices. From Profile you can tap “Download my data”, “Restore my data”, or clear your saved data anytime.',
  },
];
