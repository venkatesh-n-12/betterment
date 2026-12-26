import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Region } from '../types';
import { formatCompactCurrency, formatCurrency, formatNumber } from '../utils/currency';

const REGION_STORAGE_KEY = 'betterment_region';

export interface RegionConfig {
  region: Region;
  label: string;
  shortLabel: string;
  flag: string;
  currencySymbol: '₹' | '$';
  currencyCode: 'INR' | 'USD';
  locale: 'en-IN' | 'en-US';
  marketsBadge: string;
  regulatorBadge: string;
  centralBank: string;
}

const REGION_METADATA: Record<Region, RegionConfig> = {
  india: {
    region: 'india',
    label: 'India (Default)',
    shortLabel: 'India',
    flag: '🇮🇳',
    currencySymbol: '₹',
    currencyCode: 'INR',
    locale: 'en-IN',
    marketsBadge: 'NSE / BSE • NIFTY 50 • SENSEX',
    regulatorBadge: 'SEBI Compliant Guidelines',
    centralBank: 'RBI',
  },
  global: {
    region: 'global',
    label: 'Global',
    shortLabel: 'Global',
    flag: '🌐',
    currencySymbol: '$',
    currencyCode: 'USD',
    locale: 'en-US',
    marketsBadge: 'NYSE / NASDAQ • S&P 500',
    regulatorBadge: 'SEC / FINRA Guidelines',
    centralBank: 'Federal Reserve',
  },
};

interface RegionContextValue {
  region: Region;
  config: RegionConfig;
  setRegion: (region: Region) => void;
  toggleRegion: () => void;
  formatCurrency: (amount: number, options?: { decimals?: number }) => string;
  formatCompactCurrency: (amount: number) => string;
  formatNumber: (value: number) => string;
}

const RegionContext = createContext<RegionContextValue | undefined>(undefined);

function getInitialRegion(): Region {
  try {
    const saved = localStorage.getItem(REGION_STORAGE_KEY);
    return saved === 'global' ? 'global' : 'india';
  } catch {
    return 'india';
  }
}

export const RegionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [region, setRegionState] = useState<Region>(getInitialRegion);

  useEffect(() => {
    try {
      localStorage.setItem(REGION_STORAGE_KEY, region);
    } catch {
      // Ignore storage errors
    }
  }, [region]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === REGION_STORAGE_KEY && (e.newValue === 'india' || e.newValue === 'global')) {
        setRegionState(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const value = useMemo<RegionContextValue>(
    () => ({
      region,
      config: REGION_METADATA[region],
      setRegion: (next: Region) => setRegionState(next),
      toggleRegion: () => setRegionState((prev) => (prev === 'india' ? 'global' : 'india')),
      formatCurrency: (amount, opts) => formatCurrency(amount, region, opts),
      formatCompactCurrency: (amount) => formatCompactCurrency(amount, region),
      formatNumber: (val) => formatNumber(val, region),
    }),
    [region]
  );

  return <RegionContext.Provider value={value}>{children}</RegionContext.Provider>;
};

export function useRegion(): RegionContextValue {
  const ctx = useContext(RegionContext);
  if (!ctx) {
    throw new Error('useRegion must be used within a RegionProvider');
  }
  return ctx;
}
