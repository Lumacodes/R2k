import { BRAND_CONFIG } from '@/config/brand';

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
      {/* Terracotta ticket-stamp base */}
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
      {/* Subtle inner brass frame */}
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
      {/* Route arc connecting origin (Rome) to destination (Kolkata) */}
      <path
        d="M9.5 23.5C12.5 14 23.5 14 26.5 23.5"
        stroke="#FAF7F2"
        strokeOpacity="0.35"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray="2 2.5"
      />
      {/* Origin & destination route nodes */}
      <circle cx="9.5" cy="24" r="2.2" fill="#E5A93C" stroke="#18201D" strokeOpacity="0.25" strokeWidth="1" />
      <circle cx="26.5" cy="24" r="2.2" fill="#6BC487" stroke="#18201D" strokeOpacity="0.25" strokeWidth="1" />
      {/* Bold geometric R2K monogram */}
      <text
        x="18"
        y="19.5"
        textAnchor="middle"
        fill="#FAF7F2"
        fontFamily="Fraunces, Georgia, serif"
        fontWeight="700"
        fontSize="11.5"
        letterSpacing="-0.4"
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
      <span className="flex items-center gap-2">
        <span className="font-brand text-[19px] font-semibold leading-none tracking-tight text-[var(--text-primary)]">
          R<span className="text-[var(--accent-primary)]">2</span>K
        </span>
        {showFullName && (
          <>
            <span className="hidden sm:inline-block h-4 w-px bg-[var(--border-strong)]" aria-hidden="true" />
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium tracking-tight text-[var(--text-secondary)]">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[var(--status-success)]"
                aria-hidden="true"
              />
              {BRAND_CONFIG.fullName}
            </span>
          </>
        )}
      </span>
    </span>
  );
}
