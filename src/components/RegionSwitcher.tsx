import React from 'react';
import { useRegion } from '../context/RegionContext';
import { Region } from '../types';

interface RegionSwitcherProps {
  compact?: boolean;
  tone?: 'auto' | 'light';
}

export const RegionSwitcher: React.FC<RegionSwitcherProps> = ({
  compact = false,
  tone = 'auto',
}) => {
  const { region, setRegion } = useRegion();

  const options: { id: Region; flag: string; label: string; currency: string }[] = [
    { id: 'india', flag: '🇮🇳', label: 'India', currency: '₹ INR' },
    { id: 'global', flag: '🌐', label: 'Global', currency: '$ USD' },
  ];

  const wrapperClass =
    tone === 'light'
      ? 'inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200 shadow-sm'
      : 'inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-sm';

  return (
    <div
      role="group"
      aria-label="Market Region Selector"
      className={wrapperClass}
    >
      {options.map((opt) => {
        const active = region === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setRegion(opt.id)}
            className={`px-2.5 py-1.5 rounded-[10px] text-xs font-bold flex items-center gap-1.5 transition-all whitespace-nowrap ${
              active
                ? 'bg-[#1B6BC2] text-white shadow-sm'
                : tone === 'light'
                ? 'text-slate-600 hover:text-slate-900 border border-transparent'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
            }`}
          >
            <span aria-hidden="true">{opt.flag}</span>
            <span>{opt.label}</span>
            {!compact && (
              <span
                className={`text-[10px] font-mono px-1 py-0.2 rounded ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {opt.currency}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
