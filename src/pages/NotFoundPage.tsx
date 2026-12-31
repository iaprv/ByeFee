import { AppShell } from '../components/AppShell';

export function NotFoundPage() {
  return (
    <AppShell
      title="Page not found"
      intro="The address you opened doesn’t exist or may have moved."
    >
      <div className="liquid-glass-card rounded-[20px] p-6 sm:p-8 flex flex-wrap items-center gap-3 max-w-xl">
        <a
          href="#home"
          className="liquid-glass-cta inline-flex items-center justify-center rounded-[12px] px-4 py-2.5 text-[14px] font-medium text-white"
        >
          Home
        </a>
        <a
          href="#/guides"
          className="liquid-glass-btn-subtle inline-flex items-center justify-center rounded-[12px] px-4 py-2.5 text-[14px] font-medium text-black"
        >
          Cancel guides
        </a>
        <a
          href="#/dashboard"
          className="liquid-glass-btn-subtle inline-flex items-center justify-center rounded-[12px] px-4 py-2.5 text-[14px] font-medium text-black"
        >
          Dashboard
        </a>
      </div>
    </AppShell>
  );
}
