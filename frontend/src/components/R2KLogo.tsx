interface R2KLogoProps {
  showFullName?: boolean;
  size?: 'sm' | 'md';
}

/**
 * R2K Heritage Tram-Ticket & Route Emblem.
 * Flat print-stamp vector in Kolkata terracotta, warm paper, brass, and tram green.
 */
export function R2KMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="2"
        y="2"
        width="32"
        height="32"
        rx="9"
        fill="#C84B31"
        stroke="#18201D"
        strokeOpacity="0.18"
        strokeWidth="1.5"
      />
      <rect
        x="4.75"
        y="4.75"
        width="26.5"
        height="26.5"
        rx="6.5"
        stroke="#E5A93C"
        strokeOpacity="0.55"
        strokeWidth="1"
      />
      <text
        x="18"
        y="22"
        textAnchor="middle"
        fill="#FAF7F2"
        fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
        fontWeight="800"
        fontSize="11.5"
        letterSpacing="-0.3"
      >
        R2K
      </text>
    </svg>
  );
}

export function R2KLogo({ showFullName = true, size = 'md' }: R2KLogoProps) {
  const markSize = size === 'sm' ? 28 : 32;

  return (
    <span className="inline-flex items-center gap-2.5">
      <R2KMark size={markSize} />
      {showFullName && (
        <>
          <span className="h-6 w-px bg-[var(--border-strong)]" aria-hidden="true" />
          <span className="flex flex-col leading-none">
            <span className="text-[12px] font-bold tracking-wide text-[var(--text-primary)] sm:text-[13px]">
              ROAM TO <span className="text-[var(--accent-primary)]">KOLKATA</span>
            </span>
            <span className="mt-1 text-[8.5px] font-medium tracking-[0.14em] text-[var(--text-muted)] sm:text-[9px]">
              EXPLORE · EXPERIENCE · DISCOVER
            </span>
          </span>
        </>
      )}
    </span>
  );
}
