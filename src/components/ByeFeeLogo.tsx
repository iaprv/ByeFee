interface ByeFeeLogoProps {
  className?: string;
}

/**
 * Renders the cropped, optimized ByeFee transparent wordmark (16 KB, 802x244).
 */
export function ByeFeeLogo({ className = 'h-[19px]' }: ByeFeeLogoProps) {
  return (
    <img
      src="/assets/byefee-logo.png"
      alt="ByeFee"
      width={802}
      height={244}
      draggable={false}
      decoding="async"
      className={`byefee-logo block w-auto select-none shrink-0 ${className}`}
    />
  );
}
