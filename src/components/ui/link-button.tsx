"use client";

import { ArrowRight } from "lucide-react";
import {
  type ComponentPropsWithoutRef,
  type ComponentType,
  type MouseEvent,
  type MouseEventHandler,
} from "react";
import { cn } from "@/lib/utils";

const DEFAULT_HREF = "#";

export interface LinkButtonOwnProps {
  btnText?: string;
  mobileText?: string;
  textColor?: string;
  hoverColor?: string;
  clickedColor?: string;
  href?: string;
  className?: string;
  linkProps?: Partial<ComponentPropsWithoutRef<"a">>;
  icon?: ComponentType<{ className?: string }>;
  iconClassName?: string;
  showIcon?: boolean;
  underlineHeight?: number;
  transitionDuration?: number;
  disableNavigation?: boolean;
  /** Kept for compatibility across callers; renders plain solid button style. */
  compact?: boolean;
  /** Kept for compatibility across callers; renders solid high-contrast button without glass/blur. */
  liquidGlass?: boolean;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
}

export type LinkButtonProps = LinkButtonOwnProps &
  Omit<ComponentPropsWithoutRef<"a">, "href" | "onClick" | keyof LinkButtonOwnProps>;

export default function LinkButton({
  btnText = "Continue",
  mobileText,
  textColor,
  hoverColor: _hoverColor,
  clickedColor: _clickedColor,
  href = DEFAULT_HREF,
  className = "",
  linkProps = {},
  icon: Icon = ArrowRight,
  iconClassName = "size-4",
  showIcon = true,
  underlineHeight: _underlineHeight,
  transitionDuration: _transitionDuration,
  disableNavigation = false,
  compact: _compact,
  liquidGlass = false,
  onClick,
  ...props
}: LinkButtonProps) {
  const onLinkClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (disableNavigation) {
      event.preventDefault();
    }
    onClick?.(event);
  };

  const displayText = btnText || mobileText || "";
  const showSrHref = Boolean(href && href !== DEFAULT_HREF && !disableNavigation);

  return (
    <a
      href={href}
      {...linkProps}
      {...props}
      onClick={onLinkClick}
      className={cn(
        "inline-flex items-center justify-center gap-2 w-fit cursor-pointer leading-[1.2] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black",
        liquidGlass
          ? "liquid-glass-cta rounded-full px-5 min-h-[44px] font-medium"
          : "hover:underline underline-offset-4 active:scale-[0.98] transition-transform duration-75",
        className
      )}
      style={textColor && !liquidGlass ? { color: textColor, ...props.style } : props.style}
    >
      <span>{displayText}</span>
      {showSrHref && <span className="sr-only">About {href}</span>}
      {showIcon && Icon && <Icon className={cn("size-4 shrink-0", iconClassName)} aria-hidden="true" />}
    </a>
  );
}
