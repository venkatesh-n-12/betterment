import {
  AllocationSlice,
  PortfolioPoint,
  PortfolioTimeframe,
  Region,
  RiskTolerance,
} from '../types';
import { formatCurrency } from '../utils/currency';

export interface TickerItem {
  symbol: string;
  name: string;
  price: string;
  change: string;
  positive: boolean;
}

const INDIA_TICKERS: TickerItem[] = [
  { symbol: 'NIFTY 50', name: 'NSE Benchmark', price: '24,618.40', change: '+0.92%', positive: true },
  { symbol: 'SENSEX', name: 'BSE 30 Index', price: '81,245.15', change: '+0.85%', positive: true },
  { symbol: 'RELIANCE', name: 'Reliance Ind.', price: '₹1,314.80', change: '+1.34%', positive: true },
  { symbol: 'TCS', name: 'Tata Consultancy', price: '₹4,286.50', change: '+0.71%', positive: true },
  { symbol: 'HDFCBANK', name: 'HDFC Bank', price: '₹1,792.25', change: '-0.28%', positive: false },
  { symbol: 'SGB', name: 'Sovereign Gold Bond', price: '₹7,845.00', change: '+0.64%', positive: true },
  { symbol: 'IN10Y', name: 'India 10Y G-Sec', price: '6.78%', change: '-0.04%', positive: false },
  { symbol: 'USD/INR', name: 'FX Spot', price: '₹84.42', change: '+0.06%', positive: true },
];

const GLOBAL_TICKERS: TickerItem[] = [
  { symbol: 'SPY', name: 'S&P 500 ETF', price: '$598.42', change: '+0.84%', positive: true },
  { symbol: 'AAPL', name: 'Apple Inc.', price: '$237.60', change: '+1.12%', positive: true },
  { symbol: 'MSFT', name: 'Microsoft', price: '$428.90', change: '+0.95%', positive: true },
  { symbol: 'BND', name: 'US Treasury & Bond', price: '$73.45', change: '+0.19%', positive: true },
  { symbol: 'SGOV', name: '0-3M Treasury', price: '$100.41', change: '+0.02%', positive: true },
  { symbol: 'GLD', name: 'SPDR Gold', price: '$244.80', change: '+0.61%', positive: true },
  { symbol: 'US10Y', name: '10Y Treasury Yield', price: '4.18%', change: '-0.05%', positive: false },
  { symbol: 'DXY', name: 'US Dollar Index', price: '105.72', change: '-0.18%', positive: false },
];

export function getMarketTickers(region: Region): TickerItem[] {
  return region === 'india' ? INDIA_TICKERS : GLOBAL_TICKERS;
}

const GLOBAL_SERIES: Record<PortfolioTimeframe, PortfolioPoint[]> = {
  '1D': [
    { label: '09:30', value: 247210, benchmark: 247000 },
    { label: '10:30', value: 247680, benchmark: 247220 },
    { label: '11:30', value: 247420, benchmark: 247150 },
    { label: '12:30', value: 248050, benchmark: 247480 },
    { label: '13:30', value: 248410, benchmark: 247710 },
    { label: '14:30', value: 248190, benchmark: 247640 },
    { label: '15:30', value: 248790, benchmark: 247920 },
    { label: '16:00', value: 249184, benchmark: 248110 },
  ],
  '1W': [
    { label: 'Mon', value: 244120, benchmark: 243900 },
    { label: 'Tue', value: 245300, benchmark: 244650 },
    { label: 'Wed', value: 244890, benchmark: 244420 },
    { label: 'Thu', value: 246950, benchmark: 246100 },
    { label: 'Fri', value: 248120, benchmark: 247200 },
    { label: 'Today', value: 249184, benchmark: 248110 },
  ],
  '1M': [
    { label: 'Nov 03', value: 236800, benchmark: 236500 },
    { label: 'Nov 08', value: 239450, benchmark: 238100 },
    { label: 'Nov 13', value: 238200, benchmark: 237400 },
    { label: 'Nov 18', value: 241900, benchmark: 240200 },
    { label: 'Nov 23', value: 244600, benchmark: 242900 },
    { label: 'Nov 28', value: 247100, benchmark: 245600 },
    { label: 'Dec 02', value: 249184, benchmark: 247200 },
  ],
  '1Y': [
    { label: 'Jan', value: 198400, benchmark: 198400 },
    { label: 'Feb', value: 204200, benchmark: 202100 },
    { label: 'Mar', value: 209800, benchmark: 206900 },
    { label: 'Apr', value: 206100, benchmark: 204200 },
    { label: 'May', value: 214900, benchmark: 211400 },
    { label: 'Jun', value: 219600, benchmark: 215800 },
    { label: 'Jul', value: 225400, benchmark: 220100 },
    { label: 'Aug', value: 223100, benchmark: 218400 },
    { label: 'Sep', value: 231800, benchmark: 225900 },
    { label: 'Oct', value: 237900, benchmark: 231200 },
    { label: 'Nov', value: 245400, benchmark: 238600 },
    { label: 'Dec', value: 249184, benchmark: 241900 },
  ],
  ALL: [
    { label: '2021', value: 112000, benchmark: 112000 },
    { label: '2022', value: 128400, benchmark: 121800 },
    { label: '2023', value: 162900, benchmark: 154300 },
    { label: '2024', value: 198400, benchmark: 187200 },
    { label: '2025', value: 228900, benchmark: 214600 },
    { label: '2026 YTD', value: 249184, benchmark: 232400 },
  ],
};

// India Series in INR (~₹24.91 Lakhs total)
const INDIA_SERIES: Record<PortfolioTimeframe, PortfolioPoint[]> = {
  '1D': [
    { label: '09:15', value: 2468500, benchmark: 2465000 },
    { label: '10:15', value: 2474200, benchmark: 2469800 },
    { label: '11:15', value: 2471800, benchmark: 2468100 },
    { label: '12:15', value: 2479600, benchmark: 2473400 },
    { label: '13:15', value: 2483100, benchmark: 2476000 },
    { label: '14:15', value: 2486400, benchmark: 2478200 },
    { label: '15:15', value: 2489900, benchmark: 2480500 },
    { label: '15:30', value: 2491840, benchmark: 2481900 },
  ],
  '1W': [
    { label: 'Mon', value: 2436000, benchmark: 2434000 },
    { label: 'Tue', value: 2448500, benchmark: 2442000 },
    { label: 'Wed', value: 2453200, benchmark: 2446100 },
    { label: 'Thu', value: 2471000, benchmark: 2462800 },
    { label: 'Fri', value: 2484600, benchmark: 2473100 },
    { label: 'Today', value: 2491840, benchmark: 2481900 },
  ],
  '1M': [
    { label: 'Nov 03', value: 2358000, benchmark: 2354000 },
    { label: 'Nov 08', value: 2386500, benchmark: 2373000 },
    { label: 'Nov 13', value: 2379000, benchmark: 2368500 },
    { label: 'Nov 18', value: 2418000, benchmark: 2401000 },
    { label: 'Nov 23', value: 2449500, benchmark: 2429000 },
    { label: 'Nov 28', value: 2474200, benchmark: 2457000 },
    { label: 'Dec 02', value: 2491840, benchmark: 2481900 },
  ],
  '1Y': [
    { label: 'Jan', value: 1945000, benchmark: 1945000 },
    { label: 'Feb', value: 1998000, benchmark: 1982000 },
    { label: 'Mar', value: 2054000, benchmark: 2029000 },
    { label: 'Apr', value: 2039000, benchmark: 2016000 },
    { label: 'May', value: 2116000, benchmark: 2088000 },
    { label: 'Jun', value: 2182000, benchmark: 2145000 },
    { label: 'Jul', value: 2248000, benchmark: 2196000 },
    { label: 'Aug', value: 2236000, benchmark: 2189000 },
    { label: 'Sep', value: 2324000, benchmark: 2262000 },
    { label: 'Oct', value: 2389000, benchmark: 2318000 },
    { label: 'Nov', value: 2456000, benchmark: 2394000 },
    { label: 'Dec', value: 2491840, benchmark: 2481900 },
  ],
  ALL: [
    { label: '2021', value: 1050000, benchmark: 1050000 },
    { label: '2022', value: 1245000, benchmark: 1188000 },
    { label: '2023', value: 1584000, benchmark: 1492000 },
    { label: '2024', value: 1945000, benchmark: 1824000 },
    { label: '2025', value: 2265000, benchmark: 2118000 },
    { label: '2026 YTD', value: 2491840, benchmark: 2336000 },
  ],
};

export function getPortfolioSeries(
  region: Region,
  timeframe: PortfolioTimeframe
): PortfolioPoint[] {
  return region === 'india' ? INDIA_SERIES[timeframe] : GLOBAL_SERIES[timeframe];
}

export function getPortfolioTotalValue(region: Region): number {
  return region === 'india' ? 2491840.5 : 249184.42;
}

export function getTimeframeMetrics(
  region: Region,
  timeframe: PortfolioTimeframe
): { deltaAmount: string; deltaPct: string; benchmarkPct: string; positive: boolean } {
  const series = getPortfolioSeries(region, timeframe);
  const first = series[0];
  const last = series[series.length - 1];
  const diff = last.value - first.value;
  const pct = (diff / first.value) * 100;
  const benchPct = ((last.benchmark - first.benchmark) / first.benchmark) * 100;

  return {
    deltaAmount: `+${formatCurrency(diff, region)}`,
    deltaPct: `+${pct.toFixed(2)}%`,
    benchmarkPct: `+${benchPct.toFixed(2)}%`,
    positive: diff >= 0,
  };
}

export function getAllocationsByRisk(
  risk: RiskTolerance = 'Balanced',
  region: Region = 'india'
): AllocationSlice[] {
  const totalValue = getPortfolioTotalValue(region);

  const weights: Record<
    RiskTolerance,
    { w1: number; w2: number; w3: number; w4: number; w5: number }
  > = {
    Conservative: { w1: 28, w2: 12, w3: 10, w4: 38, w5: 12 },
    Balanced: { w1: 42, w2: 16, w3: 14, w4: 18, w5: 10 },
    Aggressive: { w1: 52, w2: 18, w3: 16, w4: 8, w5: 6 },
  };

  const w = weights[risk];

  if (region === 'india') {
    return [
      {
        name: 'NIFTY 50 Index Fund',
        ticker: 'NIFTY50',
        value: w.w1,
        amount: Math.round((totalValue * w.w1) / 100),
        color: '#3B82F6',
        dailyChange: 0.92,
      },
      {
        name: 'Reliance Industries',
        ticker: 'RELIANCE',
        value: w.w2,
        amount: Math.round((totalValue * w.w2) / 100),
        color: '#10B981',
        dailyChange: 1.34,
      },
      {
        name: 'TCS',
        ticker: 'TCS',
        value: w.w3,
        amount: Math.round((totalValue * w.w3) / 100),
        color: '#6366F1',
        dailyChange: 0.71,
      },
      {
        name: 'HDFC Bank',
        ticker: 'HDFCBANK',
        value: w.w4,
        amount: Math.round((totalValue * w.w4) / 100),
        color: '#14B8A6',
        dailyChange: -0.28,
      },
      {
        name: 'Sovereign Gold Bonds',
        ticker: 'SGB',
        value: w.w5,
        amount: Math.round((totalValue * w.w5) / 100),
        color: '#F59E0B',
        dailyChange: 0.64,
      },
    ];
  }

  return [
    {
      name: 'S&P 500 ETF',
      ticker: 'SPY',
      value: w.w1,
      amount: Math.round((totalValue * w.w1) / 100),
      color: '#3B82F6',
      dailyChange: 0.84,
    },
    {
      name: 'Apple Inc.',
      ticker: 'AAPL',
      value: w.w2,
      amount: Math.round((totalValue * w.w2) / 100),
      color: '#10B981',
      dailyChange: 1.12,
    },
    {
      name: 'Microsoft Corp.',
      ticker: 'MSFT',
      value: w.w3,
      amount: Math.round((totalValue * w.w3) / 100),
      color: '#6366F1',
      dailyChange: 0.95,
    },
    {
      name: 'US Treasury Bonds',
      ticker: 'BND',
      value: w.w4,
      amount: Math.round((totalValue * w.w4) / 100),
      color: '#14B8A6',
      dailyChange: 0.19,
    },
    {
      name: 'SPDR Gold Trust',
      ticker: 'GLD',
      value: w.w5,
      amount: Math.round((totalValue * w.w5) / 100),
      color: '#F59E0B',
      dailyChange: 0.61,
    },
  ];
}
