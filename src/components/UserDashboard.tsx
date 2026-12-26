import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  Bot,
  CandlestickChart,
  CheckCircle2,
  ChevronRight,
  Flame,
  Globe2,
  Loader2,
  Newspaper,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  AdminFeedbackInsight,
  AuthUser,
  ChatMessage,
  FeedbackPriority,
  LiveQuoteItem,
  NewsArticle,
  NewsCategory,
  NewsSourceBadge,
  PersonalizedTradePlan,
  PortfolioSnapshot,
  TradeRecommendation,
  UserFinancialProfile,
} from '../types';
import {
  apiAiChat,
  apiExecuteTrades,
  apiGetNews,
  apiGetPortfolio,
  apiGetQuotes,
  apiGetTradePlan,
} from '../services/apiClient';
import { useRegion } from '../context/RegionContext';
import { getFeedbackForRegion } from '../utils/storage';
import { NewsAdvisorDrawer } from './NewsAdvisorDrawer';
import { LossAlertsPanel } from './LossAlertsPanel';
import { TargetAnalysisPanel } from './TargetAnalysisPanel';
import { STOCK_CATALOG, StockSuggestion } from '../data/stockCatalog';

interface UserDashboardProps {
  user: AuthUser;
  financialProfile: UserFinancialProfile | null;
  publishedFeedback: AdminFeedbackInsight[];
  activeSection: 'trades' | 'overview' | 'news' | 'insights';
  onEditFinancialProfile: () => void;
  onNavigateSection?: (section: 'trades' | 'overview' | 'news' | 'insights') => void;
}

const ALLOCATION_COLORS = [
  '#1B6BC2',
  '#10B981',
  '#F59E0B',
  '#6366F1',
  '#14B8A6',
  '#EC4899',
  '#8B5CF6',
  '#06B6D4',
];

const NEWS_CATEGORIES: NewsCategory[] = [
  'All',
  'Geopolitics & Policy',
  'Central Banks',
  'Markets',
  'Tech',
];

const PRIORITY_BADGES: Record<FeedbackPriority, string> = {
  'Action Needed': 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30',
  Optimization: 'bg-[#3B82F6]/15 text-[#3B82F6] border-[#3B82F6]/30',
  'On Track': 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30',
};

const SOURCE_BADGE_STYLES: Record<NewsSourceBadge, string> = {
  'Times of India': 'bg-amber-500/15 text-amber-500 border-amber-500/30',
  'The Hindu': 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  NYT: 'bg-slate-500/15 text-slate-700 dark:text-slate-200 border-slate-500/30',
  CNN: 'bg-red-500/15 text-red-500 border-red-500/30',
  'ABC News': 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
};

export const UserDashboard: React.FC<UserDashboardProps> = ({
  user,
  financialProfile,
  publishedFeedback,
  activeSection,
  onEditFinancialProfile,
  onNavigateSection,
}) => {
  const { region, config, formatCurrency, formatCompactCurrency } = useRegion();
  const [selectedCategory, setSelectedCategory] = useState<NewsCategory>('All');
  const [selectedSource, setSelectedSource] = useState<'All' | NewsSourceBadge>('All');
  const [newsFeed, setNewsFeed] = useState<NewsArticle[]>([]);
  const [newsProvider, setNewsProvider] = useState<string>('newsdata.io-live');
  const [loadingNews, setLoadingNews] = useState<boolean>(true);
  const [newsError, setNewsError] = useState<string | null>(null);
  const [isRefreshingNews, setIsRefreshingNews] = useState(false);
  const [lastWireSync, setLastWireSync] = useState<string>('Just now');
  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);

  // Personalized Trade Plan & Portfolio Execution State
  const [tradePlan, setTradePlan] = useState<PersonalizedTradePlan | null>(null);
  const [portfolioSnapshot, setPortfolioSnapshot] = useState<PortfolioSnapshot | null>(null);
  const [loadingTrades, setLoadingTrades] = useState(true);
  const [executingId, setExecutingId] = useState<string | null>(null);
  const [tradeFeedbackMsg, setTradeFeedbackMsg] = useState<string | null>(null);
  const [liveQuotesMap, setLiveQuotesMap] = useState<Record<string, LiveQuoteItem>>({});

  // Confirm Order Modal State
  const [pendingOrder, setPendingOrder] = useState<
    | { kind: 'single'; rec: TradeRecommendation }
    | { kind: 'all'; recs: TradeRecommendation[]; totalAmount: number }
    | null
  >(null);

  // Add New Manual Trade Modal State
  const [showAddTradeModal, setShowAddTradeModal] = useState(false);
  const [customStockName, setCustomStockName] = useState('');
  const [customSelectedStock, setCustomSelectedStock] = useState<StockSuggestion | null>(null);
  const [showStockSuggestions, setShowStockSuggestions] = useState(false);
  const [customPrice, setCustomPrice] = useState('');
  const [customQuantity, setCustomQuantity] = useState('');
  const [customTradeError, setCustomTradeError] = useState<string | null>(null);
  const [isSubmittingCustomTrade, setIsSubmittingCustomTrade] = useState(false);

  const stockSuggestions = useMemo(() => {
    const catalog = STOCK_CATALOG[region] || [];
    const q = customStockName.trim().toLowerCase();
    if (!q) return catalog.slice(0, 6);
    return catalog
      .filter(
        (item) =>
          item.displaySymbol.toLowerCase().includes(q) ||
          item.symbol.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.assetClass.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [region, customStockName]);

  // Ask Betterment AI Chat State
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  const chatInputRef = useRef<HTMLInputElement>(null);

  const loadPersonalizedTradesAndPortfolio = useCallback(async () => {
    setLoadingTrades(true);
    try {
      const [plan, snap] = await Promise.all([
        apiGetTradePlan(region),
        apiGetPortfolio(region),
      ]);
      setTradePlan(plan);
      setPortfolioSnapshot(snap);
    } catch {
      // Handled gracefully
    } finally {
      setLoadingTrades(false);
    }
  }, [region]);

  useEffect(() => {
    void loadPersonalizedTradesAndPortfolio();
  }, [loadPersonalizedTradesAndPortfolio, financialProfile]);

  // Sync live NewsData.io financial news & AI chat greeting when region changes
  useEffect(() => {
    setSelectedSource('All');
    setSelectedCategory('All');
    setSelectedArticle(null);
    setTradeFeedbackMsg(null);
    setLoadingNews(true);
    setNewsError(null);

    void apiGetNews(region, false)
      .then((res) => {
        setNewsFeed(res.articles || []);
        setNewsProvider(res.provider);
        if (res.error) setNewsError(res.error);
        setLastWireSync(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        );
      })
      .catch((err) => {
        setNewsFeed([]);
        setNewsError(err instanceof Error ? err.message : 'Unable to fetch live financial news.');
      })
      .finally(() => setLoadingNews(false));

    const firstName = user.name.split(' ')[0];
    setChatMessages([
      {
        id: `welcome-ai-${region}`,
        sender: 'ai',
        text:
          region === 'india'
            ? `Namaste ${firstName}. Your personalized Indian trade plan is calibrated for your ${
                financialProfile?.riskTolerance ?? 'Balanced'
              } profile (${financialProfile?.selectedGoals?.join(', ') || 'Wealth Compounding'}). Ask me about any trade or live NewsData.io headline.`
            : `Hello ${firstName}. Your personalized Global trade plan is calibrated for your ${
                financialProfile?.riskTolerance ?? 'Balanced'
              } profile (${financialProfile?.selectedGoals?.join(', ') || 'Wealth Compounding'}). Ask me about any trade or live NewsData.io headline.`,
        timestamp: 'Live',
        relatedTickers:
          region === 'india'
            ? ['NIFTYBEES.NS', 'RELIANCE.NS', 'GOLDBEES.NS']
            : ['SPY', 'MSFT', 'BND'],
      },
    ]);

    const interval = window.setInterval(() => {
      void apiGetNews(region, false)
        .then((res) => {
          if (res.articles?.length) {
            setNewsFeed(res.articles);
            setNewsProvider(res.provider);
            setLastWireSync(
              new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            );
          }
        })
        .catch(() => {});
    }, 300000);

    return () => window.clearInterval(interval);
  }, [region, user.name, financialProfile]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeSection]);

  // Poll unified backend GET /api/quotes?symbols=... every 20s for real-time prices & market status
  useEffect(() => {
    const symbols = Array.from(
      new Set([
        ...(tradePlan?.recommendations.map((r) => r.symbol) ?? []),
        ...(portfolioSnapshot?.holdings.map((h) => h.symbol) ?? []),
      ])
    );
    if (symbols.length === 0) return;

    let cancelled = false;
    const fetchQuotes = async () => {
      try {
        const res = await apiGetQuotes(symbols);
        if (cancelled) return;
        setLiveQuotesMap((prev) => {
          const next = { ...prev };
          for (const q of res.quotes) {
            next[q.symbol.toUpperCase()] = q;
          }
          return next;
        });
      } catch {
        // Keep last known quotes on transient error (never invent prices)
      }
    };

    void fetchQuotes();
    const timer = window.setInterval(() => void fetchQuotes(), 20_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [tradePlan?.recommendations, portfolioSnapshot?.holdings]);

  const handleExecuteSingleTrade = async (rec: TradeRecommendation) => {
    setExecutingId(rec.id);
    setTradeFeedbackMsg(null);
    try {
      await apiExecuteTrades(region, [
        {
          symbol: rec.symbol,
          name: rec.name,
          side: rec.side,
          quantity: rec.quantity,
          price: rec.price,
          rationale: rec.rationale,
          goalTag: rec.goalTag,
          assetClass: rec.assetClass,
        },
      ]);
      setTradeFeedbackMsg(
        `Order FILLED: ${rec.side} ${rec.quantity} ${rec.displaySymbol} @ ${formatCurrency(
          rec.price,
          { decimals: 2 }
        )} (${formatCurrency(rec.recommendedAmount)})`
      );
      await loadPersonalizedTradesAndPortfolio();
    } catch (err) {
      setTradeFeedbackMsg(err instanceof Error ? err.message : 'Trade execution failed.');
    } finally {
      setExecutingId(null);
    }
  };

  const handleExecuteFullPlan = async () => {
    if (!tradePlan || tradePlan.recommendations.length === 0) return;
    setExecutingId('ALL');
    setTradeFeedbackMsg(null);
    try {
      const payload = tradePlan.recommendations.map((rec) => ({
        symbol: rec.symbol,
        name: rec.name,
        side: rec.side,
        quantity: rec.quantity,
        price: rec.price,
        rationale: rec.rationale,
        goalTag: rec.goalTag,
        assetClass: rec.assetClass,
      }));
      const res = await apiExecuteTrades(region, payload);
      setTradeFeedbackMsg(
        `Executed full personalized plan (${res.executedCount} orders filled totaling ${formatCurrency(
          tradePlan.deployBudget
        )}) and updated your live holdings.`
      );
      await loadPersonalizedTradesAndPortfolio();
    } catch (err) {
      setTradeFeedbackMsg(err instanceof Error ? err.message : 'Batch execution failed.');
    } finally {
      setExecutingId(null);
    }
  };

  const handleConfirmPendingOrder = async () => {
    if (!pendingOrder) return;
    const order = pendingOrder;
    setPendingOrder(null);
    if (order.kind === 'single') {
      await handleExecuteSingleTrade(order.rec);
    } else {
      await handleExecuteFullPlan();
    }
  };

  const openAddTradeModal = () => {
    setCustomStockName('');
    setCustomSelectedStock(null);
    setShowStockSuggestions(false);
    setCustomPrice('');
    setCustomQuantity('');
    setCustomTradeError(null);
    setShowAddTradeModal(true);
  };

  const handleSelectStockSuggestion = (stock: StockSuggestion) => {
    setCustomSelectedStock(stock);
    setCustomStockName(stock.name);
    setCustomPrice(String(stock.price));
    setShowStockSuggestions(false);
    setCustomTradeError(null);
  };

  const handleAddCustomTrade = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomTradeError(null);
    const trimmedName = customStockName.trim();
    const parsedPrice = Number(customPrice);
    const parsedQty = Number(customQuantity);

    if (!trimmedName) {
      setCustomTradeError('Please enter a stock name or symbol.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setCustomTradeError('Please enter a valid buy price greater than 0.');
      return;
    }
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setCustomTradeError('Please enter a valid quantity greater than 0.');
      return;
    }

    const derivedSymbol =
      customSelectedStock?.symbol ||
      trimmedName
        .split(/\s+/)[0]
        .toUpperCase()
        .replace(/[^A-Z0-9._-]/g, '')
        .slice(0, 12) ||
      'STOCK';

    setIsSubmittingCustomTrade(true);
    setTradeFeedbackMsg(null);
    try {
      await apiExecuteTrades(region, [
        {
          symbol: derivedSymbol,
          name: customSelectedStock?.name || trimmedName,
          side: 'BUY',
          quantity: parsedQty,
          price: parsedPrice,
          rationale: 'Manually added stock position',
          goalTag: 'Manual Trade',
          assetClass: customSelectedStock?.assetClass || 'Equity',
        },
      ]);
      const totalValue = parsedPrice * parsedQty;
      setTradeFeedbackMsg(
        `Added to portfolio: BUY ${parsedQty} ${trimmedName} @ ${formatCurrency(parsedPrice, {
          decimals: 2,
        })} (${formatCurrency(totalValue, { decimals: 2 })})`
      );
      setShowAddTradeModal(false);
      await loadPersonalizedTradesAndPortfolio();
    } catch (err) {
      setCustomTradeError(err instanceof Error ? err.message : 'Unable to add trade.');
    } finally {
      setIsSubmittingCustomTrade(false);
    }
  };

  const handleManualNewsRefresh = async () => {
    setIsRefreshingNews(true);
    setNewsError(null);
    try {
      const res = await apiGetNews(region, true);
      setNewsFeed(res.articles || []);
      setNewsProvider(res.provider);
      setLastWireSync(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
    } catch (err) {
      setNewsError(err instanceof Error ? err.message : 'Unable to refresh NewsData.io feed.');
    } finally {
      setIsRefreshingNews(false);
    }
  };

  const handleSendChat = async (promptText?: string) => {
    const query = (promptText ?? chatInput).trim();
    if (!query || chatSending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const historyPayload = chatMessages.slice(-6).map((m) => ({
      sender: m.sender,
      text: m.text,
    }));
    const newsPayload = filteredNews.slice(0, 5).map((n) => ({
      source: n.source,
      headline: n.headline,
      summary: n.summary,
    }));

    setChatMessages((prev) => [...prev, userMsg]);
    if (!promptText) setChatInput('');
    setChatSending(true);

    try {
      const reply = await apiAiChat(query, region, historyPayload, newsPayload);
      const aiMsg: ChatMessage = {
        id: `ai-${Date.now() + 1}`,
        sender: 'ai',
        text: reply.text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        relatedTickers: reply.tickers,
        provider: reply.provider,
        model: reply.model,
        isFallback: Boolean(reply.isFallback),
        errorMessage: reply.errorMessage,
      };
      setChatMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      setChatMessages((prev) => [
        ...prev,
        {
          id: `ai-err-${Date.now()}`,
          sender: 'ai',
          text:
            err instanceof Error
              ? err.message
              : 'Unable to reach AI advisor backend.',
          timestamp: 'Error',
          isFallback: true,
        },
      ]);
    } finally {
      setChatSending(false);
    }
  };

  const realHoldings = useMemo(
    () => portfolioSnapshot?.holdings ?? [],
    [portfolioSnapshot]
  );
  const totalPortfolioValue = portfolioSnapshot?.investedTotal ?? 0;
  const totalCostBasis = useMemo(
    () => realHoldings.reduce((sum, h) => sum + h.quantity * h.avgPrice, 0),
    [realHoldings]
  );
  const totalPnl = totalPortfolioValue - totalCostBasis;
  const totalPnlPct = totalCostBasis > 0 ? (totalPnl / totalCostBasis) * 100 : 0;

  const realAllocations = useMemo(() => {
    if (totalPortfolioValue <= 0) return [];
    return realHoldings.map((holding, idx) => ({
      ticker: holding.displaySymbol || holding.symbol,
      name: holding.name,
      quantity: holding.quantity,
      avgPrice: holding.avgPrice,
      amount: holding.marketValue,
      value: Number(((holding.marketValue / totalPortfolioValue) * 100).toFixed(1)),
      dailyChange: holding.dayChangePct,
      color: ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length],
    }));
  }, [realHoldings, totalPortfolioValue]);

  const holdingsChartData = useMemo(
    () =>
      realHoldings.map((h) => ({
        symbol: h.displaySymbol || h.symbol,
        costBasis: Number((h.quantity * h.avgPrice).toFixed(2)),
        marketValue: Number(h.marketValue.toFixed(2)),
      })),
    [realHoldings]
  );
  const regionalFeedback = useMemo(
    () => getFeedbackForRegion(publishedFeedback, region),
    [publishedFeedback, region]
  );

  const regionSources = useMemo(
    () => Array.from(new Set(newsFeed.map((a) => a.source))).slice(0, 6),
    [newsFeed]
  );

  const filteredNews = useMemo(() => {
    return newsFeed.filter((item) => {
      const catMatch = selectedCategory === 'All' || item.category === selectedCategory;
      const srcMatch = selectedSource === 'All' || item.source === selectedSource;
      return catMatch && srcMatch;
    });
  }, [newsFeed, selectedCategory, selectedSource]);

  const yearsToRetire = financialProfile
    ? Math.max(1, financialProfile.targetRetirementAge - (financialProfile.age ?? 28))
    : 28;

  const quickPrompts =
    region === 'india'
      ? [
          'Explain my personalized India trades',
          'How do RBI repo rates affect my plan?',
          'Should I increase GOLDBEES allocation?',
        ]
      : [
          'Explain my personalized Global trades',
          'How do US tariffs affect AAPL?',
          'Should I add more BND or SGOV?',
        ];

  return (
    <div className="space-y-6">
      {/* Personalized Financial Profile Ribbon */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {financialProfile ? (
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#10B981]/10 border border-[#10B981]/30 text-[#10B981] font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Personalized Profile Active</span>
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] font-semibold tabular-nums">
              Risk: <span className="text-[#3B82F6]">{financialProfile.riskTolerance}</span>
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] font-semibold tabular-nums">
              Horizon: {financialProfile.goalHorizon} ({yearsToRetire} yrs)
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] font-semibold tabular-nums">
              Goal: {formatCompactCurrency(financialProfile.retirementGoalAmount)}
            </span>
            <div className="hidden sm:flex items-center gap-1.5">
              {financialProfile.selectedGoals.slice(0, 3).map((g) => (
                <span
                  key={g}
                  className="px-2 py-0.5 rounded-full text-[11px] bg-[#3B82F6]/10 text-[#3B82F6] border border-[#3B82F6]/25 font-medium"
                >
                  {g}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
            <Target className="w-4 h-4 text-[#3B82F6] shrink-0" />
            <span>
              Using <strong>{config.flag} {config.shortLabel}</strong> Balanced defaults. Complete
              your financial profile to customize every trade size, goal tag, and risk weight.
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={onEditFinancialProfile}
          className="self-start lg:self-auto px-3.5 py-2 rounded-xl bg-[#3B82F6]/10 hover:bg-[#3B82F6]/20 border border-[#3B82F6]/30 text-xs font-semibold text-[#3B82F6] flex items-center gap-2 transition-colors shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>{financialProfile ? 'Recalibrate Trades & Profile' : 'Personalize My Trades'}</span>
        </button>
      </div>

      {/* Per-User Loss Alerts Banner, Controls, Settings & History */}
      {(activeSection === 'trades' || activeSection === 'overview') && <LossAlertsPanel />}

      {/* PERSONALIZED TRADES & EXECUTION ENGINE (Separate View) */}
      {activeSection === 'trades' && (
      <section
        className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-card space-y-5"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#3B82F6]/15 border border-[#3B82F6]/30 text-[#3B82F6] text-[11px] font-bold">
                <CandlestickChart className="w-3.5 h-3.5" />
                <span>Personalized Trade Plan</span>
              </span>
              {tradePlan && (
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] text-slate-500 dark:text-slate-400">
                  Feed: {tradePlan.marketSource}
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              Recommended Trades Tailored to Your Profile
            </h2>
            {tradePlan && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Sized for{' '}
                <strong className="text-slate-800 dark:text-slate-200">
                  {formatCurrency(tradePlan.deployBudget)}
                  {tradePlan.frequency === 'monthly' ? '/mo SIP' : ' initial'}
                </strong>{' '}
                • <strong>{tradePlan.riskTolerance}</strong> risk •{' '}
                <strong>{tradePlan.goalHorizon}</strong> horizon •{' '}
                <strong>{tradePlan.yearsToRetire} yrs</strong> to retirement
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={openAddTradeModal}
              className="px-4 py-2.5 rounded-xl bg-[#1B6BC2] hover:bg-[#13549D] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add New Trade</span>
            </button>
            <button
              type="button"
              disabled={loadingTrades || executingId !== null || !tradePlan}
              onClick={() => {
                if (!tradePlan || tradePlan.recommendations.length === 0) return;
                setPendingOrder({
                  kind: 'all',
                  recs: tradePlan.recommendations,
                  totalAmount: tradePlan.deployBudget,
                });
              }}
              className="px-4 py-2.5 rounded-xl bg-[#FACC15] hover:bg-[#FDE047] disabled:opacity-50 text-[#0F172A] text-xs font-bold flex items-center gap-2 shadow-md transition-all"
            >
              {executingId === 'ALL' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>Execute Full Personalized Plan</span>
            </button>
          </div>
        </div>

        {tradeFeedbackMsg && (
          <div className="p-3.5 rounded-xl bg-[#10B981]/10 border border-[#10B981]/35 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
            <span>{tradeFeedbackMsg}</span>
          </div>
        )}

        {loadingTrades && !tradePlan ? (
          <div className="py-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#3B82F6]" />
            <span>Computing personalized trades from your profile & market prices...</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {tradePlan?.recommendations.map((rec) => (
              <div
                key={rec.id}
                className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] hover:border-[#3B82F6]/60 transition-all flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30">
                        {rec.actionLabel}
                      </span>
                      <span className="text-[11px] font-bold tabular-nums text-[#3B82F6]">
                        {rec.allocationPct}% weight
                      </span>
                      {liveQuotesMap[rec.symbol.toUpperCase()] && (() => {
                        const lq = liveQuotesMap[rec.symbol.toUpperCase()];
                        const statusStyle =
                          lq.marketStatus === 'Live'
                            ? 'bg-[#10B981]/15 text-[#059669] border-[#10B981]/30'
                            : lq.marketStatus === 'Delayed'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30'
                            : 'bg-slate-100 dark:bg-[#161F31] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#1F2937]';
                        return (
                          <span
                            title={
                              lq.exchangeTimestamp
                                ? `Source: ${lq.source} • Exchange time: ${new Date(lq.exchangeTimestamp).toLocaleString()}`
                                : `Source: ${lq.source}`
                            }
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${statusStyle}`}
                          >
                            {lq.marketStatus}
                          </span>
                        );
                      })()}
                    </div>
                    <span
                      className={`text-xs font-bold tabular-nums ${
                        (liveQuotesMap[rec.symbol.toUpperCase()]?.changePct ?? rec.changePct) >= 0
                          ? 'text-[#10B981]'
                          : 'text-[#EF4444]'
                      }`}
                    >
                      {(liveQuotesMap[rec.symbol.toUpperCase()]?.changePct ?? rec.changePct) >= 0 ? '+' : ''}
                      {liveQuotesMap[rec.symbol.toUpperCase()]?.changePct ?? rec.changePct}% today
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {rec.displaySymbol}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                        {rec.name}
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="text-sm font-extrabold text-slate-900 dark:text-white block">
                        {formatCurrency(rec.recommendedAmount)}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {rec.quantity} units @{' '}
                        {formatCurrency(
                          liveQuotesMap[rec.symbol.toUpperCase()]?.price ?? rec.price,
                          { decimals: 2 }
                        )}
                      </span>
                      {liveQuotesMap[rec.symbol.toUpperCase()]?.exchangeTimestamp && (
                        <span className="text-[10px] text-slate-400 block">
                          Last:{' '}
                          {new Date(
                            liveQuotesMap[rec.symbol.toUpperCase()].exchangeTimestamp!
                          ).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="px-2 py-0.5 rounded-full bg-[#3B82F6]/10 text-[#3B82F6] border border-[#3B82F6]/25 font-semibold">
                      Goal: {rec.goalTag}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] text-slate-600 dark:text-slate-300 tabular-nums">
                      1Y Target: {formatCurrency(rec.targetPrice)} (+{rec.upsidePct}%)
                    </span>
                  </div>

                  <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {rec.rationale}
                  </p>
                  {rec.datasetMetrics && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px] font-semibold tabular-nums">
                      <span className="px-2 py-0.5 rounded bg-[#10B981]/10 text-[#059669] border border-[#10B981]/25">
                        CAGR {rec.datasetMetrics.cagrPct}%
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#1B6BC2]/10 text-[#1B6BC2] border border-[#1B6BC2]/25">
                        Sharpe {rec.datasetMetrics.sharpeRatio}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-[#111827] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#1F2937]">
                        Vol {rec.datasetMetrics.annualVolatilityPct}%
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-[#111827] text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-[#1F2937]">
                        MDD {rec.datasetMetrics.maxDrawdownPct}%
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-200/80 dark:border-[#1F2937] flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Risk: <strong>{rec.riskLevel}</strong>
                  </span>
                  <button
                    type="button"
                    disabled={executingId !== null}
                    onClick={() => setPendingOrder({ kind: 'single', rec })}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                      rec.executedRecently
                        ? 'bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30'
                        : 'bg-[#1B6BC2] hover:bg-[#13549D] text-white shadow-sm'
                    }`}
                  >
                    {executingId === rec.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : rec.executedRecently ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3 h-3" />
                    )}
                    <span>{rec.executedRecently ? 'Buy Again' : 'Execute Trade'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Executed Holdings & Order Ledger */}
        {portfolioSnapshot &&
          (portfolioSnapshot.holdings.length > 0 || portfolioSnapshot.orders.length > 0) && (
            <div className="pt-4 border-t border-slate-200 dark:border-[#1F2937] grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                  Your Executed Holdings ({config.flag} {config.shortLabel})
                </h3>
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#1F2937]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-[#0B1120] text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2 px-3 font-semibold">Asset</th>
                        <th className="py-2 px-3 font-semibold">Qty</th>
                        <th className="py-2 px-3 font-semibold">Avg Price</th>
                        <th className="py-2 px-3 font-semibold text-right">Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#1F2937]">
                      {portfolioSnapshot.holdings.map((h) => (
                        <tr key={h.id}>
                          <td className="py-2 px-3 font-bold text-slate-900 dark:text-white">
                            {h.displaySymbol}
                          </td>
                          <td className="py-2 px-3 tabular-nums text-slate-600 dark:text-slate-300">
                            {h.quantity}
                          </td>
                          <td className="py-2 px-3 tabular-nums text-slate-600 dark:text-slate-300">
                            {formatCurrency(h.avgPrice, { decimals: 2 })}
                          </td>
                          <td className="py-2 px-3 text-right font-bold tabular-nums text-[#10B981]">
                            {formatCurrency(h.marketValue, { decimals: 2 })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                  Recent Filled Orders
                </h3>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {portfolioSnapshot.orders.slice(0, 6).map((ord) => (
                    <div
                      key={ord.id}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#10B981]/15 text-[#10B981]">
                            {ord.side} {ord.status}
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white truncate">
                            {ord.symbol}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {ord.quantity} units @ {formatCurrency(ord.price, { decimals: 2 })} •{' '}
                          {ord.goalTag}
                        </p>
                      </div>
                      <span className="font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
                        {formatCurrency(ord.totalAmount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
      </section>
      )}

      {/* Portfolio Performance Hero + Asset Allocation Donut (Separate View — Real Executed Holdings Only) */}
      {activeSection === 'overview' && (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {realHoldings.length === 0 ? (
          <div className="xl:col-span-12 min-w-0 p-8 sm:p-10 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-card">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Total Net Portfolio Value ({config.currencyCode})
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/25">
                {config.flag} {config.shortLabel}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-3">
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-white">
                {formatCurrency(0, { decimals: 2 })}
              </h2>
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-[#0B1120] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#1F2937]">
                0 Holdings
              </span>
            </div>

            <div className="mt-8 rounded-2xl border border-dashed border-slate-300 dark:border-[#1F2937] bg-[#F0F6FC]/70 dark:bg-[#0B1120]/60 p-8 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#1B6BC2]/10 text-[#1B6BC2] flex items-center justify-center mx-auto mb-3">
                <CandlestickChart className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                No stocks in your portfolio yet
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto mt-1.5">
                Only trades you execute or add appear here. Add a stock you bought or execute a trade from{' '}
                <span className="font-semibold text-slate-900 dark:text-white">My Trades</span>.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={openAddTradeModal}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#1B6BC2] hover:bg-[#13549D] text-white font-bold text-sm shadow-sm transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add New Trade</span>
                </button>
                {onNavigateSection && (
                  <button
                    type="button"
                    onClick={() => onNavigateSection('trades')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-slate-900 font-bold text-sm shadow-sm transition-colors"
                  >
                    <span>Go to My Trades</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="xl:col-span-8 min-w-0 p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-card">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Total Net Portfolio Value ({config.currencyCode})
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/25">
                      {config.flag} {config.shortLabel}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-baseline gap-3 mt-1">
                    <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-white">
                      {formatCurrency(totalPortfolioValue, { decimals: 2 })}
                    </h2>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold tabular-nums border ${
                        totalPnl >= 0
                          ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30'
                          : 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30'
                      }`}
                    >
                      {totalPnl >= 0 ? (
                        <TrendingUp className="w-3.5 h-3.5" />
                      ) : (
                        <TrendingDown className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {totalPnl >= 0 ? '+' : ''}
                        {formatCurrency(totalPnl, { decimals: 2 })} ({totalPnlPct >= 0 ? '+' : ''}
                        {totalPnlPct.toFixed(2)}%)
                      </span>
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
                    Invested Cost Basis: {formatCurrency(totalCostBasis, { decimals: 2 })} across {realHoldings.length}{' '}
                    {realHoldings.length === 1 ? 'position' : 'positions'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-start">
                  <button
                    type="button"
                    onClick={openAddTradeModal}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1B6BC2] hover:bg-[#13549D] text-white font-bold text-xs shadow-sm transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add New Trade</span>
                  </button>
                  {onNavigateSection && (
                    <button
                      type="button"
                      onClick={() => onNavigateSection('trades')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-slate-900 font-bold text-xs shadow-sm transition-colors"
                    >
                      <span>Buy More in My Trades</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="h-[270px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={holdingsChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#CBD5E1"
                      opacity={0.4}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="symbol"
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(val: number) => formatCompactCurrency(val)}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                      width={68}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2E8F0',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#0F172A',
                        boxShadow: '0 10px 25px rgba(15, 23, 42, 0.08)',
                      }}
                      formatter={(value: number, name: string) => [
                        formatCurrency(value, { decimals: 2 }),
                        name === 'marketValue' ? 'Market Value' : 'Cost Basis',
                      ]}
                    />
                    <Bar
                      dataKey="costBasis"
                      name="costBasis"
                      fill="#93C5FD"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="marketValue"
                      name="marketValue"
                      fill="#1B6BC2"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="xl:col-span-4 min-w-0 p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-card flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {region === 'india' ? 'Your Holdings Allocation' : 'Your Global Allocation'}
                  </h3>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#1B6BC2]/10 text-[#1B6BC2]">
                    {realHoldings.length} {realHoldings.length === 1 ? 'Holding' : 'Holdings'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Positions from your executed trades only
                </p>
              </div>

              <div className="h-[180px] w-full my-2 relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={realAllocations}
                      cx="50%"
                      cy="50%"
                      innerRadius={54}
                      outerRadius={76}
                      paddingAngle={3}
                      dataKey="value"
                      stroke="none"
                    >
                      {realAllocations.map((slice) => (
                        <Cell key={slice.ticker} fill={slice.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2E8F0',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#0F172A',
                        boxShadow: '0 10px 25px rgba(15, 23, 42, 0.08)',
                      }}
                      formatter={(
                        value: number,
                        _name: string,
                        item: { payload?: { ticker?: string; amount?: number } }
                      ) => [
                        `${value}% (${formatCurrency(item?.payload?.amount ?? 0, { decimals: 2 })})`,
                        item?.payload?.ticker ?? 'Weight',
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                    {config.shortLabel}
                  </span>
                  <span className="text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                    {realHoldings.length} {realHoldings.length === 1 ? 'Stock' : 'Stocks'}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {realAllocations.map((slice) => (
                  <div
                    key={slice.ticker}
                    className="flex items-center justify-between text-xs py-1.5 border-b last:border-b-0 border-slate-100 dark:border-[#1F2937]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: slice.color }}
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800 dark:text-slate-200 truncate">
                          {slice.name}
                        </p>
                        <p className="text-[10px] text-slate-400 tabular-nums">
                          {slice.quantity} qty • Avg {formatCurrency(slice.avgPrice, { decimals: 2 })}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatCompactCurrency(slice.amount)}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {slice.value}%
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          slice.dailyChange >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                        }`}
                      >
                        {slice.dailyChange >= 0 ? '+' : ''}
                        {slice.dailyChange}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
      )}

      {/* Admin-Synced AI Feedback Card + Target Analysis (Separate View) */}
      {activeSection === 'insights' && (
      <div className="space-y-6">
        <TargetAnalysisPanel onRequestUpdateTarget={onEditFinancialProfile} />
        <section
          className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-card"
        >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#3B82F6]" />
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Admin-Synced Institutional AI Feedback
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Live portfolio drift, TER/fee optimization, and {config.regulatorBadge} advisories
            </p>
          </div>
          <span className="self-start sm:self-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#10B981]/10 border border-[#10B981]/30 text-[#10B981] text-[11px] font-semibold tabular-nums">
            <Radio className="w-3 h-3 animate-pulse" />
            <span>{regionalFeedback.length} Active Insights</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {regionalFeedback.slice(0, 6).map((item, idx) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04 }}
              className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                      PRIORITY_BADGES[item.priority]
                    }`}
                  >
                    {item.priority}
                  </span>
                  <span className="text-[11px] font-semibold text-[#10B981] tabular-nums">
                    {item.impactEstimate}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                  {item.title}
                </h4>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.summary}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200/80 dark:border-[#1F2937] space-y-1.5">
                <p className="text-xs font-medium text-[#3B82F6] leading-snug">
                  {item.recommendation}
                </p>
                <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                  <span className="truncate max-w-[160px]">{item.datasetName}</span>
                  <span>{item.affectedAsset}</span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>
      </div>
      )}

      {/* Real-Time News & Political Intelligence Engine + Ask Betterment AI (Separate View) */}
      {activeSection === 'news' && (
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 min-w-0 p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-card">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Globe2 className="w-5 h-5 text-[#3B82F6]" />
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  {region === 'india'
                    ? 'India Stocks & Policy Wire'
                    : 'Global Stocks & Geopolitical Wire'}
                </h3>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#3B82F6]/10 text-[#3B82F6] border border-[#3B82F6]/25">
                  {config.flag} NewsData.io Day-to-Day Finance
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Provider: <span className="font-mono">{newsProvider}</span> • Sync:{' '}
                <span className="tabular-nums">{lastWireSync}</span>
              </p>
            </div>

            <button
              type="button"
              onClick={handleManualNewsRefresh}
              className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] hover:border-[#3B82F6] text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#3B82F6] ${isRefreshingNews ? 'animate-spin' : ''}`}
              />
              <span>Pull Live Wire</span>
            </button>
          </div>

          <div className="space-y-2.5 mb-4">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 shrink-0 mr-1">
                Source:
              </span>
              <button
                type="button"
                onClick={() => setSelectedSource('All')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap border transition-all ${
                  selectedSource === 'All'
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                    : 'bg-slate-50 dark:bg-[#0B1120] border-slate-200 dark:border-[#1F2937] text-slate-600 dark:text-slate-300'
                }`}
              >
                All Sources
              </button>
              {regionSources.map((src) => {
                const active = selectedSource === src;
                return (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setSelectedSource(src)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap border transition-all ${
                      active
                        ? 'bg-[#3B82F6] border-[#3B82F6] text-white shadow-sm'
                        : 'bg-slate-50 dark:bg-[#0B1120] border-slate-200 dark:border-[#1F2937] text-slate-600 dark:text-slate-300 hover:border-slate-400'
                    }`}
                  >
                    {src}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {NEWS_CATEGORIES.map((category) => {
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedCategory(category)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition-all ${
                      active
                        ? 'bg-[#3B82F6]/15 border-[#3B82F6] text-[#3B82F6]'
                        : 'bg-slate-50 dark:bg-[#0B1120] border-slate-200 dark:border-[#1F2937] text-slate-600 dark:text-slate-300 hover:border-slate-400'
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3.5">
            {loadingNews ? (
              <div className="p-10 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#3B82F6]" />
                <span>Retrieving live day-to-day financial news from NewsData.io...</span>
              </div>
            ) : newsError ? (
              <div className="p-6 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-center text-xs text-[#EF4444]">
                {newsError}
              </div>
            ) : filteredNews.length === 0 ? (
              <div className="p-8 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-dashed border-slate-200 dark:border-[#1F2937] text-center text-xs text-slate-500">
                No headlines match this combined source and category filter. Try selecting{' '}
                <strong>All</strong> category.
              </div>
            ) : (
              filteredNews.map((article) => {
                const isBullish = article.sentiment === 'Bullish';
                const isBearish = article.sentiment === 'Bearish';
                const sentimentClass = isBullish
                  ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30'
                  : isBearish
                  ? 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30'
                  : 'bg-slate-500/15 text-slate-500 dark:text-slate-300 border-slate-500/30';

                return (
                  <div
                    key={article.id}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] hover:border-[#3B82F6]/50 transition-all"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        {article.isBreaking && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#EF4444]/15 text-[#EF4444] font-bold uppercase tracking-wider">
                            <Flame className="w-3 h-3" />
                            Live
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold border ${
                            SOURCE_BADGE_STYLES[article.source] ??
                            'bg-[#3B82F6]/10 text-[#3B82F6] border-[#3B82F6]/25'
                          }`}
                        >
                          <Newspaper className="w-3 h-3" />
                          <span>{article.source}</span>
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                          {article.timestamp}
                        </span>
                        <span className="text-slate-400">•</span>
                        <span className="text-[#3B82F6] font-semibold">{article.category}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${sentimentClass}`}
                        >
                          {isBullish && <TrendingUp className="w-3 h-3" />}
                          {isBearish && <TrendingDown className="w-3 h-3" />}
                          <span>{article.sentiment}</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] text-slate-700 dark:text-slate-200">
                          Impact {article.impactScore}/10
                        </span>
                      </div>
                    </div>

                    <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                      {article.headline}
                    </h4>
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {article.summary}
                    </p>

                    <div className="mt-3 pt-3 border-t border-slate-200/80 dark:border-[#1F2937] flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {article.affectedTickers.map((t) => (
                          <span
                            key={t}
                            className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] text-slate-600 dark:text-slate-300"
                          >
                            {t}
                          </span>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedArticle(article)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#3B82F6]/15 hover:bg-[#3B82F6] text-[#3B82F6] hover:text-white border border-[#3B82F6]/30 text-xs font-semibold flex items-center gap-1.5 transition-all"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Analyze & Advise</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Ask Betterment AI Interactive Chat Bar */}
        <div className="xl:col-span-4 min-w-0 p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-card flex flex-col h-[640px]">
          <div className="pb-4 border-b border-slate-200 dark:border-[#1F2937]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#3B82F6]/15 border border-[#3B82F6]/30 flex items-center justify-center">
                  <Bot className="w-4 h-4 text-[#3B82F6]" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Ask Betterment AI
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {config.flag} Backend AI + Profile Advisor
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#10B981]/15 text-[#10B981]">
                Online
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto py-4 space-y-3 pr-1">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[90%] p-3.5 rounded-2xl text-xs leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-[#3B82F6] text-white rounded-br-sm'
                      : 'bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] text-slate-800 dark:text-slate-200 rounded-bl-sm'
                  }`}
                >
                  <p>{msg.text}</p>
                  {msg.relatedTickers && msg.relatedTickers.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {msg.relatedTickers.map((t) => (
                        <span
                          key={t}
                          className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-white/80 dark:bg-[#111827] text-[#3B82F6] border border-slate-200 dark:border-[#1F2937]"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <span className="text-[10px] text-slate-400 mt-1 px-1 tabular-nums flex flex-wrap items-center gap-1.5">
                  <span>{msg.timestamp}</span>
                  {msg.isFallback ? (
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 font-bold">
                      Fallback (not from Gemini)
                    </span>
                  ) : msg.provider === 'gemini-live' ? (
                    <span className="px-1.5 py-0.5 rounded bg-[#10B981]/15 text-[#059669] border border-[#10B981]/25 font-semibold">
                      Gemini ({msg.model || 'gemini-3.8-flash'})
                    </span>
                  ) : msg.provider ? (
                    <span>• {msg.provider}</span>
                  ) : null}
                  {msg.errorMessage && (
                    <span className="text-[#DC2626] font-medium">({msg.errorMessage})</span>
                  )}
                </span>
              </div>
            ))}
            {chatSending && (
              <div className="flex items-start">
                <div className="px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] text-xs text-slate-500 inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1B6BC2]" />
                  <span>Thinking with Gemini...</span>
                </div>
              </div>
            )}
          </div>

          <div className="pb-3 flex gap-1.5 overflow-x-auto">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleSendChat(prompt)}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] hover:border-[#3B82F6] text-[11px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendChat();
            }}
            className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-[#1F2937]"
          >
            <input
              ref={chatInputRef}
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={
                region === 'india'
                  ? 'Ask about your trades, RBI, or NIFTY...'
                  : 'Ask about your trades, Fed, or SPY...'
              }
              className="flex-1 px-3.5 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] focus:outline-none focus:border-[#3B82F6]"
            />
            <button
              type="submit"
              disabled={chatSending}
              aria-label="Send message to Betterment AI"
              className="p-2.5 rounded-xl bg-[#FACC15] hover:bg-[#FDE047] disabled:opacity-50 text-[#0F172A] transition-colors shrink-0 shadow-sm"
            >
              {chatSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </form>

          <p className="mt-2.5 text-[10px] text-slate-400 flex items-center gap-1">
            <ArrowUpRight className="w-3 h-3 shrink-0" />
            <span>
              Powered by SQLite backend + Gemini/OpenAI keys (when configured)
            </span>
          </p>
        </div>
      </section>
      )}

      {/* Persistent Regulatory Compliance Disclaimer */}
      <footer className="p-4 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] flex items-start sm:items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
        <ShieldAlert className="w-4 h-4 text-[#3B82F6] shrink-0 mt-0.5 sm:mt-0" />
        <span>
          AI-generated insights and trade ideas are for informational purposes and do not constitute
          licensed fiduciary advice.
        </span>
      </footer>

      <NewsAdvisorDrawer
        article={selectedArticle}
        profile={financialProfile}
        onClose={() => setSelectedArticle(null)}
        onAskFollowUp={(q) => {
          void handleSendChat(q);
          chatInputRef.current?.focus();
        }}
      />

      {/* Confirm Order Floating Modal */}
      {pendingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1B6BC2]/35 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-order-title"
          onClick={() => setPendingOrder(null)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white text-slate-900 shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="h-1.5 w-full bg-gradient-to-r from-[#1B6BC2] via-[#3B82F6] to-[#10B981]" />
            <div className="p-6">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#1B6BC2]/10 text-[#1B6BC2] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 id="confirm-order-title" className="text-lg font-extrabold text-slate-900">
                      Confirm Order
                    </h3>
                    <p className="text-xs text-slate-500">
                      {pendingOrder.kind === 'single'
                        ? 'Review order details before adding to your portfolio'
                        : `Review ${pendingOrder.recs.length} orders in your personalized plan`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingOrder(null)}
                  aria-label="Close confirm order dialog"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {pendingOrder.kind === 'single' ? (
                <div className="rounded-xl bg-[#F0F6FC] border border-blue-100 p-4 space-y-2.5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 text-xs font-medium">Stock / Instrument</span>
                    <span className="font-bold text-slate-900 text-right">
                      {pendingOrder.rec.displaySymbol} ({pendingOrder.rec.name})
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 text-xs font-medium">Order Side</span>
                    <span className="px-2 py-0.5 rounded bg-[#10B981]/15 text-[#059669] text-xs font-extrabold">
                      {pendingOrder.rec.side}
                    </span>
                  </div>
                  <div className="flex items-center justify-between tabular-nums">
                    <span className="text-slate-500 text-xs font-medium">Price per Unit</span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(pendingOrder.rec.price, { decimals: 2 })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between tabular-nums">
                    <span className="text-slate-500 text-xs font-medium">Quantity</span>
                    <span className="font-semibold text-slate-900">{pendingOrder.rec.quantity}</span>
                  </div>
                  <div className="pt-2.5 border-t border-blue-200/70 flex items-center justify-between tabular-nums">
                    <span className="text-xs font-bold text-slate-700">Estimated Total</span>
                    <span className="text-base font-extrabold text-[#1B6BC2]">
                      {formatCurrency(pendingOrder.rec.recommendedAmount, { decimals: 2 })}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-[#F0F6FC] border border-blue-100 p-4 space-y-2 text-xs">
                  <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                    {pendingOrder.recs.map((rec) => (
                      <div
                        key={rec.id}
                        className="flex items-center justify-between py-1.5 border-b last:border-b-0 border-blue-200/60"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">{rec.displaySymbol}</p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            {rec.quantity} units @ {formatCurrency(rec.price, { decimals: 2 })}
                          </p>
                        </div>
                        <span className="font-bold text-slate-900 tabular-nums">
                          {formatCurrency(rec.recommendedAmount, { decimals: 2 })}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2.5 border-t border-blue-200/70 flex items-center justify-between tabular-nums">
                    <span className="font-bold text-slate-700">Total Order Value</span>
                    <span className="text-base font-extrabold text-[#1B6BC2]">
                      {formatCurrency(pendingOrder.totalAmount, { decimals: 2 })}
                    </span>
                  </div>
                </div>
              )}

              <div className="mt-5 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setPendingOrder(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmPendingOrder()}
                  className="px-5 py-2.5 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-slate-900 text-xs font-extrabold shadow-sm transition-colors flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirm Order</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Add New Trade Floating Modal */}
      {showAddTradeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1B6BC2]/35 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-trade-title"
          onClick={() => setShowAddTradeModal(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white text-slate-900 shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="h-1.5 w-full bg-gradient-to-r from-[#1B6BC2] via-[#3B82F6] to-[#10B981]" />
            <form onSubmit={handleAddCustomTrade} className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#1B6BC2]/10 text-[#1B6BC2] flex items-center justify-center shrink-0">
                    <Plus className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 id="add-trade-title" className="text-lg font-extrabold text-slate-900">
                      Add New Trade
                    </h3>
                    <p className="text-xs text-slate-500">
                      Enter the stock you bought to add it directly to your portfolio
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddTradeModal(false)}
                  aria-label="Close add new trade dialog"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3.5">
                <div className="relative">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700">
                      Stock Name / Symbol
                    </label>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#1B6BC2]/10 text-[#1B6BC2]">
                      {config.flag} {region === 'india' ? 'NSE / BSE' : 'NYSE / NASDAQ'}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={customStockName}
                    onChange={(e) => {
                      setCustomStockName(e.target.value);
                      setCustomSelectedStock(null);
                      setShowStockSuggestions(true);
                    }}
                    onFocus={() => setShowStockSuggestions(true)}
                    onBlur={() => {
                      window.setTimeout(() => setShowStockSuggestions(false), 160);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setShowStockSuggestions(false);
                    }}
                    placeholder={
                      region === 'india'
                        ? 'Search e.g. Reliance, TCS, HDFC, Infosys...'
                        : 'Search e.g. Apple, NVIDIA, Microsoft, SPY...'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B6BC2]/30 focus:border-[#1B6BC2]"
                    autoComplete="off"
                    autoFocus
                  />

                  {showStockSuggestions && stockSuggestions.length > 0 && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 z-20 max-h-56 overflow-y-auto rounded-xl bg-white border border-slate-200 shadow-xl py-1">
                      <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                        {customStockName.trim()
                          ? `Matching ${region === 'india' ? 'Indian' : 'Global'} Stocks`
                          : `Popular ${region === 'india' ? 'Indian' : 'Global'} Stocks`}
                      </div>
                      {stockSuggestions.map((stock) => (
                        <button
                          key={stock.symbol}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectStockSuggestion(stock);
                          }}
                          className="w-full px-3 py-2 text-left hover:bg-[#F0F6FC] transition-colors flex items-center justify-between gap-3 border-b last:border-b-0 border-slate-100"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-extrabold text-slate-900">
                                {stock.displaySymbol}
                              </span>
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                                {stock.exchange}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 truncate">{stock.name}</p>
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <span className="text-xs font-bold text-[#1B6BC2] block">
                              {formatCurrency(stock.price, { decimals: 2 })}
                            </span>
                            <span className="text-[10px] text-slate-400">{stock.assetClass}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {customSelectedStock && (
                    <p className="mt-1 text-[11px] text-[#059669] font-medium">
                      Selected: <strong>{customSelectedStock.displaySymbol}</strong> ({customSelectedStock.exchange}) • Reference price auto-filled (you can edit it)
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Buy Price ({config.currencySymbol})
                    </label>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={customPrice}
                      onChange={(e) => setCustomPrice(e.target.value)}
                      placeholder={region === 'india' ? 'e.g. 2450' : 'e.g. 185.50'}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1B6BC2]/30 focus:border-[#1B6BC2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Quantity
                    </label>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={customQuantity}
                      onChange={(e) => setCustomQuantity(e.target.value)}
                      placeholder="e.g. 10"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1B6BC2]/30 focus:border-[#1B6BC2]"
                    />
                  </div>
                </div>

                {Number(customPrice) > 0 && Number(customQuantity) > 0 && (
                  <div className="rounded-xl bg-[#F0F6FC] border border-blue-100 px-4 py-3 flex items-center justify-between tabular-nums">
                    <span className="text-xs font-semibold text-slate-600">Total Investment</span>
                    <span className="text-base font-extrabold text-[#1B6BC2]">
                      {formatCurrency(Number(customPrice) * Number(customQuantity), { decimals: 2 })}
                    </span>
                  </div>
                )}

                {customTradeError && (
                  <p className="text-xs font-semibold text-[#EF4444] bg-[#EF4444]/10 border border-[#EF4444]/25 rounded-lg px-3 py-2">
                    {customTradeError}
                  </p>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddTradeModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingCustomTrade}
                  className="px-5 py-2.5 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 text-slate-900 text-xs font-extrabold shadow-sm transition-colors flex items-center gap-1.5"
                >
                  {isSubmittingCustomTrade ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>Add to Portfolio</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
};
