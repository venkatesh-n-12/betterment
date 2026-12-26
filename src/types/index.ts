export type Region = 'india' | 'global';

export type UserRole = 'user' | 'admin';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isNewSignup?: boolean;
  lastLogin: string;
}

export type RiskTolerance = 'Conservative' | 'Balanced' | 'Aggressive';
export type GoalHorizon = 'Short-Term' | 'Long-Term' | 'Both';

export interface InvestmentRange {
  min: number;
  max: number;
  frequency: 'monthly' | 'initial';
}

export interface UserFinancialProfile {
  userId: string;
  age: number;
  targetRetirementAge: number;
  retirementGoalAmount: number;
  investmentRange: InvestmentRange;
  monthlyTarget?: number;
  minimumMonthly?: number;
  assumedAnnualReturn?: number;
  region?: Region;
  riskTolerance: RiskTolerance;
  goalHorizon: GoalHorizon;
  selectedGoals: string[];
  onboardingCompleted: boolean;
  createdAt: string;
}

export type FeedbackPriority = 'Action Needed' | 'Optimization' | 'On Track';

export interface AdminFeedbackInsight {
  id: string;
  title: string;
  summary: string;
  recommendation: string;
  category: 'Asset Drift' | 'Rebalancing' | 'Fee Optimization' | 'Tax-Loss Harvesting' | 'Risk Compliance';
  priority: FeedbackPriority;
  impactEstimate: string;
  affectedAsset: string;
  datasetName: string;
  publishedAt: string;
  publishedBy: string;
}

export interface DatasetUploadRecord {
  id: string;
  fileName: string;
  fileSize: string;
  fileType: string;
  recordsProcessed: number;
  anomaliesDetected: number;
  insightsGenerated: number;
  uploadedAt: string;
  status: 'Published' | 'Ready to Publish';
}

export type PortfolioTimeframe = '1D' | '1W' | '1M' | '1Y' | 'ALL';

export interface PortfolioPoint {
  label: string;
  value: number;
  benchmark: number;
}

export interface AllocationSlice {
  name: string;
  ticker: string;
  value: number; // percentage
  amount: number;
  color: string;
  dailyChange: number;
}

export type NewsCategory = 'All' | 'Geopolitics & Policy' | 'Central Banks' | 'Markets' | 'Tech';
export type SentimentType = 'Bullish' | 'Bearish' | 'Neutral';
export type NewsSourceBadge = string;

export interface NewsArticle {
  id: string;
  region: Region;
  headline: string;
  source: NewsSourceBadge;
  sourceFullName: string;
  timestamp: string;
  publishedAtIso: string;
  category: Exclude<NewsCategory, 'All'>;
  sentiment: SentimentType;
  impactScore: number; // 1 - 10
  summary: string;
  portfolioEffect: string;
  actionableAdvice: string;
  affectedTickers: string[];
  url: string;
  isBreaking?: boolean;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  relatedTickers?: string[];
  provider?: string;
  model?: string | null;
  isFallback?: boolean;
  errorMessage?: string | null;
}

export interface DatasetMetricSummary {
  key: string;
  region: Region;
  rowCount: number;
  startDate: string;
  endDate: string;
  lastClose: number;
  cagrPct: number;
  recent1yReturnPct: number;
  annualVolatilityPct: number;
  maxDrawdownPct: number;
  sharpeRatio: number;
  avgDeliverablePct: number | null;
  riskScore?: number;
}

export interface DatasetStatusSummary {
  loadedAt: string;
  india: { files: number; rows: number };
  global: { files: number; rows: number };
  totalFiles: number;
  totalRows: number;
}

export interface TradeRecommendation {
  id: string;
  symbol: string;
  displaySymbol: string;
  name: string;
  assetClass: string;
  side: 'BUY' | 'SELL';
  actionLabel: string;
  allocationPct: number;
  recommendedAmount: number;
  price: number;
  changePct: number;
  quantity: number;
  targetPrice: number;
  upsidePct: number;
  riskLevel: string;
  goalTag: string;
  rationale: string;
  datasetMetrics?: DatasetMetricSummary | null;
  executedRecently?: boolean;
}

export interface PersonalizedTradePlan {
  region: Region;
  marketSource: string;
  deployBudget: number;
  frequency: 'monthly' | 'initial';
  riskTolerance: RiskTolerance;
  goalHorizon: GoalHorizon;
  yearsToRetire: number;
  selectedGoals: string[];
  recommendations: TradeRecommendation[];
  datasetStatus?: DatasetStatusSummary;
  topDatasetPicks?: DatasetMetricSummary[];
  aiCommentary?: string;
  aiProvider?: string;
}

export interface PortfolioHolding {
  id: string;
  symbol: string;
  displaySymbol: string;
  name: string;
  assetClass: string;
  quantity: number;
  avgPrice: number;
  livePrice: number;
  dayChangePct: number;
  marketValue: number;
  pnl: number;
  pnlPct: number;
}

export interface ExecutedTradeOrder {
  id: string;
  symbol: string;
  name: string;
  side: 'BUY' | 'SELL';
  orderType: string;
  quantity: number;
  price: number;
  totalAmount: number;
  rationale: string;
  goalTag: string;
  status: string;
  createdAt: string;
}

export interface PortfolioSnapshot {
  region: Region;
  marketSource: string;
  investedTotal: number;
  holdings: PortfolioHolding[];
  orders: ExecutedTradeOrder[];
}

export type MarketStatus = 'Live' | 'Delayed' | 'Market closed';

export interface LiveQuoteItem {
  symbol: string;
  price: number | null;
  currency: string;
  prevClose: number | null;
  changePct: number | null;
  source: string;
  exchangeTimestamp: string | null;
  fetchedAt: string;
  delayMs?: number | null;
  priceAgeMs?: number | null;
  ageLabel?: 'price age' | 'measured delay';
  marketStatus: MarketStatus;
  isStale: boolean;
  error?: string;
}

export interface AlertSettings {
  userId?: string;
  enabled: boolean;
  dailyDropPct: number;
  avgBuyDropPct: number;
  portfolioDropPct: number;
  muted: boolean;
  quietStart: string;
  quietEnd: string;
  updatedAt?: string;
}

export interface LossAlertItem {
  id: string;
  region: Region;
  ruleType: 'DAILY_DROP' | 'AVG_BUY_DROP' | 'PORTFOLIO_DROP';
  symbol: string;
  name: string;
  alertDate: string;
  lossPct: number;
  lossAmount: number;
  price: number;
  currency: string;
  priceTime: string | null;
  marketStatus: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface ApiKeysStatus {
  NEWSDATA_API_KEY: { configured: boolean; masked: string; source: string };
  GEMINI_API_KEY: { configured: boolean; masked: string; source: string };
  OPENAI_API_KEY: { configured: boolean; masked: string; source: string };
  NEWS_API_KEY: { configured: boolean; masked: string; source: string };
  MARKET_DATA_API_KEY: {
    configured: boolean;
    masked: string;
    provider?: string;
    source: string;
  };
  activeProviders: {
    ai: string;
    news: string;
    marketData: string;
  };
}
