import { ByeFeeLogo } from './ByeFeeLogo';

export function Footer() {
  return (
    <footer className="max-w-[1600px] mx-auto px-4 sm:px-10 lg:px-16 xl:px-24 pt-9 sm:pt-12 pb-20 sm:pb-24 border-t border-black/[0.08]">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 sm:gap-8">
        <div>
          <a
            href="/"
            aria-label="ByeFee Home"
            className="inline-flex items-center transition-opacity duration-150 hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black rounded-sm"
          >
            <ByeFeeLogo className="h-[18px] sm:h-[22px]" />
          </a>
          <p className="text-[11px] sm:text-[12px] text-black mt-1.5 sm:mt-2">
            © 2026 ByeFee. All rights reserved.
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-x-5 sm:gap-x-7 gap-y-2.5 sm:gap-y-3 text-[12px] sm:text-[13px] font-medium text-black"
        >
          <a href="/dashboard" className="apple-link">
            My list
          </a>
          <a href="/faq" className="apple-link">
            FAQ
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
