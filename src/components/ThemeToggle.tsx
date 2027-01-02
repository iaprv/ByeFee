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
      className="fixed top-[calc(max(10px,env(safe-area-inset-top))+1px)] sm:top-[21px] right-2.5 sm:right-6 z-[60] h-[34px] w-[34px] sm:h-[44px] sm:w-[44px] rounded-full liquid-glass-nav inline-flex items-center justify-center cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black text-black hover:scale-[1.03] active:scale-[0.96]"
    >
      {isDark ? (
        <Sun className="w-[15px] h-[15px] sm:w-[20px] sm:h-[20px] accent-yellow-icon" aria-hidden="true" />
      ) : (
        <Moon className="w-[15px] h-[15px] sm:w-[20px] sm:h-[20px] accent-blue-icon" aria-hidden="true" />
      )}
    </button>
  );
}
