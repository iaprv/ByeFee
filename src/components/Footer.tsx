import { ByeFeeLogo } from './ByeFeeLogo';

export function Footer() {
  return (
    <footer className="max-w-[1600px] mx-auto px-6 sm:px-10 lg:px-16 xl:px-24 pt-12 pb-14 border-t border-black/[0.08]">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-8">
        <div>
          <a
            href="/"
            aria-label="ByeFee Home"
            className="inline-flex items-center transition-opacity duration-150 hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black rounded-sm"
          >
            <ByeFeeLogo className="h-[22px]" />
          </a>
          <p className="text-[12px] text-black mt-2">
            © 2026 ByeFee. All rights reserved.
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-x-7 gap-y-3 text-[13px] font-medium text-black"
        >
          <a href="/dashboard" className="apple-link">
            My list
          </a>
          <a href="/how-it-works" className="apple-link">
            How it works
          </a>
          <a href="/calendar" className="apple-link">
            Calendar
          </a>
          <a href="/pricing" className="apple-link">
            Pricing
          </a>
          <a href="/about" className="apple-link">
            About
          </a>
          <a href="/guides" className="apple-link">
            Guides
          </a>
          <a href="/help" className="apple-link">
            Help
          </a>
          <a href="/contact" className="apple-link">
            Contact
          </a>
          <a href="/report-bug" className="apple-link">
            Report a bug
          </a>
          <a href="/privacy" className="apple-link">
            Privacy
          </a>
          <a href="/terms" className="apple-link">
            Terms
          </a>
        </nav>
      </div>
    </footer>
  );
}
