interface ByeFeeLogoProps {
  className?: string;
}

/**
 * Renders the cropped, optimized ByeFee transparent wordmark (5.7 KB WebP, PNG fallback).
 */
export function ByeFeeLogo({ className = 'h-[19px]' }: ByeFeeLogoProps) {
  return (
    <picture className="inline-flex items-center shrink-0">
      <source srcSet="/assets/byefee-logo.webp" type="image/webp" />
      <img
        src="/assets/byefee-logo.png"
        alt="ByeFee"
        width={400}
        height={122}
        draggable={false}
        decoding="async"
        className={`byefee-logo block w-auto select-none shrink-0 ${className}`}
      />
    </picture>
  );
}
