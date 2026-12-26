import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  subtitle?: string;
  tone?: 'auto' | 'light' | 'dark';
}

/**
 * Original geometric mark for Betterment AI:
 * A clean letter "B" fused with a single continuous rising curve
 * using #3B82F6 (electric blue) and #10B981 (emerald green).
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  subtitle,
  tone = 'auto',
}) => {
  const iconDim = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  const textClass =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg';
  const gradId = `betterment-b-curve-${size}-${tone}`;

  const wordmarkColor =
    tone === 'light'
      ? 'text-slate-900'
      : tone === 'dark'
      ? 'text-white'
      : 'text-slate-900 dark:text-white';

  const subtitleColor =
    tone === 'light'
      ? 'text-slate-500'
      : tone === 'dark'
      ? 'text-white/80'
      : 'text-slate-500 dark:text-slate-400';

  return (
    <div className="flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDim} shrink-0`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="6" y1="30" x2="30" y2="6" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>
        <rect
          x="1"
          y="1"
          width="34"
          height="34"
          rx="9"
          fill={tone === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(59,130,246,0.10)'}
          stroke={tone === 'dark' ? 'rgba(255,255,255,0.45)' : `url(#${gradId})`}
          strokeWidth="1.5"
        />
        {/* Letter B structure */}
        <path
          d="M11 26V10H18.5C21.2 10 23 11.4 23 13.7C23 15.6 21.8 16.9 20 17.3C22.2 17.7 23.6 19.3 23.6 21.5C23.6 24.3 21.4 26 18.2 26H11Z"
          stroke={tone === 'dark' ? '#FFFFFF' : '#3B82F6'}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Single rising growth curve sweeping across the B */}
        <path
          d="M8.5 24.5C13.5 23.5 18 19.2 26.8 11.2"
          stroke="#10B981"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <circle cx="27.2" cy="10.8" r="2.1" fill="#10B981" />
      </svg>

      <div className="leading-tight">
        <span className={`${textClass} font-bold tracking-tight whitespace-nowrap ${wordmarkColor}`}>
          Betterment{' '}
          <span
            className={
              tone === 'dark'
                ? 'text-[#93F2CC]'
                : 'text-transparent bg-clip-text bg-gradient-to-r from-[#3B82F6] to-[#10B981]'
            }
          >
            AI
          </span>
        </span>
        {subtitle && <p className={`text-[11px] font-medium ${subtitleColor}`}>{subtitle}</p>}
      </div>
    </div>
  );
};
