import { ArrowUpRight, Plus } from 'lucide-react';
import { type MouseEvent } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type ButtonWithIconSize = 'sm' | 'md' | 'lg';
export type ButtonWithIconType = 'arrow' | 'plus';
export type ButtonWithIconTone = 'dark' | 'light';

export interface ButtonWithIconProps {
  label: string;
  href?: string;
  onClick?: (e: MouseEvent<HTMLElement>) => void;
  onMouseEnter?: () => void;
  onFocus?: () => void;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  size?: ButtonWithIconSize;
  icon?: ButtonWithIconType;
  tone?: ButtonWithIconTone;
  fullWidth?: boolean;
  newTab?: boolean;
  className?: string;
  ariaLabel?: string;
}

const SIZE_STYLES: Record<
  ButtonWithIconSize,
  {
    root: string;
    circle: string;
    iconSize: number;
  }
> = {
  sm: {
    root: 'h-8 text-[12px] sm:text-[12.5px] ps-3.5 pe-9 hover:ps-9 hover:pe-3.5 focus-visible:ps-9 focus-visible:pe-3.5',
    circle: 'w-6 h-6 right-1 group-hover:right-[calc(100%-28px)] group-focus-visible:right-[calc(100%-28px)]',
    iconSize: 13,
  },
  md: {
    root: 'h-12 text-sm sm:text-[15px] ps-6 pe-14 hover:ps-14 hover:pe-6 focus-visible:ps-14 focus-visible:pe-6',
    circle: 'w-10 h-10 right-1 group-hover:right-[calc(100%-44px)] group-focus-visible:right-[calc(100%-44px)]',
    iconSize: 16,
  },
  lg: {
    root: 'h-[52px] text-[15px] sm:text-[16px] ps-6 pe-[60px] hover:ps-[60px] hover:pe-6 focus-visible:ps-[60px] focus-visible:pe-6',
    circle: 'w-11 h-11 right-1 group-hover:right-[calc(100%-48px)] group-focus-visible:right-[calc(100%-48px)]',
    iconSize: 18,
  },
};

const TONE_STYLES: Record<
  ButtonWithIconTone,
  {
    root: string;
    circle: string;
  }
> = {
  dark: {
    root: 'bg-black text-white hover:bg-neutral-900 shadow-[0_8px_22px_-12px_rgba(0,0,0,0.48)]',
    circle: 'bg-white text-black',
  },
  light: {
    root: 'bg-white text-black border border-black/15 hover:bg-neutral-50 shadow-[0_8px_22px_-16px_rgba(0,0,0,0.18)]',
    circle: 'bg-black text-white',
  },
};

export function ButtonWithIcon({
  label,
  href,
  onClick,
  onMouseEnter,
  onFocus,
  type = 'button',
  disabled = false,
  size = 'md',
  icon = 'arrow',
  tone = 'dark',
  fullWidth = false,
  newTab = false,
  className,
  ariaLabel,
}: ButtonWithIconProps) {
  const s = SIZE_STYLES[size];
  const t = TONE_STYLES[tone];

  const rootClassName = cn(
    'relative inline-flex items-center justify-center font-medium rounded-full p-1 group transition-all duration-500 motion-reduce:transition-none overflow-hidden cursor-pointer select-none whitespace-nowrap active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black disabled:opacity-55 disabled:pointer-events-none',
    fullWidth ? 'w-full' : 'w-fit',
    s.root,
    t.root,
    className
  );

  const circleClassName = cn(
    'absolute rounded-full flex items-center justify-center transition-all duration-500 motion-reduce:transition-none pointer-events-none',
    s.circle,
    icon === 'plus'
      ? 'group-hover:rotate-90 group-focus-visible:rotate-90'
      : 'group-hover:rotate-45 group-focus-visible:rotate-45',
    t.circle
  );

  const content = (
    <>
      <span className="relative z-10 truncate transition-all duration-500 motion-reduce:transition-none">
        {label}
      </span>
      <span aria-hidden="true" className={circleClassName}>
        {icon === 'plus' ? (
          <Plus size={s.iconSize} strokeWidth={2.2} />
        ) : (
          <ArrowUpRight size={s.iconSize} strokeWidth={2.2} />
        )}
      </span>
    </>
  );

  if (href) {
    return (
      <a
        href={href}
        target={newTab ? '_blank' : undefined}
        rel={newTab ? 'noopener noreferrer' : undefined}
        aria-label={ariaLabel}
        onMouseEnter={onMouseEnter}
        onFocus={onFocus}
        onClick={onClick}
        className={rootClassName}
      >
        {content}
      </a>
    );
  }

  return (
    <Button
      type={type}
      disabled={disabled}
      aria-label={ariaLabel}
      onMouseEnter={onMouseEnter}
      onFocus={onFocus}
      onClick={onClick}
      className={rootClassName}
    >
      {content}
    </Button>
  );
}

export default ButtonWithIcon;
