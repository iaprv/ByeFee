import { Plus } from 'lucide-react';
import React from 'react';
import { GlassSegments, type GlassSegmentItem } from './GlassSegments';

export type AppSectionKey = 'dashboard' | 'calendar' | 'reminders' | 'profile';

const APP_TABS: GlassSegmentItem[] = [
  { key: 'dashboard', label: 'My list', href: '/dashboard' },
  { key: 'calendar', label: 'Calendar', href: '/calendar' },
  { key: 'reminders', label: 'Reminders', href: '/reminders' },
  { key: 'profile', label: 'Profile', href: '/profile' },
];

export function AppSectionTabs({
  active,
  onAdd,
}: {
  active: AppSectionKey;
  onAdd?: () => void;
}) {
  const activeIndex = APP_TABS.findIndex((t) => t.key === active);

  return (
    <div className="max-w-[1100px] mx-auto px-3 sm:px-6 lg:px-10 pt-10 sm:pt-14 lg:pt-16">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-8 sm:mb-10">
        <GlassSegments
          asNav
          variant="ink"
          size="sm"
          sounds
          ariaLabel="App sections"
          items={APP_TABS}
          activeIndex={activeIndex}
          className="max-w-full"
        />
        {onAdd && active !== 'dashboard' && (
          <button
            type="button"
            onClick={onAdd}
            className="liquid-glass-cta min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-[12px] px-4 py-2 text-[13.5px] font-medium text-white cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add subscription</span>
          </button>
        )}
      </div>
    </div>
  );
}

interface AppShellProps {
  active?: AppSectionKey;
  title: string;
  intro?: string;
  children: React.ReactNode;
}

export function AppShell({ active, title, intro, children }: AppShellProps) {
  const tabsShownAbove = Boolean(active);

  return (
    <section
      className={`max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-10 ${
        tabsShownAbove ? '' : 'pt-10 sm:pt-14 lg:pt-16 '
      }pb-20 sm:pb-24 min-h-[70vh]`}
    >
      <h1 className="font-display font-bold text-[clamp(2.2rem,4vw,3.25rem)] leading-[1.06] tracking-[-0.035em] text-black mb-3">
        {title}
      </h1>
      {intro && (
        <p className="text-[16px] leading-[1.6] text-black max-w-[60ch] mb-8">
          {intro}
        </p>
      )}
      {children}
    </section>
  );
}
