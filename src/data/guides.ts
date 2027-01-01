import {
  INDIAN_QUICK_ADD_APPS,
  PAYMENT_RAIL_META,
  PAYMENT_RAILS,
  PaymentRail,
  PayViaMethod,
  payViaToPaymentRail,
  SubscriptionCategory,
} from '../types';

/**
 * Single editable cancel guides file.
 * - Flip `verified` to `true` and set `lastChecked` ONLY after checking the
 *   company's official help page.
 * - Leave generic/unverified entries with `verified: false` and `lastChecked: ''`
 *   so the UI shows "Not yet checked" without a date.
 */
export interface GuideConfirmation {
  confirmation: string;
  proof: string;
}

export interface CancelGuide {
  slug: string;
  name: string;
  category: SubscriptionCategory;
  verified: boolean;
  lastChecked: string;
  note: string;
  /** Short list of supported cancellation ways shown in the app's card on /guides. */
  cancelWays: string[];
  stepsByMethod: Record<GuidePayMethod, string[]>;
  officialHelpUrl?: string;
  officialHelpLabel?: string;
  officialHelpNote?: string;
  checkItWorked?: Partial<Record<GuidePayMethod, GuideConfirmation>>;
  whatHappensNext?: {
    access: string;
    refunds: string;
  };
  stillCharged?: {
    steps: string[];
    complaintMessage: string;
  };
  methodNotes?: Partial<Record<GuidePayMethod, string>>;
}

export type GuidePayMethod = PaymentRail;

export const GUIDE_PAY_METHODS: GuidePayMethod[] = [...PAYMENT_RAILS];

/** Five clear buttons shown on every guide page in the requested order. */
export const GUIDE_DETAIL_METHODS: { key: GuidePayMethod; label: string }[] = [
  { key: 'Direct Billing', label: 'App or website' },
  { key: 'UPI AutoPay', label: 'UPI' },
  { key: 'Card e-mandate', label: 'Card' },
  { key: 'Google Play', label: 'Google Play' },
  { key: 'Apple Subscriptions', label: 'Apple' },
];

/** Payment methods shown on the Guides list page. */
export const LIST_PAYMENT_METHODS: { key: GuidePayMethod; label: string }[] = [
  { key: 'UPI AutoPay', label: 'UPI' },
  { key: 'Card e-mandate', label: 'Card' },
  { key: 'Google Play', label: 'Google Play' },
  { key: 'Apple Subscriptions', label: 'Apple' },
  { key: 'Netbanking SI', label: 'NetBanking' },
  { key: 'Direct Billing', label: 'App or website' },
];

export const MYUPI_NOTE = {
  title: 'Check your active UPI automatic payments',
  intro:
    'If you pay through UPI, you can see and pause all active automatic payments directly inside your UPI app — no PIN or OTP is ever shared with ByeFee.',
  steps: [
    'Open your UPI app (PhonePe, Google Pay, Paytm, or BHIM).',
    'Open **Automatic payments** from your profile or settings.',
    'Select the app you want to stop and tap **Pause** or **Cancel**.',
    'Also cancel inside the app itself, and save a screenshot as proof.',
  ],
};

export function slugifyGuideName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\+/g, '-plus')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}


const DEFAULT_NOTE =
  'General steps based on how you pay. Because every gym sets its own contract and refund rules, check your membership agreement before cancelling.';

function buildDefaultStepsByMethod(): Record<GuidePayMethod, string[]> {
  return {
    'UPI AutoPay': [...PAYMENT_RAIL_META['UPI AutoPay'].steps],
    'Card e-mandate': [...PAYMENT_RAIL_META['Card e-mandate'].steps],
    'Google Play': [...PAYMENT_RAIL_META['Google Play'].steps],
    'Apple Subscriptions': [...PAYMENT_RAIL_META['Apple Subscriptions'].steps],
    'Netbanking SI': [...PAYMENT_RAIL_META['Netbanking SI'].steps],
    'Direct Billing': [...PAYMENT_RAIL_META['Direct Billing'].steps],
  };
}

const GOOGLE_PLAY_STEPS = (appName: string): string[] => [
  'Open the **Google Play Store** app on your Android phone or tablet.',
  `Make sure you are signed in to the Google Account you used for ${appName}.`,
  'Tap your **profile icon** in the top-right corner.',
  'Tap **Payments & subscriptions**.',
  'Tap **Subscriptions**.',
  `Select **${appName}**.`,
  'Tap **Cancel subscription**.',
  'Choose a reason and follow the prompts to confirm.',
];

const APPLE_STEPS = (appName: string): string[] => [
  'Open the **Settings** app on your iPhone or iPad.',
  'Tap your **name** (Apple Account) at the top.',
  'Tap **Subscriptions**.',
  `Select **${appName}**.`,
  'Tap **Cancel Subscription** (or **Cancel Free Trial**).',
  'Follow the prompt to confirm.',
];

const UPI_AUTOPAY_REVOKE_STEPS = (appName: string): string[] => [
  'Open the UPI app you used (PhonePe, Google Pay, Paytm, or BHIM).',
  'Go to **Profile** or **Settings**, then open **Automatic payments** (or **Autopay / Mandates**).',
  `Select **${appName}** and tap **Pause**, **Revoke**, or **Cancel Autopay**.`,
  'Enter your **UPI PIN** to stop future automatic payments.',
];

const CARD_MANDATE_STOP_STEP = (appName: string): string =>
  `Open your bank’s app or website, go to **Cards** → **Automatic payments**, and stop the ${appName} mandate if it still shows as active.`;

const NETBANKING_STOP_STEP = (appName: string): string =>
  `Log in to your bank app or NetBanking portal, go to **Payments** → **Automatic payments**, select **${appName}**, and click **Stop** or **Cancel**.`;

const DEFAULT_CONFIRMATION = (appName: string): Partial<Record<GuidePayMethod, GuideConfirmation>> => ({
  'Google Play': {
    confirmation: `Under Subscriptions in Google Play, ${appName} shows a Cancelled status and the date your access ends.`,
    proof: 'Save a screenshot of the Cancelled status in Google Play and keep the cancellation email from Google Play.',
  },
  'Apple Subscriptions': {
    confirmation: 'In Settings → Subscriptions, the Cancel Subscription button disappears and you see an expiration date instead.',
    proof: `Save a screenshot showing ${appName} with the expiration date on the Subscriptions screen.`,
  },
});

const VERIFIED_GUIDES_BY_SLUG: Record<string, CancelGuide> = {
  netflix: {
    slug: 'netflix',
    name: 'Netflix',
    category: 'Streaming',
    verified: true,
    lastChecked: '1 Jan 2027',
    note: '',
    cancelWays: ['App / website', 'UPI', 'Card', 'Google Play', 'Apple'],
    officialHelpUrl: 'https://help.netflix.com/en/node/407',
    officialHelpLabel: 'Netflix Help Center — How to cancel Netflix',
    stepsByMethod: {
      'Direct Billing': [
        'Open a web browser and go to netflix.com/cancelplan (or sign in to Netflix).',
        'If you opened Netflix.com instead, select your profile icon and choose **Account**.',
        'Under Membership, click or tap **Cancel Membership**.',
        'Click or tap **Finish Cancellation**.',
      ],
      'UPI AutoPay': [
        'Open a web browser and go to netflix.com/cancelplan and sign in.',
        'Click or tap **Cancel Membership**, then **Finish Cancellation**.',
        ...UPI_AUTOPAY_REVOKE_STEPS('Netflix'),
      ],
      'Card e-mandate': [
        'Open a web browser and go to netflix.com/cancelplan and sign in.',
        'Click or tap **Cancel Membership**, then **Finish Cancellation**.',
        CARD_MANDATE_STOP_STEP('Netflix'),
      ],
      'Google Play': GOOGLE_PLAY_STEPS('Netflix'),
      'Apple Subscriptions': APPLE_STEPS('Netflix'),
      'Netbanking SI': [
        'Open a web browser and go to netflix.com/cancelplan and sign in.',
        'Click **Cancel Membership**, then **Finish Cancellation**.',
        NETBANKING_STOP_STEP('Netflix'),
      ],
    },
    methodNotes: {
      'Direct Billing':
        'If you do not see Cancel Membership on Netflix, your plan may be billed through Apple, Google Play, or a mobile/internet partner — pick that method above.',
      'Apple Subscriptions':
        'Apple asks you to cancel at least 24 hours before your next billing date to avoid being charged for the next cycle.',
    },
    checkItWorked: {
      'Direct Billing': {
        confirmation:
          'Your Netflix Account page shows your membership will end on your next billing date (with an option to restart instead of cancel).',
        proof:
          'Take a screenshot of that Account screen showing the end date, and keep the cancellation email from Netflix if you receive one.',
      },
      'UPI AutoPay': {
        confirmation:
          'Netflix shows your membership end date, and your UPI app lists the Netflix automatic payment as Paused, Revoked, or Cancelled.',
        proof:
          'Save a screenshot of the Netflix end-date screen and a screenshot of the stopped mandate inside your UPI app.',
      },
      'Card e-mandate': {
        confirmation:
          'Netflix shows your membership end date, and your bank app shows the recurring card payment as stopped or cancelled.',
        proof:
          'Save a screenshot of the Netflix end-date screen and any SMS or email from your bank confirming the mandate is stopped.',
      },
      ...DEFAULT_CONFIRMATION('Netflix'),
      'Netbanking SI': {
        confirmation:
          'Netflix shows your membership end date, and your bank portal shows the standing instruction as cancelled.',
        proof: 'Save screenshots of both the Netflix end-date screen and the bank confirmation.',
      },
    },
    whatHappensNext: {
      access:
        'You can keep watching Netflix until the end of your current billing period. Your account closes automatically after that date and will not charge you again unless you restart it. Signing out or deleting the app does not cancel Netflix.',
      refunds:
        'Netflix does not give refunds or credits for partial billing periods or unused days. If you pay through Apple, Google Play, or a mobile/internet partner, that provider’s refund policy applies.',
    },
    stillCharged: {
      steps: [
        'Check if someone restarted the account or signed up with a second email address.',
        'Check your bank or UPI statement for who billed you — Apple, Google Play, or a mobile/internet partner.',
        'If you think someone used your account without permission, change your password at netflix.com/password and select “Sign out of all devices”.',
        'Contact Netflix Support (or the billing partner shown on your statement) and send the message below with your proof attached.',
      ],
      complaintMessage:
        'Hello, I cancelled my Netflix subscription on [date], but I was charged [amount] on [charge date] via [payment method / last 4 digits]. My account email is [your email]. I have attached a screenshot showing my cancellation. Please confirm the cancellation is complete, stop any future charges, and refund this charge if eligible.',
    },
  },

  'amazon-prime': {
    slug: 'amazon-prime',
    name: 'Amazon Prime',
    category: 'Streaming',
    verified: true,
    lastChecked: '1 Jan 2027',
    note: '',
    cancelWays: ['App / website', 'UPI', 'Card', 'Google Play', 'Apple'],
    officialHelpUrl: 'https://www.amazon.in/gp/help/customer/display.html',
    officialHelpLabel: 'Amazon.in Help Center',
    stepsByMethod: {
      'Direct Billing': [
        'Go to amazon.in and sign in to your account (or open the Amazon app).',
        'On the web, select **Account & Lists** → **Your Prime Membership**. On the app, tap your **Profile** icon → **Your Account** → **Memberships and Subscriptions** → **Prime**.',
        'Click or tap **Manage Membership**.',
        'Click **Update, cancel and more**, then select **End Membership**.',
        'Follow the reminder screens (tap **Continue to Cancel** if shown).',
        'Choose **End on [Date]** to keep benefits until the cycle ends, or **End Now** if eligible for immediate cancellation.',
      ],
      'UPI AutoPay': [
        'Go to amazon.in → **Account & Lists** → **Your Prime Membership**.',
        'Click **Manage Membership** → **Update, cancel and more** → **End Membership**, and complete the final confirmation screen.',
        ...UPI_AUTOPAY_REVOKE_STEPS('Amazon Prime'),
      ],
      'Card e-mandate': [
        'Go to amazon.in → **Account & Lists** → **Your Prime Membership**.',
        'Click **Manage Membership** → **Update, cancel and more** → **End Membership**, and complete the final confirmation screen.',
        CARD_MANDATE_STOP_STEP('Amazon Prime'),
      ],
      'Google Play': GOOGLE_PLAY_STEPS('Amazon Prime'),
      'Apple Subscriptions': APPLE_STEPS('Amazon Prime'),
      'Netbanking SI': [
        'Go to amazon.in → **Account & Lists** → **Your Prime Membership** → **Manage Membership** → **End Membership**.',
        NETBANKING_STOP_STEP('Amazon Prime'),
      ],
    },
    methodNotes: {
      'Direct Billing':
        'If your Prime membership came bundled with a mobile or broadband plan, cancel it through that provider instead.',
    },
    checkItWorked: {
      'Direct Billing': {
        confirmation:
          'The Your Prime Membership page shows an end date instead of a renewal date (or confirms your membership has ended).',
        proof:
          'Save a screenshot of the final end-date confirmation screen and any cancellation email from Amazon.in.',
      },
      'UPI AutoPay': {
        confirmation:
          'Amazon.in shows an end date, and your UPI app lists the Amazon Prime autopay mandate as Paused, Revoked, or Cancelled.',
        proof: 'Save screenshots of both the Amazon.in end-date screen and your UPI app mandate status.',
      },
      'Card e-mandate': {
        confirmation:
          'Amazon.in shows an end date, and your bank app shows the recurring card mandate as stopped.',
        proof: 'Save screenshots of the Amazon.in confirmation and any SMS or email from your bank.',
      },
      ...DEFAULT_CONFIRMATION('Amazon Prime'),
      'Netbanking SI': {
        confirmation: 'Amazon.in shows an end date and your bank portal shows the mandate as cancelled.',
        proof: 'Save screenshots of both confirmation screens.',
      },
    },
    whatHappensNext: {
      access:
        'If you pick **End on [Date]**, you keep Prime benefits until the end of your paid period. If you pick **End Now**, access stops immediately.',
      refunds:
        'Paid members on Amazon.in who have not used any Prime benefits during the current billing cycle may be eligible for a full refund (shown on screen before you confirm **End Now**). If you already used Prime benefits, choose **End on [Date]** to keep access until expiry.',
    },
    stillCharged: {
      steps: [
        'Check if Prime was subscribed on a second Amazon account or via a telecom/broadband bundle.',
        'Check your UPI app or bank app to make sure the recurring mandate is revoked.',
        'Contact Amazon.in Customer Service with your order date, amount, and cancellation screenshot.',
      ],
      complaintMessage:
        'Hello, I ended my Amazon Prime membership on [date], but I was charged [amount] on [charge date] via [payment method / last 4 digits]. My Amazon account email/phone is [your email or phone]. I have attached a screenshot confirming the cancellation. Please stop future renewals and review this charge for a refund.',
    },
  },

  jiohotstar: {
    slug: 'jiohotstar',
    name: 'JioHotstar',
    category: 'Streaming',
    verified: true,
    lastChecked: '1 Jan 2027',
    note: '',
    cancelWays: ['App / website', 'UPI', 'Card', 'Google Play', 'Apple'],
    officialHelpNote: 'Open the JioHotstar app or website → My Space → Help & Settings.',
    stepsByMethod: {
      'Direct Billing': [
        'Open the JioHotstar app or website and sign in.',
        'Go to **My Space**.',
        'Select **Help & Settings**.',
        'Select **Account Settings** (or **Subscriptions & Devices** on a browser).',
        'Tap or click **Cancel** (or **Cancel Auto-Renewal**) next to your active plan.',
        'Follow the prompts to confirm.',
      ],
      'UPI AutoPay': [
        'Open JioHotstar → **My Space** → **Help & Settings** → **Account Settings**.',
        'Tap **Cancel** (or **Cancel Auto-Renewal**) and confirm.',
        ...UPI_AUTOPAY_REVOKE_STEPS('JioHotstar'),
      ],
      'Card e-mandate': [
        'Open JioHotstar → **My Space** → **Help & Settings** → **Account Settings**.',
        'Tap **Cancel** (or **Cancel Auto-Renewal**) and confirm.',
        CARD_MANDATE_STOP_STEP('JioHotstar'),
      ],
      'Google Play': GOOGLE_PLAY_STEPS('JioHotstar'),
      'Apple Subscriptions': APPLE_STEPS('JioHotstar'),
      'Netbanking SI': [
        'Open JioHotstar → **My Space** → **Help & Settings** → **Account Settings** and tap **Cancel**.',
        NETBANKING_STOP_STEP('JioHotstar'),
      ],
    },
    checkItWorked: {
      'Direct Billing': {
        confirmation: 'Your Account Settings page shows auto-renewal is turned off and displays your plan expiry date.',
        proof: 'Save a screenshot of the plan screen showing auto-renewal is off and the expiry date.',
      },
      'UPI AutoPay': {
        confirmation: 'JioHotstar shows auto-renewal is off, and your UPI app lists the JioHotstar mandate as cancelled or paused.',
        proof: 'Save screenshots of both JioHotstar and your UPI app mandate status.',
      },
      'Card e-mandate': {
        confirmation: 'JioHotstar shows auto-renewal is off and your bank app shows the recurring payment as stopped.',
        proof: 'Save screenshots of both confirmations.',
      },
      ...DEFAULT_CONFIRMATION('JioHotstar'),
      'Netbanking SI': {
        confirmation: 'JioHotstar shows auto-renewal is off and your bank portal shows the standing instruction cancelled.',
        proof: 'Save screenshots of both confirmations.',
      },
    },
    whatHappensNext: {
      access:
        'You keep full access until the end of your current paid billing period. After that, the plan expires without charging you again.',
      refunds:
        'JioHotstar subscriptions are generally non-refundable, with no partial refunds for unused days. If you paid through Apple or Google Play, check that store’s refund policy.',
    },
    stillCharged: {
      steps: [
        'Check if your plan is bundled with a telecom recharge (such as Jio or Airtel) or billed via Apple or Google Play.',
        'Check your UPI app or bank app under **Autopay / Mandates** and revoke any active JioHotstar or Hotstar mandate.',
        'Contact JioHotstar Help & Settings support with your payment screenshot and cancellation proof.',
      ],
      complaintMessage:
        'Hello, I cancelled auto-renewal for my JioHotstar subscription on [date], but I was charged [amount] on [charge date] via [payment method / last 4 digits]. My registered phone/email is [your phone or email]. Please confirm cancellation, stop future debits, and check this charge for a refund.',
    },
  },

  sonyliv: {
    slug: 'sonyliv',
    name: 'SonyLIV',
    category: 'Streaming',
    verified: true,
    lastChecked: '1 Jan 2027',
    note: '',
    cancelWays: ['App / website', 'UPI', 'Card', 'Google Play', 'Apple', 'Amazon'],
    officialHelpUrl: 'https://help.sonyliv.com/',
    officialHelpLabel: 'SonyLIV Help Center',
    stepsByMethod: {
      'Direct Billing': [
        'Open the SonyLIV app or website and sign in.',
        'Go to **My Account** (Profile section).',
        'Open **Autopay** or **My Purchases**.',
        'Click or tap **Cancel** next to your active plan.',
        'Select your reason and click **Submit** (or **Cancel Subscription**).',
      ],
      'UPI AutoPay': [
        'Open SonyLIV → **My Account** → **Autopay** or **My Purchases**.',
        'Tap **Cancel**, select a reason, and tap **Submit**.',
        ...UPI_AUTOPAY_REVOKE_STEPS('SonyLIV'),
      ],
      'Card e-mandate': [
        'Open SonyLIV → **My Account** → **Autopay** or **My Purchases**.',
        'Tap **Cancel**, select a reason, and tap **Submit**.',
        CARD_MANDATE_STOP_STEP('SonyLIV'),
      ],
      'Google Play': [
        'Open the **Google Play Store** app on your phone.',
        'Tap your **profile icon** → **Payments & subscriptions** → **Subscriptions**.',
        'Select **SonyLIV**.',
        'Tap **Unsubscribe** (or **Cancel subscription**) and confirm.',
      ],
      'Apple Subscriptions': APPLE_STEPS('SonyLIV'),
      'Netbanking SI': [
        'Open SonyLIV → **My Account** → **My Purchases** and cancel any active autopay.',
        NETBANKING_STOP_STEP('SonyLIV'),
      ],
    },
    methodNotes: {
      'Direct Billing':
        'If you subscribed via Amazon Fire Stick / Subscribe with Amazon, go to Amazon → **Your Memberships and Subscriptions** → **Manage Subscription**. If it is a telecom bundle (Jio, Airtel, Vi), cancel through that provider. One-time vouchers expire automatically.',
    },
    checkItWorked: {
      'Direct Billing': {
        confirmation: 'Your My Purchases or Autopay screen shows the subscription is cancelled or will not auto-renew.',
        proof: 'Save a screenshot of the cancellation confirmation screen and any confirmation email or SMS.',
      },
      'UPI AutoPay': {
        confirmation: 'SonyLIV shows cancelled/auto-renew off, and your UPI app lists the SonyLIV mandate as cancelled or paused.',
        proof: 'Save screenshots of both screens.',
      },
      'Card e-mandate': {
        confirmation: 'SonyLIV shows cancelled and your bank app confirms the mandate is stopped.',
        proof: 'Save screenshots of both confirmations.',
      },
      ...DEFAULT_CONFIRMATION('SonyLIV'),
      'Netbanking SI': {
        confirmation: 'SonyLIV shows cancelled and your bank portal shows the mandate stopped.',
        proof: 'Save screenshots of both confirmations.',
      },
    },
    whatHappensNext: {
      access:
        'You keep watching SonyLIV until your current paid billing cycle or pack expiry date ends.',
      refunds:
        'SonyLIV has a no-refund policy for partial periods, unused days, or accidental purchases. Cancelling stops future auto-renewals.',
    },
    stillCharged: {
      steps: [
        'Check whether the charge came from Google Play, Apple, Amazon, or a telecom pack instead of SonyLIV directly.',
        'Revoke any active SonyLIV mandate in your UPI app or bank app.',
        'Contact SonyLIV support through help.sonyliv.com with your receipt and cancellation screenshot.',
      ],
      complaintMessage:
        'Hello, I cancelled my SonyLIV subscription on [date], but I was charged [amount] on [charge date] via [payment method / last 4 digits]. My registered phone/email is [your phone or email]. Please confirm my plan will not renew and review this charge for a refund.',
    },
  },

  zee5: {
    slug: 'zee5',
    name: 'ZEE5',
    category: 'Streaming',
    verified: true,
    lastChecked: '1 Jan 2027',
    note: '',
    cancelWays: ['App / website', 'UPI', 'Card', 'Google Play', 'Apple'],
    officialHelpUrl: 'https://www.zee5.com',
    officialHelpLabel: 'ZEE5 Help Center (or email support.in@zee5.com)',
    stepsByMethod: {
      'Direct Billing': [
        'On the web, go to zee5.com and sign in. On the Android app, open the **ZEE5** app.',
        'Click or tap **Profile**, then open **Control Center**.',
        'On the web, select **Account Management** → **My Subscription**. On the Android app, select **Plans & Rentals** → **Manage Subscription**.',
        'Click or tap **Cancel Renewal** (or **Cancel Subscription**).',
        'Follow the prompt to confirm.',
      ],
      'UPI AutoPay': [
        'Open ZEE5 → **Profile** → **Control Center** → **My Subscription** (or **Plans & Rentals** → **Manage Subscription**).',
        'Tap **Cancel Renewal** (or **Cancel Subscription**) and confirm.',
        ...UPI_AUTOPAY_REVOKE_STEPS('ZEE5'),
      ],
      'Card e-mandate': [
        'Open ZEE5 → **Profile** → **Control Center** → **My Subscription** and tap **Cancel Renewal**.',
        CARD_MANDATE_STOP_STEP('ZEE5'),
      ],
      'Google Play': GOOGLE_PLAY_STEPS('ZEE5'),
      'Apple Subscriptions': APPLE_STEPS('ZEE5'),
      'Netbanking SI': [
        'Open ZEE5 → **Profile** → **Control Center** → **My Subscription** and tap **Cancel Renewal**.',
        NETBANKING_STOP_STEP('ZEE5'),
      ],
    },
    checkItWorked: {
      'Direct Billing': {
        confirmation: 'Your My Subscription screen shows renewal is cancelled and displays your plan expiry date.',
        proof: 'Save a screenshot of that screen and keep any cancellation email from ZEE5.',
      },
      'UPI AutoPay': {
        confirmation: 'ZEE5 shows renewal is cancelled, and your UPI app shows the ZEE5 autopay mandate is revoked or paused.',
        proof: 'Save screenshots of both ZEE5 and your UPI app mandate status.',
      },
      'Card e-mandate': {
        confirmation: 'ZEE5 shows renewal is cancelled and your bank app confirms the mandate is stopped.',
        proof: 'Save screenshots of both confirmations.',
      },
      ...DEFAULT_CONFIRMATION('ZEE5'),
      'Netbanking SI': {
        confirmation: 'ZEE5 shows renewal is cancelled and your bank portal shows the standing instruction stopped.',
        proof: 'Save screenshots of both confirmations.',
      },
    },
    whatHappensNext: {
      access:
        'You keep access to your plan until your current paid billing period expires. Do not delete your ZEE5 account early — deleting it ends your active plan immediately.',
      refunds:
        'ZEE5 subscription fees are non-refundable, with no partial refunds for unused time. For erroneous charges, contact ZEE5 via Live Chat / ZIVA bot or email support.in@zee5.com.',
    },
    stillCharged: {
      steps: [
        'Check if the subscription is billed via Apple, Google Play, or a partner bundle.',
        'Revoke any active ZEE5 mandate inside your UPI app or bank app.',
        'Email support.in@zee5.com or use the ZIVA help chat with your payment receipt and cancellation screenshot.',
      ],
      complaintMessage:
        'Hello, I cancelled renewal for my ZEE5 subscription on [date], but I was charged [amount] on [charge date] via [payment method / last 4 digits]. My registered email/phone is [your email or phone]. Please confirm cancellation, stop future renewals, and review this charge.',
    },
  },

  'youtube-premium': {
    slug: 'youtube-premium',
    name: 'YouTube Premium',
    category: 'Streaming',
    verified: true,
    lastChecked: '1 Jan 2027',
    note: '',
    cancelWays: ['App / website', 'UPI', 'Card', 'Google Play', 'Apple'],
    officialHelpUrl: 'https://support.google.com/youtube/answer/6308278',
    officialHelpLabel: 'YouTube Help — Cancel your membership',
    stepsByMethod: {
      'Direct Billing': [
        'Open youtube.com/paid_memberships (or open the YouTube app, tap your **profile picture**, then **Paid memberships**).',
        'Tap or click **Manage membership** on YouTube Premium.',
        'Tap or click **Continue to cancel**.',
        'Select your reason for cancelling and tap **Next**.',
        'Tap or click **Yes, cancel** (or **CANCEL NOW**) to finish.',
      ],
      'UPI AutoPay': [
        'Open youtube.com/paid_memberships → **Manage membership** → **Continue to cancel** → **Yes, cancel**.',
        ...UPI_AUTOPAY_REVOKE_STEPS('YouTube / Google'),
      ],
      'Card e-mandate': [
        'Open youtube.com/paid_memberships → **Manage membership** → **Continue to cancel** → **Yes, cancel**.',
        CARD_MANDATE_STOP_STEP('YouTube / Google'),
      ],
      'Google Play': GOOGLE_PLAY_STEPS('YouTube Premium'),
      'Apple Subscriptions': APPLE_STEPS('YouTube Premium'),
      'Netbanking SI': [
        'Open youtube.com/paid_memberships → **Manage membership** → **Continue to cancel** → **Yes, cancel**.',
        NETBANKING_STOP_STEP('YouTube / Google'),
      ],
    },
    checkItWorked: {
      'Direct Billing': {
        confirmation: 'Your Paid memberships page shows the date your benefits end instead of a renewal date.',
        proof: 'Save a screenshot of the Paid memberships page showing the end date and keep the Google confirmation email.',
      },
      'UPI AutoPay': {
        confirmation: 'YouTube shows your benefits end date, and your UPI app lists the YouTube/Google mandate as cancelled or paused.',
        proof: 'Save screenshots of both screens.',
      },
      'Card e-mandate': {
        confirmation: 'YouTube shows your end date and your bank app confirms the mandate is stopped.',
        proof: 'Save screenshots of both confirmations.',
      },
      ...DEFAULT_CONFIRMATION('YouTube Premium'),
      'Netbanking SI': {
        confirmation: 'YouTube shows your end date and your bank portal shows the mandate stopped.',
        proof: 'Save screenshots of both confirmations.',
      },
    },
    whatHappensNext: {
      access:
        'You keep YouTube Premium benefits until the end of your current billing period.',
      refunds:
        'Cancelling stops auto-renewal and does not automatically give a partial refund. If you need to request a refund, contact YouTube Support (if billed directly), Google Play (if billed by Google Play), or Apple Support (if billed by Apple).',
    },
    stillCharged: {
      steps: [
        'Check if you have another Google Account signed up for YouTube Premium.',
        'Check whether the charge is from Google Play or Apple — request refunds through that billing store.',
        'Stop any active recurring mandate in your UPI app or bank app.',
        'Send the message below to YouTube Support or the billing store with your receipt attached.',
      ],
      complaintMessage:
        'Hello, I cancelled my YouTube Premium membership on [date], but I was charged [amount] on [charge date] via [payment method / last 4 digits]. My Google Account email is [your email]. I have attached my cancellation screenshot. Please confirm cancellation and review this charge for a refund.',
    },
  },

  spotify: {
    slug: 'spotify',
    name: 'Spotify',
    category: 'Music',
    verified: true,
    lastChecked: '1 Jan 2027',
    note: '',
    cancelWays: ['Website (not app)', 'UPI', 'Card', 'Google Play', 'Apple'],
    officialHelpUrl: 'https://support.spotify.com',
    officialHelpLabel: 'Spotify Support (manage plan at spotify.com/account)',
    stepsByMethod: {
      'Direct Billing': [
        'Open a web browser (you cannot cancel inside the Spotify mobile app) and go to spotify.com/account.',
        'Sign in to your Spotify account.',
        'Under **Your plan**, click or tap **Manage your plan** (or **Change plan**).',
        'Scroll to Spotify Free and click **Cancel plan** (or **Cancel Premium** / **Cancel subscription**).',
        'Continue through the screens until you see the final confirmation message.',
      ],
      'UPI AutoPay': [
        'Open a web browser and go to spotify.com/account → **Your plan** → **Cancel plan** until confirmed.',
        ...UPI_AUTOPAY_REVOKE_STEPS('Spotify'),
      ],
      'Card e-mandate': [
        'Open a web browser and go to spotify.com/account → **Your plan** → **Cancel plan** until confirmed.',
        CARD_MANDATE_STOP_STEP('Spotify'),
      ],
      'Google Play': GOOGLE_PLAY_STEPS('Spotify'),
      'Apple Subscriptions': APPLE_STEPS('Spotify'),
      'Netbanking SI': [
        'Open spotify.com/account → **Your plan** → **Cancel plan** until confirmed.',
        NETBANKING_STOP_STEP('Spotify'),
      ],
    },
    methodNotes: {
      'Direct Billing':
        'Spotify cannot be cancelled from inside the mobile app — always use a web browser. If you do not see a cancel button, your plan may be billed through a mobile carrier, Apple, or Google Play.',
    },
    checkItWorked: {
      'Direct Billing': {
        confirmation: 'Your Account page shows the date your account reverts to Spotify Free (or already says Spotify Free).',
        proof: 'Save a screenshot of the Your plan section showing the end date and keep the confirmation email.',
      },
      'UPI AutoPay': {
        confirmation: 'Spotify shows your end date, and your UPI app lists the Spotify mandate as cancelled or paused.',
        proof: 'Save screenshots of both screens.',
      },
      'Card e-mandate': {
        confirmation: 'Spotify shows your end date and your bank app confirms the mandate is stopped.',
        proof: 'Save screenshots of both confirmations.',
      },
      ...DEFAULT_CONFIRMATION('Spotify'),
      'Netbanking SI': {
        confirmation: 'Spotify shows your end date and your bank portal shows the mandate stopped.',
        proof: 'Save screenshots of both confirmations.',
      },
    },
    whatHappensNext: {
      access:
        'Your Premium benefits continue until your next billing date, then your account switches to Spotify Free. You keep all your playlists and saved music. (Zero-priced free trials may switch to Free right away.)',
      refunds:
        'Spotify does not usually issue partial refunds for the remainder of a billing cycle. Refund requests are generally only considered for accidental purchases, billing errors, or within any applicable statutory cooling-off window. Contact Spotify Support to ask.',
    },
    stillCharged: {
      steps: [
        'Check if you have a second Spotify account or a Family/Duo plan billed under another email.',
        'Check whether a third party (Apple, Google Play, or a mobile carrier) billed you.',
        'Revoke any active Spotify autopay mandate inside your UPI or bank app.',
        'Contact Spotify Support with the message below and your proof attached.',
      ],
      complaintMessage:
        'Hello, I cancelled my Spotify Premium plan on [date], but I was charged [amount] on [charge date] via [payment method / last 4 digits]. My Spotify email/username is [your email]. I have attached a screenshot of my cancellation. Please confirm cancellation and review this charge for a refund.',
    },
  },

  'apple-music': {
    slug: 'apple-music',
    name: 'Apple Music',
    category: 'Music',
    verified: true,
    lastChecked: '1 Jan 2027',
    note: '',
    cancelWays: ['Apple Settings / web', 'Google Play (Android)', 'UPI / Card (via Apple)'],
    officialHelpUrl: 'https://support.apple.com/en-in/118428',
    officialHelpLabel: 'Apple Support — Cancel a subscription',
    stepsByMethod: {
      'Direct Billing': [
        'Open music.apple.com in a web browser and click **Sign In**.',
        'Click the **My Account** icon and choose **Settings**.',
        'Scroll to **Subscriptions** and click **Manage**.',
        'Click **Cancel Subscription** and confirm.',
      ],
      'UPI AutoPay': [
        'Cancel Apple Music first via **Settings** → **[Your Name]** → **Subscriptions** → **Apple Music** → **Cancel Subscription** (or on music.apple.com).',
        ...UPI_AUTOPAY_REVOKE_STEPS('Apple'),
      ],
      'Card e-mandate': [
        'Cancel Apple Music first via **Settings** → **[Your Name]** → **Subscriptions** → **Apple Music** → **Cancel Subscription** (or on music.apple.com).',
        CARD_MANDATE_STOP_STEP('Apple'),
      ],
      'Google Play': GOOGLE_PLAY_STEPS('Apple Music'),
      'Apple Subscriptions': APPLE_STEPS('Apple Music'),
      'Netbanking SI': [
        'Cancel Apple Music in **Settings** → **Subscriptions** or at music.apple.com.',
        NETBANKING_STOP_STEP('Apple'),
      ],
    },
    methodNotes: {
      'Direct Billing':
        'On Android, if you are billed through Apple instead of Google Play, sign in at account.apple.com to manage or cancel your subscription.',
      'Apple Subscriptions':
        'Cancel at least 24 hours before your renewal or free-trial end date. Deleting the Apple Music app does not cancel the subscription.',
    },
    checkItWorked: {
      'Direct Billing': {
        confirmation: 'The Subscriptions section on music.apple.com shows your plan expiration date instead of a renewal date.',
        proof: 'Save a screenshot showing the expiration date.',
      },
      'UPI AutoPay': {
        confirmation: 'Apple shows the expiration date and your UPI app shows the Apple autopay mandate cancelled or paused.',
        proof: 'Save screenshots of both screens.',
      },
      'Card e-mandate': {
        confirmation: 'Apple shows the expiration date and your bank app confirms the mandate is stopped.',
        proof: 'Save screenshots of both confirmations.',
      },
      ...DEFAULT_CONFIRMATION('Apple Music'),
      'Netbanking SI': {
        confirmation: 'Apple shows the expiration date and your bank portal shows the mandate stopped.',
        proof: 'Save screenshots of both confirmations.',
      },
    },
    whatHappensNext: {
      access:
        'You keep access to the Apple Music catalog, playlists, and Sync Library until the end of your current billing period or trial. After expiry, catalog-added tracks stop playing, while music you own stays on your device.',
      refunds:
        'Cancelling stops future renewals and does not automatically issue a refund. To request a refund, sign in at reportaproblem.apple.com, choose **I’d like to** → **Request a refund**, select the Apple Music charge, and click **Submit**.',
    },
    stillCharged: {
      steps: [
        'Check if you have another Apple Account or Google Account subscribed to Apple Music.',
        'Go to reportaproblem.apple.com to request a refund from Apple if billed directly by Apple.',
        'Revoke any active Apple autopay mandate inside your UPI or bank app if needed.',
      ],
      complaintMessage:
        'Hello, I cancelled my Apple Music subscription on [date], but I was charged [amount] on [charge date] via [payment method / last 4 digits]. My Apple Account email is [your email]. I have attached a screenshot of my cancellation. Please confirm cancellation and review this charge for a refund.',
    },
  },

  chatgpt: {
    slug: 'chatgpt',
    name: 'ChatGPT',
    category: 'Software',
    verified: true,
    lastChecked: '1 Jan 2027',
    note: '',
    cancelWays: ['Website (chatgpt.com)', 'UPI', 'Card', 'Google Play', 'Apple'],
    officialHelpUrl: 'https://help.openai.com',
    officialHelpLabel: 'OpenAI Help Center',
    stepsByMethod: {
      'Direct Billing': [
        'Go to chatgpt.com and sign in to your account.',
        'Click your profile name or avatar to open the menu.',
        'Select **Settings**.',
        'Select **Billing**.',
        'Under Cancel plan, click **Cancel** (or **Cancel plan**) and confirm.',
      ],
      'UPI AutoPay': [
        'Go to chatgpt.com → profile menu → **Settings** → **Billing** → **Cancel plan** and confirm.',
        ...UPI_AUTOPAY_REVOKE_STEPS('OpenAI / ChatGPT'),
      ],
      'Card e-mandate': [
        'Go to chatgpt.com → profile menu → **Settings** → **Billing** → **Cancel plan** and confirm.',
        CARD_MANDATE_STOP_STEP('OpenAI / ChatGPT'),
      ],
      'Google Play': GOOGLE_PLAY_STEPS('ChatGPT'),
      'Apple Subscriptions': APPLE_STEPS('ChatGPT'),
      'Netbanking SI': [
        'Go to chatgpt.com → **Settings** → **Billing** → **Cancel plan** and confirm.',
        NETBANKING_STOP_STEP('OpenAI / ChatGPT'),
      ],
    },
    methodNotes: {
      'Direct Billing':
        'Deleting the ChatGPT app does not cancel your subscription. You also do not need to delete your OpenAI account just to stop billing.',
    },
    checkItWorked: {
      'Direct Billing': {
        confirmation: 'Settings → Billing shows your plan is set to cancel at the end of the current billing period.',
        proof: 'Save a screenshot of the Billing screen and keep any cancellation confirmation email from OpenAI.',
      },
      'UPI AutoPay': {
        confirmation: 'ChatGPT Billing shows cancellation scheduled, and your UPI app lists the OpenAI/ChatGPT mandate as revoked or paused.',
        proof: 'Save screenshots of both screens.',
      },
      'Card e-mandate': {
        confirmation: 'ChatGPT Billing shows cancellation scheduled and your bank app confirms the mandate is stopped.',
        proof: 'Save screenshots of both confirmations.',
      },
      ...DEFAULT_CONFIRMATION('ChatGPT'),
      'Netbanking SI': {
        confirmation: 'ChatGPT Billing shows cancellation scheduled and your bank portal shows the mandate stopped.',
        proof: 'Save screenshots of both confirmations.',
      },
    },
    whatHappensNext: {
      access:
        'You keep your paid ChatGPT features until the end of your current billing cycle.',
      refunds:
        'Cancelling stops future renewals and does not automatically issue a refund. For web or Google Play billing, contact OpenAI Support via the chat widget on help.openai.com (unused individual subscriptions are generally only considered if requested within 7 days of the charge). For Apple billing, use reportaproblem.apple.com.',
    },
    stillCharged: {
      steps: [
        'Check which platform billed you — chatgpt.com (OpenAI), Google Play, or Apple.',
        'If billed by Apple, request a refund at reportaproblem.apple.com.',
        'If you cannot access the email on the account, contact OpenAI Support on help.openai.com with the last 4 digits and expiry date of the card used.',
      ],
      complaintMessage:
        'Hello, I cancelled my ChatGPT subscription on [date], but I was charged [amount] on [charge date] via [payment method / last 4 digits]. My account email is [your email]. I have attached my cancellation screenshot. Please confirm cancellation and review this charge for a refund.',
    },
  },

  canva: {
    slug: 'canva',
    name: 'Canva',
    category: 'Software',
    verified: true,
    lastChecked: '1 Jan 2027',
    note: '',
    cancelWays: ['Website (canva.com)', 'UPI', 'Card', 'Google Play', 'Apple'],
    officialHelpUrl: 'https://www.canva.com/help/',
    officialHelpLabel: 'Canva Help Center',
    stepsByMethod: {
      'Direct Billing': [
        'Go to canva.com and sign in to the account or team with the paid plan.',
        'Click the **Settings** gear icon (or your profile picture → **Settings**).',
        'In the left menu, select **Billing & plans** (or **Billing** / **Subscriptions**).',
        'Next to your active plan, click the **…** (three dots) icon and choose **Cancel plan** (or **Cancel subscription**).',
        'Select a reason and confirm until you reach the final confirmation screen.',
      ],
      'UPI AutoPay': [
        'Go to canva.com → **Settings** → **Billing** → **Cancel plan** until confirmed.',
        ...UPI_AUTOPAY_REVOKE_STEPS('Canva'),
      ],
      'Card e-mandate': [
        'Go to canva.com → **Settings** → **Billing** → **Cancel plan** until confirmed.',
        CARD_MANDATE_STOP_STEP('Canva'),
      ],
      'Google Play': GOOGLE_PLAY_STEPS('Canva'),
      'Apple Subscriptions': APPLE_STEPS('Canva'),
      'Netbanking SI': [
        'Go to canva.com → **Settings** → **Billing** → **Cancel plan** until confirmed.',
        NETBANKING_STOP_STEP('Canva'),
      ],
    },
    methodNotes: {
      'Direct Billing':
        'Canva may offer to pause your plan for 3 months instead of cancelling. Choose **Cancel plan** / **Cancel subscription** if you want to stop renewals. Deleting the app does not cancel your plan.',
    },
    checkItWorked: {
      'Direct Billing': {
        confirmation: 'The Billing tab shows your plan will end at the close of the billing period (and you receive a confirmation email).',
        proof: 'Save a screenshot of the confirmation screen and keep the cancellation email from Canva.',
      },
      'UPI AutoPay': {
        confirmation: 'Canva shows your end date and your UPI app shows the Canva mandate as revoked or paused.',
        proof: 'Save screenshots of both screens.',
      },
      'Card e-mandate': {
        confirmation: 'Canva shows your end date and your bank app confirms the mandate is stopped.',
        proof: 'Save screenshots of both confirmations.',
      },
      ...DEFAULT_CONFIRMATION('Canva'),
      'Netbanking SI': {
        confirmation: 'Canva shows your end date and your bank portal shows the mandate stopped.',
        proof: 'Save screenshots of both confirmations.',
      },
    },
    whatHappensNext: {
      access:
        'You keep access to paid Canva features until the end of your current billing period.',
      refunds:
        'Canva states subscriptions are generally non-refundable once billed, though support reviews requests case by case. For Apple or Google Play charges, request a refund directly through reportaproblem.apple.com or Google Play.',
    },
    stillCharged: {
      steps: [
        'Check if you have more than one Canva account or team with a separate paid plan.',
        'Check whether your receipt came from Apple or Google Play rather than Canva directly.',
        'Open a ticket through the Canva Help Center with your invoice/receipt ID and cancellation screenshot.',
      ],
      complaintMessage:
        'Hello, I cancelled my Canva plan on [date], but I was charged [amount] on [charge date] via [payment method / last 4 digits]. My account email is [your email] and invoice ID is [invoice ID]. I have attached my cancellation screenshot. Please confirm cancellation and review this charge for a refund.',
    },
  },

  'google-one': {
    slug: 'google-one',
    name: 'Google One',
    category: 'Cloud',
    verified: true,
    lastChecked: '1 Jan 2027',
    note: '',
    cancelWays: ['App / website (one.google.com)', 'UPI', 'Card', 'Google Play', 'Apple'],
    officialHelpUrl: 'https://support.google.com/googleone/answer/9056360',
    officialHelpLabel: 'Google One Help — Cancel your membership',
    stepsByMethod: {
      'Direct Billing': [
        'Go to one.google.com (or open the Google One app) and sign in.',
        'Open **Menu** → **Settings**.',
        'Click or tap **Cancel membership**.',
        'Click or tap **Cancel membership** again (or **Confirm Cancel membership**) to finish.',
      ],
      'UPI AutoPay': [
        'Go to one.google.com → **Settings** → **Cancel membership** and confirm.',
        ...UPI_AUTOPAY_REVOKE_STEPS('Google One / Google'),
      ],
      'Card e-mandate': [
        'Go to one.google.com → **Settings** → **Cancel membership** and confirm.',
        CARD_MANDATE_STOP_STEP('Google One / Google'),
      ],
      'Google Play': GOOGLE_PLAY_STEPS('Google One'),
      'Apple Subscriptions': APPLE_STEPS('Google One'),
      'Netbanking SI': [
        'Go to one.google.com → **Settings** → **Cancel membership** and confirm.',
        NETBANKING_STOP_STEP('Google One / Google'),
      ],
    },
    checkItWorked: {
      'Direct Billing': {
        confirmation: 'Google One Settings shows your membership is cancelled and displays the date your extra storage ends.',
        proof: 'Save a screenshot of the Settings confirmation screen and keep the email from Google One.',
      },
      'UPI AutoPay': {
        confirmation: 'Google One shows cancellation confirmed and your UPI app lists the Google mandate as revoked or paused.',
        proof: 'Save screenshots of both screens.',
      },
      'Card e-mandate': {
        confirmation: 'Google One shows cancellation confirmed and your bank app confirms the mandate is stopped.',
        proof: 'Save screenshots of both confirmations.',
      },
      ...DEFAULT_CONFIRMATION('Google One'),
      'Netbanking SI': {
        confirmation: 'Google One shows cancellation confirmed and your bank portal shows the mandate stopped.',
        proof: 'Save screenshots of both confirmations.',
      },
    },
    whatHappensNext: {
      access:
        'You keep your extra storage and member benefits until the end of your current paid billing cycle. After that, your account drops back to the free 15 GB limit. If you are using more than 15 GB, you cannot send/receive Gmail, upload to Google Drive, or back up new Google Photos until you free up space.',
      refunds:
        'In most countries and regions, Google One storage purchases are non-refundable. If you subscribed through Apple or Google Play, check that store’s refund rules.',
    },
    stillCharged: {
      steps: [
        'Check if another Google Account on your phone holds an active Google One plan.',
        'Check whether Apple or Google Play billed you.',
        'Revoke any active Google recurring mandate in your UPI app or bank app.',
      ],
      complaintMessage:
        'Hello, I cancelled my Google One membership on [date], but I was charged [amount] on [charge date] via [payment method / last 4 digits]. My Google Account email is [your email]. I have attached my cancellation screenshot. Please confirm cancellation and review this charge.',
    },
  },

  'icloud-plus': {
    slug: 'icloud-plus',
    name: 'iCloud+',
    category: 'Cloud',
    verified: true,
    lastChecked: '1 Jan 2027',
    note: '',
    cancelWays: ['iPhone / iPad Settings', 'UPI / Card (via Apple)'],
    officialHelpUrl: 'https://support.apple.com/en-in/118428',
    officialHelpLabel: 'Apple Support — Cancel a subscription',
    stepsByMethod: {
      'Direct Billing': [
        'On iOS 18.4 or later: open **Settings** → tap your **name** → **Subscriptions** → **iCloud+** → **Cancel Subscription**.',
        'On iOS 18 to 18.3: open **Settings** → tap your **name** → **iCloud** → **Manage Plan** → **Downgrade Options** → choose Free (5 GB) → **Done**.',
        'On iOS 17 or earlier: open **Settings** → tap your **name** → **iCloud** → **Manage Account Storage** → **Change Storage Plan** → **Downgrade Options** → **Done**.',
      ],
      'UPI AutoPay': [
        'Cancel or downgrade iCloud+ in **Settings** → **[Your Name]** → **Subscriptions** → **iCloud+** → **Cancel Subscription** (or via **iCloud** → **Manage Plan** → **Downgrade Options** on older iOS).',
        ...UPI_AUTOPAY_REVOKE_STEPS('Apple'),
      ],
      'Card e-mandate': [
        'Cancel or downgrade iCloud+ in **Settings** → **[Your Name]** → **Subscriptions** → **iCloud+** → **Cancel Subscription**.',
        CARD_MANDATE_STOP_STEP('Apple'),
      ],
      'Google Play': [
        'iCloud+ is billed through Apple, not Google Play. If you want to cancel, follow the **Apple** tab on an iPhone or iPad, or sign in at reportaproblem.apple.com.',
      ],
      'Apple Subscriptions': [
        'Open the **Settings** app on your iPhone or iPad.',
        'Tap your **name** (Apple Account) at the top.',
        'On iOS 18.4 or later, tap **Subscriptions** → **iCloud+** → **Cancel Subscription**.',
        'On older iOS versions, tap **iCloud** → **Manage Plan** (or **Manage Account Storage** → **Change Storage Plan**) → **Downgrade Options** → select the free 5 GB plan → **Done**.',
      ],
      'Netbanking SI': [
        'Cancel or downgrade iCloud+ inside iPhone/iPad **Settings** first.',
        NETBANKING_STOP_STEP('Apple'),
      ],
    },
    checkItWorked: {
      'Direct Billing': {
        confirmation: 'Your iCloud+ plan shows as cancelled / set to downgrade to 5 GB free on your next billing date.',
        proof: 'Save a screenshot showing the expiration or downgrade date.',
      },
      'UPI AutoPay': {
        confirmation: 'iCloud+ shows cancelled/downgraded and your UPI app lists the Apple mandate as revoked or paused.',
        proof: 'Save screenshots of both screens.',
      },
      'Card e-mandate': {
        confirmation: 'iCloud+ shows cancelled/downgraded and your bank app confirms the mandate is stopped.',
        proof: 'Save screenshots of both confirmations.',
      },
      'Apple Subscriptions': {
        confirmation: 'In Settings → Subscriptions (or iCloud → Manage Plan), iCloud+ shows your expiration/downgrade date instead of a renewal date.',
        proof: 'Save a screenshot showing the expiration/downgrade date.',
      },
    },
    whatHappensNext: {
      access:
        'If your stored data exceeds the free 5 GB plan after expiry, iCloud stops syncing and updating photos, files, and backups until you free up space. You also lose iCloud+ features such as Hide My Email, Private Relay, and HomeKit Secure Video.',
      refunds:
        'To request a refund from Apple, go to reportaproblem.apple.com, sign in, choose **I’d like to** → **Request a refund**, select the iCloud+ charge, and click **Submit**. Apple states refund decisions typically take 24 to 48 hours.',
    },
    stillCharged: {
      steps: [
        'Check if another Apple Account in your family has an active iCloud+ plan.',
        'Go to reportaproblem.apple.com to request a refund directly from Apple.',
        'Revoke any active Apple autopay mandate inside your UPI or bank app if needed.',
      ],
      complaintMessage:
        'Hello, I cancelled or downgraded my iCloud+ plan on [date], but I was charged [amount] on [charge date] via [payment method / last 4 digits]. My Apple Account email is [your email]. I have attached my cancellation screenshot. Please confirm cancellation and review this charge for a refund.',
    },
  },
};

export const CANCEL_GUIDES: CancelGuide[] = INDIAN_QUICK_ADD_APPS.map((app) => {
  const slug = slugifyGuideName(app.name);
  if (slug in VERIFIED_GUIDES_BY_SLUG) {
    return VERIFIED_GUIDES_BY_SLUG[slug];
  }
  return {
    slug,
    name: app.name,
    category: app.category,
    verified: false,
    lastChecked: '',
    note: DEFAULT_NOTE,
    cancelWays: ['Gym desk / app', 'UPI', 'Card', 'Google Play', 'Apple'],
    stepsByMethod: buildDefaultStepsByMethod(),
  };
});

export function findGuideBySlug(rawSlug: string): CancelGuide | undefined {
  let decoded = rawSlug;
  try {
    decoded = decodeURIComponent(rawSlug);
  } catch {
    decoded = rawSlug;
  }
  const normalized = slugifyGuideName(decoded);
  return CANCEL_GUIDES.find((g) => g.slug === normalized);
}

export function findGuideForSubscriptionName(name: string): CancelGuide | undefined {
  const normalized = slugifyGuideName(name);
  if (!normalized) return undefined;
  return (
    CANCEL_GUIDES.find((g) => g.slug === normalized) ||
    CANCEL_GUIDES.find(
      (g) => normalized.includes(g.slug) || g.slug.includes(normalized)
    )
  );
}

export function getStepsForMethod(
  guide: CancelGuide | undefined,
  method: PaymentRail | PayViaMethod
): string[] {
  const rail: PaymentRail = (PAYMENT_RAILS as readonly string[]).includes(method)
    ? (method as PaymentRail)
    : payViaToPaymentRail(method as PayViaMethod);
  if (guide && rail in guide.stepsByMethod) {
    return guide.stepsByMethod[rail];
  }
  return PAYMENT_RAIL_META[rail].steps;
}
