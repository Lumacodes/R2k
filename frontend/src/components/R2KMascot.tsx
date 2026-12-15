export type MascotMood = 'happy' | 'thinking' | 'guide';

interface R2KMascotProps {
  mood?: MascotMood;
  size?: number;
  className?: string;
}

/**
 * Kolu — R2K's Bengal tiger cub mascot wearing a Kolkata tram-conductor cap.
 * Flat geometric vector with zero gradients or glows.
 */
export function R2KMascot({ mood = 'happy', size = 56, className = '' }: R2KMascotProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Warm paper badge backing */}
      <circle cx="40" cy="42" r="34" fill="#F2ECE1" stroke="#18201D" strokeOpacity="0.12" strokeWidth="1.5" />

      {/* Ears */}
      <circle cx="21" cy="28" r="7.5" fill="#E5A93C" stroke="#18201D" strokeWidth="2" />
      <circle cx="21" cy="28" r="3.5" fill="#F9EAE6" />
      <circle cx="59" cy="28" r="7.5" fill="#E5A93C" stroke="#18201D" strokeWidth="2" />
      <circle cx="59" cy="28" r="3.5" fill="#F9EAE6" />

      {/* Head */}
      <rect x="18" y="25" width="44" height="38" rx="19" fill="#E5A93C" stroke="#18201D" strokeWidth="2" />

      {/* Cheeks / muzzle */}
      <ellipse cx="40" cy="49" rx="14" ry="10" fill="#FAF7F2" />

      {/* Tiger forehead & cheek stripes */}
      <path d="M22 39H27" stroke="#18201D" strokeWidth="2" strokeLinecap="round" />
      <path d="M21 44H25" stroke="#18201D" strokeWidth="2" strokeLinecap="round" />
      <path d="M53 39H58" stroke="#18201D" strokeWidth="2" strokeLinecap="round" />
      <path d="M55 44H59" stroke="#18201D" strokeWidth="2" strokeLinecap="round" />

      {/* Kolkata Tram Conductor Cap */}
      <path d="M23 27C25 18 32 14 40 14C48 14 55 18 57 27H23Z" fill="#1E5631" stroke="#18201D" strokeWidth="2" />
      <rect x="20" y="25" width="40" height="5" rx="2.5" fill="#C84B31" stroke="#18201D" strokeWidth="1.8" />
      <circle cx="40" cy="20.5" r="2.5" fill="#FAF7F2" />

      {/* Eyes by mood */}
      {mood === 'thinking' ? (
        <>
          <circle cx="32" cy="39" r="2.8" fill="#18201D" />
          <circle cx="48" cy="38" r="2.8" fill="#18201D" />
          <path d="M29 34L35 35" stroke="#18201D" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M45 34L51 32.5" stroke="#18201D" strokeWidth="1.8" strokeLinecap="round" />
        </>
      ) : mood === 'guide' ? (
        <>
          <circle cx="32" cy="39" r="3" fill="#18201D" />
          <circle cx="33" cy="38" r="1" fill="#FAF7F2" />
          <circle cx="48" cy="39" r="3" fill="#18201D" />
          <circle cx="49" cy="38" r="1" fill="#FAF7F2" />
        </>
      ) : (
        <>
          <path d="M29.5 39.5C30.5 37.5 33.5 37.5 34.5 39.5" stroke="#18201D" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M45.5 39.5C46.5 37.5 49.5 37.5 50.5 39.5" stroke="#18201D" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}

      {/* Terracotta nose & smile */}
      <path d="M37 45.5H43L40 49L37 45.5Z" fill="#C84B31" />
      {mood === 'thinking' ? (
        <path d="M37 53H43" stroke="#18201D" strokeWidth="1.8" strokeLinecap="round" />
      ) : (
        <path d="M35.5 51.5C37.2 54 42.8 54 44.5 51.5" stroke="#18201D" strokeWidth="1.8" strokeLinecap="round" />
      )}

      {/* Small clay bhar (chai cup) on right */}
      <path d="M58 55L60 66H68L70 55H58Z" fill="#C84B31" stroke="#18201D" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M57 55H71" stroke="#18201D" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M62 50C62 48.5 63.5 48.5 63.5 47" stroke="#6E7671" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M66 50C66 48.5 67.5 48.5 67.5 47" stroke="#6E7671" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

interface R2KMascotCalloutProps {
  mood?: MascotMood;
  speaker?: string;
  message: string;
  className?: string;
}

export function R2KMascotCallout({
  mood = 'guide',
  speaker = 'Kolu · Local Companion',
  message,
  className = '',
}: R2KMascotCalloutProps) {
  return (
    <div
      className={`flex items-center gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 py-3 ${className}`}
    >
      <R2KMascot mood={mood} size={48} className="shrink-0" />
      <div className="min-w-0">
        <p className="text-[11px] font-semibold text-[var(--accent-primary)]">{speaker}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">{message}</p>
      </div>
    </div>
  );
}
