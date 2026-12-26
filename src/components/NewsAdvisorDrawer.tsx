import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  Bot,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { NewsArticle, UserFinancialProfile } from '../types';
import { apiAnalyzeNews } from '../services/apiClient';
import { useRegion } from '../context/RegionContext';

interface NewsAdvisorDrawerProps {
  article: NewsArticle | null;
  profile: UserFinancialProfile | null;
  onClose: () => void;
  onAskFollowUp: (question: string) => void;
}

const SOURCE_BADGE_STYLES: Record<string, string> = {
  'Times of India': 'bg-amber-500/15 text-amber-500 border-amber-500/30',
  'The Hindu': 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  NYT: 'bg-slate-500/15 text-slate-700 dark:text-slate-200 border-slate-500/30',
  CNN: 'bg-red-500/15 text-red-500 border-red-500/30',
  'ABC News': 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
};

export const NewsAdvisorDrawer: React.FC<NewsAdvisorDrawerProps> = ({
  article,
  profile,
  onClose,
  onAskFollowUp,
}) => {
  const { region, config, formatCurrency } = useRegion();
  const [analyzing, setAnalyzing] = useState(false);
  const [livePortfolioEffect, setLivePortfolioEffect] = useState<string | null>(null);
  const [liveAdvice, setLiveAdvice] = useState<string | null>(null);
  const [liveTickers, setLiveTickers] = useState<string[] | null>(null);
  const [analysisProvider, setAnalysisProvider] = useState<string | null>(null);

  useEffect(() => {
    if (!article) return;
    setLivePortfolioEffect(null);
    setLiveAdvice(null);
    setLiveTickers(null);
    setAnalysisProvider(null);
    setAnalyzing(true);

    void apiAnalyzeNews(article, region)
      .then((res) => {
        setLivePortfolioEffect(res.portfolioEffect);
        setLiveAdvice(res.actionableAdvice);
        setLiveTickers(res.affectedTickers);
        setAnalysisProvider(res.provider);
      })
      .catch(() => {})
      .finally(() => setAnalyzing(false));
  }, [article, region]);

  if (!article) return null;

  const displayEffect = livePortfolioEffect || article.portfolioEffect;
  const displayAdvice = liveAdvice || article.actionableAdvice;
  const displayTickers = liveTickers || article.affectedTickers;

  const sentimentStyle =
    article.sentiment === 'Bullish'
      ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30'
      : article.sentiment === 'Bearish'
      ? 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30'
      : 'bg-slate-500/15 text-slate-400 border-slate-500/30';

  const SentimentIcon =
    article.sentiment === 'Bullish'
      ? TrendingUp
      : article.sentiment === 'Bearish'
      ? TrendingDown
      : BarChart3;

  const riskLabel = profile?.riskTolerance ?? 'Balanced';
  const horizonLabel = profile?.goalHorizon ?? 'Both';

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex justify-end">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-[#0E427E]/60 backdrop-blur-sm"
        />

        {/* Slide-Over Panel */}
        <motion.aside
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 28, stiffness: 280 }}
          className="relative z-10 w-full max-w-lg h-full bg-white dark:bg-[#111827] border-l border-slate-200 dark:border-[#1F2937] shadow-2xl flex flex-col"
        >
          {/* Header */}
          <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-[#1F2937] flex items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#3B82F6]/10 border border-[#3B82F6]/30 text-[#3B82F6] text-[11px] font-semibold">
                  <Bot className="w-3.5 h-3.5" />
                  <span>Betterment AI Investment Advisor</span>
                </div>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] text-slate-600 dark:text-slate-300">
                  {config.flag} {region === 'india' ? 'RBI / SEBI Context' : 'Fed / SEC Context'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                    SOURCE_BADGE_STYLES[article.source] ??
                    'bg-[#3B82F6]/10 text-[#3B82F6] border-[#3B82F6]/25'
                  }`}
                >
                  {article.source}
                </span>
                <span>•</span>
                <span>{article.timestamp}</span>
                <span>•</span>
                <span className="text-[#3B82F6] font-medium">{article.category}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI Advisor Drawer"
              className="p-2 rounded-xl bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                {article.headline}
              </h2>

              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${sentimentStyle}`}
                >
                  <SentimentIcon className="w-3.5 h-3.5" />
                  <span>{article.sentiment}</span>
                </span>

                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] text-slate-700 dark:text-slate-200 tabular-nums">
                  <span>Market Impact Score:</span>
                  <span
                    className={
                      article.impactScore >= 8
                        ? 'text-[#EF4444]'
                        : article.impactScore >= 6
                        ? 'text-[#3B82F6]'
                        : 'text-[#10B981]'
                    }
                  >
                    {article.impactScore}/10
                  </span>
                </span>
              </div>
            </div>

            {/* 1. What Happened */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937]">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                <AlertCircle className="w-4 h-4 text-[#3B82F6]" />
                <span>1. What Happened ({article.sourceFullName})</span>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {article.summary}
              </p>
            </div>

            {/* 2. How It Affects Your Portfolio */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937]">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <BarChart3 className="w-4 h-4 text-[#10B981]" />
                  <span>2. How It Affects Your Portfolio</span>
                </div>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#3B82F6]/10 text-[#3B82F6]">
                  {riskLabel} • {horizonLabel}
                </span>
              </div>
              {analyzing ? (
                <div className="flex items-center gap-2 text-xs text-slate-500 py-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#3B82F6]" />
                  <span>Analyzing impact against your holdings & profile...</span>
                </div>
              ) : (
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {displayEffect}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {displayTickers.map((ticker) => (
                  <span
                    key={ticker}
                    className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] text-slate-700 dark:text-slate-300"
                  >
                    {ticker}
                  </span>
                ))}
              </div>
            </div>

            {/* 3. Actionable Investment Advice */}
            <div className="p-4 rounded-xl bg-[#3B82F6]/10 border border-[#3B82F6]/30">
              <div className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-[#3B82F6] mb-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  <span>3. Actionable Investment Advice</span>
                </div>
                {analysisProvider && (
                  <span className="text-[10px] font-mono lowercase opacity-80">
                    {analysisProvider}
                  </span>
                )}
              </div>
              <p className="text-sm font-medium text-slate-900 dark:text-white leading-relaxed">
                {displayAdvice}
              </p>
              {profile && (
                <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                  <span>
                    Calibrated for your {profile.targetRetirementAge - profile.age}-year runway and{' '}
                    {formatCurrency(profile.investmentRange.min)}–
                    {formatCurrency(profile.investmentRange.max)}/
                    {profile.investmentRange.frequency === 'monthly' ? 'mo' : 'init'} plan.
                  </span>
                </p>
              )}
            </div>

            {/* Quick Actions */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  onAskFollowUp(`How should I adjust my portfolio after: "${article.headline}"?`);
                  onClose();
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#FACC15] hover:bg-[#FDE047] text-[#0F172A] text-xs font-bold flex items-center justify-center gap-2 shadow-md transition-all"
              >
                <Bot className="w-4 h-4" />
                <span>Ask Follow-Up in AI Chat</span>
              </button>
              <a
                href={article.url}
                target="_blank"
                rel="noreferrer"
                className="py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 hover:border-[#3B82F6] transition-colors"
              >
                <span>Open {article.source}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Regulatory Disclaimer Footer */}
          <div className="p-4 border-t border-slate-200 dark:border-[#1F2937] bg-slate-50 dark:bg-[#0B1120] flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <ShieldAlert className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <span>
              {config.regulatorBadge}: AI-generated insights are for informational purposes and do
              not constitute licensed fiduciary advice.
            </span>
          </div>
        </motion.aside>
      </div>
    </AnimatePresence>
  );
};
