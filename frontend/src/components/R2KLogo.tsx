interface R2KLogoProps {
  showFullName?: boolean;
  size?: 'sm' | 'md';
}

/**
 * R2K Heritage Tram-Ticket Stamp & Wordmark.
 * Flat geometric vector with negative-space R2K letterforms.
 */
export function R2KMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 256 256"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="var(--accent-primary)"
        fillRule="evenodd"
        d="M 32 48 H 224 A 16 16 0 0 1 240 64 V 116 A 12 12 0 0 0 240 140 V 192 A 16 16 0 0 1 224 208 H 32 A 16 16 0 0 1 16 192 V 140 A 12 12 0 0 0 16 116 V 64 A 16 16 0 0 1 32 48 Z M 48 88 H 72 A 20 20 0 0 1 72 128 H 70 L 92 168 H 75 L 57 130 V 168 H 48 Z M 57 98 V 118 H 70 A 10 10 0 0 0 70 98 Z M 104 108 A 22 20 0 0 1 148 108 C 148 122 135 131 120 148 H 148 V 168 H 104 V 156 C 121 136 134 126 134 112 A 10 10 0 0 0 116 112 H 104 Z M 162 88 H 177 V 122 L 197 88 H 212 L 189 126 L 213 168 H 197 L 177 132 V 168 H 162 Z"
      />
    </svg>
  );
}

export function R2KLogo({ showFullName = true, size = 'md' }: R2KLogoProps) {
  const markSize = size === 'sm' ? 30 : 34;

  return (
    <span className="inline-flex items-center gap-2.5">
      <R2KMark size={markSize} />
      {showFullName && (
        <>
          <span className="h-5 w-px bg-[var(--border-default)]" aria-hidden="true" />
          <span className="flex flex-col leading-none">
            <span className="text-[12.5px] font-bold tracking-[0.06em] text-[var(--text-primary)] sm:text-[13px]">
              ROME TO <span className="text-[var(--accent-primary)]">KOLKATA</span>
            </span>
            <span className="mt-1 text-[8.5px] font-medium tracking-[0.16em] text-[var(--text-muted)]">
              EXPLORE · EXPERIENCE · DISCOVER
            </span>
          </span>
        </>
      )}
    </span>
  );
}
