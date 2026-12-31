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
    a: 'No. You cancel directly with the service, in your UPI app’s AutoPay or Mandates section, or in Google Play / Apple App Store. ByeFee tracks cancel-by dates, links to general guides, and stores your cancellation proof record.',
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
    a: 'Automated WhatsApp and email alerts are planned under ByeFee Plus (coming soon, not live yet). Right now, reminders work free through your own calendar: on the Reminders page you can download a calendar (.ics) file with alerts 7, 3, and 1 day before each cancel-by date, in English or Hinglish. Your Dashboard also shows in-app alerts for anything due in the next 7 days.',
  },
  {
    q: 'What if I am charged after cancelling?',
    a: 'Open that subscription and use the “Charged anyway?” section. ByeFee builds a complaint draft from your saved details (with optional charge date and UTR reference) and gives you Day 0, Day 3, Day 7, and Day 30 follow-up dates that you can copy, download as .txt, or add to your calendar (.ics).',
  },
  {
    q: 'How does screenshot scanning work?',
    a: 'Inside Add subscription, you can pick a screenshot to pre-fill the name, price, and date. It uses Tesseract.js right inside your browser so the image never leaves your device. You must confirm the pre-filled details before saving, and you can always type details manually if reading fails.',
  },
  {
    q: 'Are my cancellation proof files uploaded to the cloud?',
    a: 'No. Proof files (under 5 MB) are saved strictly on this device in browser storage with no cloud uploads. You can preview image proofs, download a copy, or delete them anytime. Clearing browser data removes local proofs, so keep your own backup copy.',
  },
  {
    q: 'How does the shareable savings card work?',
    a: 'On the Dashboard, click “Share savings card” under Savings jar to draw a PNG in your browser using only your real cancelled plans. App names are hidden by default — turn them on only if you want to show them.',
  },
  {
    q: 'How are the cancel guides checked?',
    a: 'Guides list general steps by payment method (UPI AutoPay, Card, Google Play, and Apple App Store) along with a last-checked date. Any guide marked “Not yet verified” should be double-checked inside the official app or payment settings.',
  },
  {
    q: 'Can I export or delete my account data?',
    a: 'Yes. On the Profile page you can export your data as JSON or CSV, or permanently delete your account and saved entries after re-verifying your password or Google sign-in.',
  },
];
