import React from 'react';

export type AppSectionKey = 'dashboard';

export function AppSectionTabs(_props: {
  active: AppSectionKey;
  onAdd?: () => void;
}) {
  return null;
}

interface AppShellProps {
  active?: AppSectionKey;
  title: string;
  intro?: string;
  children: React.ReactNode;
}

export function AppShell({ title, intro, children }: AppShellProps) {
  return (
    <section className="max-w-[1100px] mx-auto px-3.5 sm:px-6 lg:px-10 pt-10 sm:pt-14 lg:pt-16 pb-28 sm:pb-28 min-h-[70vh]">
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
