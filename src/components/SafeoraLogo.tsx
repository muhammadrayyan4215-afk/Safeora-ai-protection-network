import React, { useId } from 'react';

interface SafeoraLogoProps {
  variant?: 'icon' | 'compact' | 'full' | 'hero';
  size?: number;
  className?: string;
  showTagline?: boolean;
}

/**
 * Bespoke SAFEORA Brand Mark:
 * Futuristic geometric protective shield with an integrated abstract letter S,
 * metallic silver bevels, and precision electric cyan/blue AI circuit traces.
 */
export const SafeoraLogo: React.FC<SafeoraLogoProps> = ({
  variant = 'full',
  size,
  className = '',
  showTagline = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const iconSize =
    size ??
    (variant === 'hero' ? 68 : variant === 'full' ? 42 : variant === 'compact' ? 32 : 36);

  const mark = (
    <svg
      width={iconSize}
      height={iconSize}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="SAFEORA Shield Emblem"
      className="shrink-0"
    >
      <defs>
        {/* Metallic silver to electric cyan/blue outer shield rim */}
        <linearGradient id={`rim-${uid}`} x1="10" y1="6" x2="70" y2="74" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5F8FF" />
          <stop offset="28%" stopColor="#CBD5E1" />
          <stop offset="62%" stopColor="#00D9FF" />
          <stop offset="100%" stopColor="#3478FF" />
        </linearGradient>

        {/* Deep obsidian metallic interior */}
        <linearGradient id={`core-${uid}`} x1="40" y1="6" x2="40" y2="74" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#162640" />
          <stop offset="55%" stopColor="#0C1526" />
          <stop offset="100%" stopColor="#060A13" />
        </linearGradient>

        {/* Metallic silver sheen facet */}
        <linearGradient id={`facet-${uid}`} x1="14" y1="12" x2="42" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E2E8F0" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#3478FF" stopOpacity="0.02" />
        </linearGradient>

        {/* Abstract S upper electric cyan-blue energy ribbon */}
        <linearGradient id={`sTop-${uid}`} x1="22" y1="20" x2="58" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00D9FF" />
          <stop offset="55%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#3478FF" />
        </linearGradient>

        {/* Abstract S lower metallic-silver to cyan ribbon */}
        <linearGradient id={`sBot-${uid}`} x1="22" y1="38" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5F8FF" />
          <stop offset="45%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#00D9FF" />
        </linearGradient>

        <filter id={`glow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Outer faceted architectural shield */}
      <path
        d="M40 5L68 15.8V37.5C68 55.2 56.4 67.6 40 74.5C23.6 67.6 12 55.2 12 37.5V15.8L40 5Z"
        fill={`url(#core-${uid})`}
        stroke={`url(#rim-${uid})`}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />

      {/* Left metallic reflection plane */}
      <path
        d="M40 7.5L14.5 17.4V37.2C14.5 52.8 24.8 64.1 40 70.8V7.5Z"
        fill={`url(#facet-${uid})`}
      />

      {/* Inner hexagonal circuit perimeter */}
      <path
        d="M40 12.2L61.2 20.4V37.2C61.2 50.6 52.2 60.8 40 66.4C27.8 60.8 18.8 50.6 18.8 37.2V20.4L40 12.2Z"
        stroke="#3478FF"
        strokeOpacity="0.35"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Subtle AI circuit traces linking shield apex and sides */}
      <g stroke="#00D9FF" strokeOpacity="0.55" strokeWidth="1.3" strokeLinecap="round">
        <path d="M40 12.2V18.5" />
        <path d="M40 59.5V66.4" />
        <path d="M18.8 29.5H25.2" />
        <path d="M54.8 48.5H61.2" />
        <path d="M24.2 52.5L28.5 48.5" strokeOpacity="0.4" />
        <path d="M55.8 26.2L51.5 30.2" strokeOpacity="0.4" />
      </g>

      {/* Integrated Abstract Geometric Letter "S" — Two precision interlocking ribbons */}
      <g filter={`url(#glow-${uid})`}>
        {/* Primary S structural path */}
        <path
          d="M53.5 25.5H33.5C28.8 25.5 25.5 28.2 25.5 32.1C25.5 36.1 28.6 38.4 33.8 39.2L46.4 41.1C51.6 41.9 54.5 44.3 54.5 48.3C54.5 52.4 51.1 55.2 46.2 55.2H26.5"
          stroke={`url(#sTop-${uid})`}
          strokeWidth="5.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Metallic silver secondary bevel overlay along lower arc */}
        <path
          d="M26.5 55.2H46.2C51.1 55.2 54.5 52.4 54.5 48.3C54.5 45.2 52.6 43 49.2 41.8"
          stroke={`url(#sBot-${uid})`}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </g>

      {/* Precision AI terminal nodes */}
      <circle cx="53.5" cy="25.5" r="3.1" fill="#00D9FF" />
      <circle cx="53.5" cy="25.5" r="1.3" fill="#070B14" />
      <circle cx="26.5" cy="55.2" r="3.1" fill="#F5F8FF" />
      <circle cx="26.5" cy="55.2" r="1.3" fill="#3478FF" />
      <circle cx="40" cy="18.5" r="1.7" fill="#3478FF" />
      <circle cx="40" cy="59.5" r="1.7" fill="#00D9FF" />
    </svg>
  );

  if (variant === 'icon') {
    return <span className={`inline-flex items-center justify-center ${className}`}>{mark}</span>;
  }

  if (variant === 'compact') {
    return (
      <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
        {mark}
        <span className="font-display text-lg font-extrabold tracking-[0.14em] text-[#F5F8FF]">
          SAFEORA
        </span>
      </span>
    );
  }

  if (variant === 'hero') {
    return (
      <div className={`inline-flex items-center gap-4 ${className}`}>
        {mark}
        <div className="flex flex-col text-left">
          <span className="font-display text-2xl sm:text-3xl font-extrabold tracking-[0.18em] text-[#F5F8FF] leading-none">
            SAFEORA
          </span>
          <span className="mt-1.5 text-xs font-semibold tracking-[0.22em] text-[#00D9FF]">
            AI PROTECTION NETWORK
          </span>
          {showTagline && (
            <span className="mt-1 text-[11px] font-medium tracking-[0.12em] text-[#94A3B8]">
              ONE NETWORK. EVERYONE PROTECTED.
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-3 whitespace-nowrap shrink-0 ${className}`}>
      {mark}
      <div className="flex flex-col text-left">
        <span className="font-display text-base font-extrabold tracking-[0.16em] text-[#F5F8FF] leading-none">
          SAFEORA
        </span>
        <span className="mt-1 text-[10px] font-semibold tracking-[0.18em] text-[#00D9FF] leading-none">
          AI PROTECTION NETWORK
        </span>
        {showTagline && (
          <span className="mt-1 text-[10px] tracking-[0.08em] text-[#94A3B8] leading-none">
            ONE NETWORK. EVERYONE PROTECTED.
          </span>
        )}
      </div>
    </div>
  );
};

export const SafeoraLoadingScreen: React.FC<{ message?: string }> = ({
  message = 'Initializing encrypted safety workspace…',
}) => {
  return (
    <div className="min-h-screen bg-[#070B14] flex flex-col items-center justify-center px-6 text-center">
      <div className="safeora-panel-glow rounded-2xl px-10 py-9 max-w-md w-full flex flex-col items-center">
        <SafeoraLogo variant="hero" showTagline />
        <div className="mt-7 w-full h-1 bg-[#111C2D] rounded-full overflow-hidden">
          <div className="h-full w-2/3 bg-gradient-to-r from-[#3478FF] via-[#00D9FF] to-[#3478FF] rounded-full animate-pulse" />
        </div>
        <p className="mt-4 text-sm text-[#94A3B8]">{message}</p>
      </div>
    </div>
  );
};
