import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useRegion } from '../context/RegionContext';
import { getAuthToken } from '../services/apiClient';

interface TargetScenario {
  annualReturn: number;
  projectedValue: number;
  shortfallOrSurplus: number;
  requiredMonthly: number;
}

interface HoldingShare {
  symbol: string;
  name: string;
  value: number;
  sharePct: number;
  concentrationRisk: 'High' | 'Moderate' | 'Diversified';
}

interface TargetAnalysisData {
  region: 'india' | 'global';
  currency: 'INR' | 'USD';
  goal: number;
  monthsLeft: number;
  yearsLeft: number;
  monthlyTarget: number;
  investedThisMonth: number;
  amountInvested: number;
  currentValue: number;
  gainOrLoss: number;
  gainOrLossPct: number;
  holdingsBreakdown: HoldingShare[];
  overallConcentrationRisk: string;
  assumedScenario: TargetScenario;
  lowerScenario: TargetScenario;
  requiredAnnualReturn: { rate: number | null; realistic: boolean; note: string };
  verdictCode: 'ON_TRACK' | 'INCREASE' | 'REDUCE' | 'GOAL_REACHED';
  verdictLabel: string;
  suggestedMonthlyTarget: number;
  deltaMonthly: number;
  staleOrMissingPrices: Array<{ symbol: string; reason: string; priceTime: string | null }>;
  disclaimer: string;
}

interface TargetAnalysisPanelProps {
  onRequestUpdateTarget?: () => void;
}

export const TargetAnalysisPanel: React.FC<TargetAnalysisPanelProps> = ({
  onRequestUpdateTarget,
}) => {
  const { region, formatCurrency, formatCompactCurrency } = useRegion();
  const [analysis, setAnalysis] = useState<TargetAnalysisData | null>(null);
  const [explanation, setExplanation] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalysis = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/insights/target-analysis?region=${region}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.analysis) {
        throw new Error(data?.error || `Unable to load target analysis (${res.status}).`);
      }
      setAnalysis(data.analysis);
      setExplanation(data.explanation || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load target analysis.');
    } finally {
      setLoading(false);
    }
  }, [region]);

  useEffect(() => {
    void loadAnalysis();
  }, [loadAnalysis]);

  if (loading) {
    return (
      <div className="p-6 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] flex items-center gap-2 text-xs text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#1B6BC2]" />
        <span>Calculating target analysis from your holdings and goal...</span>
      </div>
    );
  }

  if (error || !analysis) {
    return (
      <div className="p-5 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] text-xs text-[#EF4444]">
        {error || 'Target analysis unavailable.'}
      </div>
    );
  }

  const verdictStyle =
    analysis.verdictCode === 'INCREASE'
      ? 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200 dark:border-amber-500/30'
      : analysis.verdictCode === 'GOAL_REACHED' || analysis.verdictCode === 'ON_TRACK'
      ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46] dark:bg-[#10B981]/10 dark:text-emerald-200 dark:border-[#10B981]/30'
      : 'bg-[#F0F6FC] border-blue-200 text-[#1E3A8A] dark:bg-[#3B82F6]/10 dark:text-blue-200 dark:border-[#3B82F6]/30';

  return (
    <section className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-card space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-[#1B6BC2]" />
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              Target Analysis ({region === 'india' ? 'India ₹' : 'Global $'})
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Calculated in code from your executed holdings, goal, and assumed return rates
          </p>
        </div>

        <span
          className={`self-start sm:self-auto px-3 py-1 rounded-full text-xs font-extrabold border inline-flex items-center gap-1.5 ${verdictStyle}`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{analysis.verdictLabel}</span>
        </span>
      </div>

      {/* Plain-language explanation of the calculated numbers */}
      <p className="text-xs text-slate-700 dark:text-slate-300 bg-[#F0F6FC] dark:bg-[#0B1120] border border-blue-100 dark:border-[#1F2937] rounded-xl p-3.5 leading-relaxed">
        {explanation}
      </p>

      {/* Missing / older prices warning */}
      {analysis.staleOrMissingPrices.length > 0 && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <strong>Price timing note:</strong>{' '}
            {analysis.staleOrMissingPrices
              .map(
                (p) =>
                  `${p.symbol} (${p.reason}${
                    p.priceTime ? `, as of ${new Date(p.priceTime).toLocaleString()}` : ''
                  })`
              )
              .join('; ')}
            .
          </div>
        </div>
      )}

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs tabular-nums">
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937]">
          <span className="text-slate-500 block">Amount Invested</span>
          <span className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5 block">
            {formatCurrency(analysis.amountInvested, { decimals: 2 })}
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937]">
          <span className="text-slate-500 block">Current Value</span>
          <span className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5 block">
            {formatCurrency(analysis.currentValue, { decimals: 2 })}
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937]">
          <span className="text-slate-500 block">Gain / Loss</span>
          <span
            className={`text-base font-extrabold mt-0.5 inline-flex items-center gap-1 ${
              analysis.gainOrLoss >= 0 ? 'text-[#059669]' : 'text-[#DC2626]'
            }`}
          >
            {analysis.gainOrLoss >= 0 ? (
              <TrendingUp className="w-4 h-4" />
            ) : (
              <TrendingDown className="w-4 h-4" />
            )}
            <span>
              {analysis.gainOrLoss >= 0 ? '+' : ''}
              {formatCurrency(analysis.gainOrLoss, { decimals: 2 })} ({analysis.gainOrLossPct}%)
            </span>
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937]">
          <span className="text-slate-500 block">Invested This Month</span>
          <span className="text-base font-extrabold text-[#1B6BC2] mt-0.5 block">
            {formatCurrency(analysis.investedThisMonth, { decimals: 2 })}
          </span>
        </div>
      </div>

      {/* Goal & Horizon Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs tabular-nums">
        <div className="p-3 rounded-xl border border-slate-200 dark:border-[#1F2937]">
          <span className="text-slate-500 block">Goal</span>
          <span className="font-bold text-slate-900 dark:text-white">
            {formatCompactCurrency(analysis.goal)}
          </span>
        </div>
        <div className="p-3 rounded-xl border border-slate-200 dark:border-[#1F2937]">
          <span className="text-slate-500 block">Time Left</span>
          <span className="font-bold text-slate-900 dark:text-white">
            {analysis.yearsLeft} yrs ({analysis.monthsLeft} mo)
          </span>
        </div>
        <div className="p-3 rounded-xl border border-slate-200 dark:border-[#1F2937]">
          <span className="text-slate-500 block">Current Monthly Target</span>
          <span className="font-bold text-slate-900 dark:text-white">
            {formatCurrency(analysis.monthlyTarget)}/mo
          </span>
        </div>
        <div className="p-3 rounded-xl border border-slate-200 dark:border-[#1F2937]">
          <span className="text-slate-500 block">Required Annual Return</span>
          <span
            className={`font-bold ${
              analysis.requiredAnnualReturn.realistic ? 'text-slate-900 dark:text-white' : 'text-[#DC2626]'
            }`}
          >
            {analysis.requiredAnnualReturn.rate !== null
              ? `${(analysis.requiredAnnualReturn.rate * 100).toFixed(2)}%/yr`
              : 'Not realistic'}
          </span>
        </div>
      </div>

      {/* Two Scenarios Side-by-Side: Assumed Rate vs -3 Points Lower */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs tabular-nums">
        {[
          { title: 'Assumed Return Scenario', s: analysis.assumedScenario },
          { title: 'Lower Return Scenario (-3 pts)', s: analysis.lowerScenario },
        ].map(({ title, s }) => (
          <div
            key={title}
            className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 dark:text-white">{title}</span>
              <span className="px-2 py-0.5 rounded bg-[#1B6BC2]/10 text-[#1B6BC2] font-bold">
                {(s.annualReturn * 100).toFixed(0)}%/yr
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Projected at Retirement</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {formatCurrency(Math.round(s.projectedValue))}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">
                {s.shortfallOrSurplus >= 0 ? 'Projected Surplus' : 'Projected Shortfall'}
              </span>
              <span
                className={`font-bold ${
                  s.shortfallOrSurplus >= 0 ? 'text-[#059669]' : 'text-[#DC2626]'
                }`}
              >
                {s.shortfallOrSurplus >= 0 ? '+' : ''}
                {formatCurrency(Math.round(s.shortfallOrSurplus))}
              </span>
            </div>
            <div className="flex justify-between pt-1 border-t border-slate-200 dark:border-[#1F2937]">
              <span className="text-slate-500">Required Monthly</span>
              <span className="font-extrabold text-[#1B6BC2]">
                {formatCurrency(s.requiredMonthly)}/mo
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Concentration Risk Breakdown */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <h4 className="font-bold text-slate-800 dark:text-slate-200">
            Holdings Share & Concentration Risk
          </h4>
          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] font-semibold">
            {analysis.overallConcentrationRisk}
          </span>
        </div>
        {analysis.holdingsBreakdown.length === 0 ? (
          <p className="text-xs text-slate-500">No holdings in this region yet.</p>
        ) : (
          <div className="space-y-1.5">
            {analysis.holdingsBreakdown.map((h) => (
              <div
                key={h.symbol}
                className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] tabular-nums"
              >
                <span className="font-bold text-slate-900 dark:text-white">{h.symbol}</span>
                <div className="flex items-center gap-3">
                  <span className="text-slate-500">{formatCurrency(h.value, { decimals: 2 })}</span>
                  <span className="font-bold">{h.sharePct}%</span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      h.concentrationRisk === 'High'
                        ? 'bg-red-100 text-red-700'
                        : h.concentrationRisk === 'Moderate'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {h.concentrationRisk}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Explicit user confirmation (never auto-changes target) */}
      {(analysis.verdictCode === 'INCREASE' || analysis.verdictCode === 'REDUCE') &&
        onRequestUpdateTarget && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-[#1F2937] text-xs">
            <span className="text-slate-600 dark:text-slate-300">
              Your target will <strong>never</strong> change automatically. Would you like to review and update it to{' '}
              <strong>{formatCurrency(analysis.suggestedMonthlyTarget)}/mo</strong>?
            </span>
            <button
              type="button"
              onClick={onRequestUpdateTarget}
              className="px-4 py-2 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-slate-900 font-bold transition-colors"
            >
              Review & Update Target
            </button>
          </div>
        )}

      <p className="text-[11px] text-slate-400">{analysis.disclaimer}</p>
    </section>
  );
};
