import {
  AdminFeedbackInsight,
  AuthUser,
  DatasetUploadRecord,
  Region,
  UserFinancialProfile,
} from '../types';

export const STORAGE_KEYS = {
  AUTH_USER: 'betterment_auth_user',
  FINANCIAL_PROFILE: 'user_financial_profile',
  PUBLISHED_FEEDBACK: 'betterment_published_feedback',
  DATASET_HISTORY: 'betterment_dataset_history',
  THEME: 'betterment_theme_v2',
} as const;

export const SYNC_EVENT_NAME = 'betterment-storage-sync';

export const DEFAULT_PUBLISHED_FEEDBACK: AdminFeedbackInsight[] = [
  {
    id: 'fb-seed-1',
    title: 'NIFTY 50 Large-Cap Drift Overweight (+4.2%)',
    summary:
      'Q4 NSE institutional drift telemetry shows NIFTY 50 & Private Bank exposures exceeded policy bands by 4.2% following strong domestic FII/DII inflows.',
    recommendation:
      'Rebalance 3.5% from overweight large-cap equities into Sovereign Gold Bonds (SGB) and Short-Duration G-Sec Liquid Funds to lock in Sharpe-optimal risk balance.',
    category: 'Asset Drift',
    priority: 'Action Needed',
    impactEstimate: '-1.4% Portfolio Volatility',
    affectedAsset: 'NIFTY 50 / HDFC Bank',
    datasetName: 'NSE_Institutional_Drift_Q4.csv',
    publishedAt: new Date(Date.now() - 1000 * 60 * 48).toISOString(),
    publishedBy: 'India Portfolio Risk Desk',
  },
  {
    id: 'fb-seed-2',
    title: 'Direct Mutual Fund TER Optimization Window',
    summary:
      'Cross-folio expense screening detected legacy regular-plan fund tranches carrying 1.15% TER where Direct Index equivalents trade at 0.18%.',
    recommendation:
      'Switch non-lock-in sleeves into Direct NIFTY 50 Index tranches to capture an estimated ₹24,800 / yr net compounding alpha.',
    category: 'Fee Optimization',
    priority: 'Optimization',
    impactEstimate: '+₹24,800 / yr Net Alpha',
    affectedAsset: 'Core Equity & Debt Sleeves',
    datasetName: 'SEBI_TER_Benchmark_2026.json',
    publishedAt: new Date(Date.now() - 1000 * 60 * 190).toISOString(),
    publishedBy: 'Betterment India Quant Desk',
  },
  {
    id: 'fb-seed-3',
    title: 'SEBI Suitability & LTCG Tax-Harvesting Active',
    summary:
      'Automated Indian tax-harvesting monitor verified ₹1.25L annual Section 112A LTCG exemption utilization across equity holdings without wash-trade overlap.',
    recommendation:
      'No manual action needed. Scheduled SIPs remain compliant with SEBI investment adviser suitability bands.',
    category: 'Tax-Loss Harvesting',
    priority: 'On Track',
    impactEstimate: '+₹15,625 Est. Tax Savings',
    affectedAsset: 'Reliance / TCS / NIFTY 50',
    datasetName: 'SEBI_Suitability_Audit_Dec.pdf',
    publishedAt: new Date(Date.now() - 1000 * 60 * 420).toISOString(),
    publishedBy: 'Compliance & Tax Automation',
  },
];

export const DEFAULT_DATASET_HISTORY: DatasetUploadRecord[] = [
  {
    id: 'ds-1',
    fileName: 'NSE_Institutional_Drift_Q4.csv',
    fileSize: '2.4 MB',
    fileType: 'CSV',
    recordsProcessed: 14820,
    anomaliesDetected: 3,
    insightsGenerated: 3,
    uploadedAt: new Date(Date.now() - 1000 * 60 * 50).toISOString(),
    status: 'Published',
  },
  {
    id: 'ds-2',
    fileName: 'SEBI_TER_Benchmark_2026.json',
    fileSize: '840 KB',
    fileType: 'JSON',
    recordsProcessed: 4210,
    anomaliesDetected: 2,
    insightsGenerated: 2,
    uploadedAt: new Date(Date.now() - 1000 * 60 * 195).toISOString(),
    status: 'Published',
  },
  {
    id: 'ds-3',
    fileName: 'SEBI_Suitability_Audit_Dec.pdf',
    fileSize: '1.7 MB',
    fileType: 'PDF',
    recordsProcessed: 9340,
    anomaliesDetected: 0,
    insightsGenerated: 1,
    uploadedAt: new Date(Date.now() - 1000 * 60 * 425).toISOString(),
    status: 'Published',
  },
];

function emitSync() {
  window.dispatchEvent(new Event(SYNC_EVENT_NAME));
}

export function getStoredTheme(): 'dark' | 'light' {
  const val = localStorage.getItem(STORAGE_KEYS.THEME);
  return val === 'dark' ? 'dark' : 'light';
}

export function setStoredTheme(theme: 'dark' | 'light') {
  localStorage.setItem(STORAGE_KEYS.THEME, theme);
  if (theme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
}

export function getStoredAuthUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.AUTH_USER);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function setStoredAuthUser(user: AuthUser | null) {
  if (!user) {
    localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
  } else {
    localStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(user));
  }
  emitSync();
}

export function getFinancialProfile(): UserFinancialProfile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.FINANCIAL_PROFILE);
    return raw ? (JSON.parse(raw) as UserFinancialProfile) : null;
  } catch {
    return null;
  }
}

export function saveFinancialProfile(profile: UserFinancialProfile) {
  localStorage.setItem(STORAGE_KEYS.FINANCIAL_PROFILE, JSON.stringify(profile));
  emitSync();
}

export function getPublishedFeedback(): AdminFeedbackInsight[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PUBLISHED_FEEDBACK);
    if (!raw) {
      localStorage.setItem(
        STORAGE_KEYS.PUBLISHED_FEEDBACK,
        JSON.stringify(DEFAULT_PUBLISHED_FEEDBACK)
      );
      return DEFAULT_PUBLISHED_FEEDBACK;
    }
    return JSON.parse(raw) as AdminFeedbackInsight[];
  } catch {
    return DEFAULT_PUBLISHED_FEEDBACK;
  }
}

export function getFeedbackForRegion(
  items: AdminFeedbackInsight[],
  region: Region
): AdminFeedbackInsight[] {
  if (region === 'india') return items;

  return items.map((item) => {
    if (item.id === 'fb-seed-1') {
      return {
        ...item,
        title: 'S&P 500 Mega-Cap Drift Overweight (+4.2%)',
        summary:
          'Q4 NYSE institutional drift telemetry shows S&P 500 & US Mega-Cap Tech exposures exceeded target weightings by 4.2% following recent rallies.',
        recommendation:
          'Rebalance 3.5% from overweight US Equities (SPY) into US Treasury Bonds (BND) and Gold (GLD) to restore target Sharpe ratio.',
        affectedAsset: 'SPY / AAPL / MSFT',
        datasetName: 'NYSE_Institutional_Drift_Q4.csv',
      };
    }
    if (item.id === 'fb-seed-2') {
      return {
        ...item,
        title: 'Expense Ratio Optimization Window Identified',
        summary:
          'Cross-account fund screening detected legacy mutual fund tranches carrying 0.42% expense ratios where institutional ETF equivalents trade at 0.04%.',
        recommendation:
          'Approve automated tax-neutral fund swap in IRA sleeves to capture an estimated +$1,420 / yr net yield improvement.',
        impactEstimate: '+$1,420 / yr Net Alpha',
        affectedAsset: 'Core Bond & Equity Sleeves',
        datasetName: 'FINRA_Fee_Benchmark_2026.json',
      };
    }
    if (item.id === 'fb-seed-3') {
      return {
        ...item,
        title: 'FINRA Suitability & Wash-Sale Audit Active',
        summary:
          'Wash-sale compliance engine verified zero 30-day overlap violations across municipal and US Treasury fixed-income lots.',
        recommendation:
          'No manual intervention required. Automated TLH+ harvested $640 in short-term losses to offset Q4 realized gains.',
        impactEstimate: '+$236 Est. Tax Savings',
        affectedAsset: 'US Treasury Bonds (BND)',
        datasetName: 'FINRA_Suitability_Audit_Dec.pdf',
      };
    }
    return item;
  });
}

export function publishFeedbackInsights(newInsights: AdminFeedbackInsight[]) {
  const existing = getPublishedFeedback();
  const merged = [...newInsights, ...existing];
  localStorage.setItem(STORAGE_KEYS.PUBLISHED_FEEDBACK, JSON.stringify(merged));
  emitSync();
  return merged;
}

export function clearPublishedInsight(id: string) {
  const existing = getPublishedFeedback();
  const filtered = existing.filter((item) => item.id !== id);
  localStorage.setItem(STORAGE_KEYS.PUBLISHED_FEEDBACK, JSON.stringify(filtered));
  emitSync();
  return filtered;
}

export function getDatasetHistory(): DatasetUploadRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DATASET_HISTORY);
    if (!raw) {
      localStorage.setItem(
        STORAGE_KEYS.DATASET_HISTORY,
        JSON.stringify(DEFAULT_DATASET_HISTORY)
      );
      return DEFAULT_DATASET_HISTORY;
    }
    return JSON.parse(raw) as DatasetUploadRecord[];
  } catch {
    return DEFAULT_DATASET_HISTORY;
  }
}

export function addDatasetRecord(record: DatasetUploadRecord) {
  const existing = getDatasetHistory();
  const updated = [record, ...existing];
  localStorage.setItem(STORAGE_KEYS.DATASET_HISTORY, JSON.stringify(updated));
  emitSync();
  return updated;
}
