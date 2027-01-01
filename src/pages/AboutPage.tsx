import { BellRing, CalendarClock, Instagram, Linkedin, ShieldCheck, Wallet } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import LinkButton from '@/components/ui/link-button';
import { ByeFeeLogo } from '../components/ByeFeeLogo';
import { prefetchRoute } from '../lib/routePrefetch';

const CARD = 'liquid-glass-card rounded-[20px] p-6 sm:p-8';

const STRUGGLES = [
  {
    icon: CalendarClock,
    title: 'Forgotten free trials',
    body: 'Signing up for a 7-day trial for a college project or a weekend watch is easy—remembering to cancel it before a busy week of classes and deadlines is the hard part.',
  },
  {
    icon: BellRing,
    title: 'Silent automatic payments',
    body: 'Small recurring charges blend into the background until you check your balance at the end of the month and wonder where half your budget went.',
  },
  {
    icon: ShieldCheck,
    title: 'No inbox or bank access',
    body: 'Fixing forgotten renewals shouldn’t mean handing over your email password, bank logins, or UPI credentials. ByeFee works with what you choose to add.',
  },
];

const PRINCIPLES = [
  {
    title: 'Cancel-by dates first',
    body: 'See which trial or automatic payment is coming up next instead of searching bank messages.',
  },
  {
    title: 'Honest trial follow-ups',
    body: 'When a trial ends, ByeFee separates it out and simply asks if you kept it or cancelled it—no silent assumptions.',
  },
  {
    title: 'Built for tight monthly budgets',
    body: 'Track your average monthly spend against your budget with clear heads-ups once you cross 80% and 100%.',
  },
  {
    title: 'Private by default',
    body: 'Receipt scans run right inside your browser, and cancellation proofs stay on your device.',
  },
];

export function AboutPage() {
  return (
    <AppShell
      title="About ByeFee"
      intro="Built by Apoorv Singh, a first-year student who kept forgetting free trials and surprise automatic payments."
    >
      <section aria-label="Creator story" className={`${CARD} mb-6`}>
        <div className="grid md:grid-cols-[240px_1fr] gap-6 sm:gap-8 items-start">
          <div className="flex md:flex-col items-center md:items-start gap-4">
            <div className="apoorv-pfp-frame w-20 h-20 sm:w-24 sm:h-24 rounded-[22px] overflow-hidden flex items-center justify-center shrink-0">
              <img
                src="/assets/creator-avatar.webp"
                alt="Apoorv Singh"
                width={96}
                height={96}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover object-center select-none pointer-events-none"
                draggable={false}
              />
            </div>
            <div>
              <h2 className="font-display font-bold text-[22px] text-black leading-tight">
                Apoorv Singh
              </h2>
              <p className="text-[12px] text-black/75 mt-1">
                First-year student · Creator of ByeFee
              </p>
              <div className="mt-3 hidden md:block">
                <ByeFeeLogo className="h-[18px]" />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  href="https://www.instagram.com/iaprv/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Connect with Apoorv Singh on Instagram @iaprv"
                  className="liquid-glass-btn-subtle inline-flex items-center gap-1.5 rounded-full px-3 h-9 text-[12.5px] font-medium text-black whitespace-nowrap"
                >
                  <Instagram className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>@iaprv</span>
                </a>
                <a
                  href="https://www.linkedin.com/in/iaprv"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Connect with Apoorv Singh on LinkedIn"
                  className="liquid-glass-btn-subtle inline-flex items-center gap-1.5 rounded-full px-3 h-9 text-[12.5px] font-medium text-black whitespace-nowrap"
                >
                  <Linkedin className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>LinkedIn</span>
                </a>
              </div>
            </div>
          </div>

          <div className="space-y-4 text-[15px] sm:text-[16px] leading-[1.65] text-black">
            <p>
              Hi, I&apos;m Apoorv Singh. Like a lot of first-year students, I suddenly had to
              manage my own pocket money, college expenses, and a growing pile of app
              subscriptions—all while trying to keep up with lectures, assignments, and exams.
            </p>
            <p>
              My biggest headache wasn&apos;t paying for apps I actually used. It was memorizing
              when a free trial was about to turn into a paid plan, or forgetting which automatic payments
              were still quietly running in the background. By the time a debit message showed up,
              the money had already left my account.
            </p>
            <p>
              I tried keeping mental notes and messy lists, and I didn&apos;t want to connect my
              inbox or bank details to another app just to avoid one charge. So I built
              ByeFee—a simple, private place to keep every trial, automatic payment, cancel-by
              date, and monthly budget in one calm view.
            </p>
          </div>
        </div>
      </section>

      <section aria-label="Why ByeFee exists" className="mb-6">
        <div className="grid md:grid-cols-3 gap-4 sm:gap-5">
          {STRUGGLES.map((item, idx) => {
            const Icon = item.icon;
            const useYellow = idx === 1;
            return (
              <article key={item.title} className="liquid-glass-card rounded-[20px] p-6">
                <div
                  className={`w-10 h-10 rounded-[12px] flex items-center justify-center mb-4 ${
                    useYellow ? 'accent-yellow-solid' : 'accent-blue-solid'
                  }`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="font-display font-bold text-[19px] text-black mb-2">
                  {item.title}
                </h3>
                <p className="text-[14px] leading-[1.6] text-black">{item.body}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section aria-label="How ByeFee helps" className={`${CARD} mb-6`}>
        <div className="flex items-center gap-2.5 mb-5">
          <Wallet className="w-5 h-5 accent-blue-icon" aria-hidden="true" />
          <h2 className="font-display font-bold text-[22px] text-black">
            What I wanted in a tracker
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 gap-x-8 gap-y-5">
          {PRINCIPLES.map((item) => (
            <div key={item.title} className="border-t border-black/12 pt-4">
              <h3 className="font-display font-bold text-[16px] text-black mb-1">
                {item.title}
              </h3>
              <p className="text-[14px] leading-[1.6] text-black">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section
        aria-label="Get started"
        className={`${CARD} flex flex-col sm:flex-row sm:items-center justify-between gap-5`}
      >
        <div>
          <h2 className="font-display font-bold text-[21px] text-black">
            Never get surprised by a renewal again.
          </h2>
          <p className="text-[14px] leading-[1.55] text-black mt-1">
            Track your trials, automatic payments, and monthly budget—or share feedback on how ByeFee can
            be even more useful.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3.5 shrink-0">
          <LinkButton
            href="/dashboard"
            btnText="Open Dashboard"
            mobileText="Open Dashboard"
            textColor="currentColor"
            hoverColor="currentColor"
            clickedColor="currentColor"
            compact={false}
            liquidGlass
            onMouseEnter={() => prefetchRoute('/dashboard')}
            onFocus={() => prefetchRoute('/dashboard')}
            iconClassName="size-4 max-[1025px]:size-4 max-md:size-4"
            className="inline-flex items-center justify-center rounded-full px-6 h-12 text-[14px] sm:text-[15px] max-[1025px]:text-[14px] max-md:text-[14px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
          />
          <LinkButton
            href="/help"
            btnText="Share feedback"
            mobileText="Share feedback"
            textColor="currentColor"
            hoverColor="var(--accent-blue)"
            clickedColor="var(--accent-blue)"
            compact={false}
            onMouseEnter={() => prefetchRoute('/help')}
            onFocus={() => prefetchRoute('/help')}
            iconClassName="size-4 max-[1025px]:size-4 max-md:size-4"
            className="liquid-glass-btn-subtle inline-flex items-center justify-center rounded-full px-5 h-12 text-[14px] max-[1025px]:text-[14px] max-md:text-[14px] font-medium text-black"
          />
        </div>
      </section>
    </AppShell>
  );
}
