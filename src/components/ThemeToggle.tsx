import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTheme } from '../context/ThemeContext';

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let rafId: number | null = null;
    const update = () => {
      rafId = null;
      const next = window.scrollY > 18;
      setScrolled((prev) => (prev === next ? prev : next));
    };
    const onScroll = () => {
      if (rafId === null) rafId = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      data-scrolled={scrolled ? 'true' : 'false'}
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={isDark}
      title={isDark ? 'Light mode' : 'Dark mode'}
      className="fixed top-[calc(max(14px,env(safe-area-inset-top))+2px)] sm:top-[22px] right-3 sm:right-6 z-[60] h-[44px] w-[44px] sm:h-[52px] sm:w-[52px] rounded-full liquid-glass-nav inline-flex items-center justify-center cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black text-black hover:scale-[1.03] active:scale-[0.96]"
    >
      {isDark ? (
        <Sun className="w-[18px] h-[18px] sm:w-[20px] sm:h-[20px] accent-yellow-icon" aria-hidden="true" />
      ) : (
        <Moon className="w-[18px] h-[18px] sm:w-[20px] sm:h-[20px] accent-blue-icon" aria-hidden="true" />
      )}
    </button>
  );
}
