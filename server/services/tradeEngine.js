import { getRegionalQuotes } from './marketService.js';
import {
  getDatasetMetricsForSymbol,
  getDatasetStatus,
  getTopDatasetPicks,
} from './datasetService.js';
import { generateTradePlanCommentary } from './aiService.js';

function getDefaultProfileForRegion(region = 'india') {
  if (region === 'india') {
    return {
      age: 29,
      targetRetirementAge: 58,
      retirementGoalAmount: 25000000,
      investmentRange: { min: 15000, max: 50000, frequency: 'monthly' },
      riskTolerance: 'Balanced',
      goalHorizon: 'Both',
      selectedGoals: ['Home Down Payment', 'Early Retirement', 'Wealth Compounding'],
    };
  }
  return {
    age: 29,
    targetRetirementAge: 60,
    retirementGoalAmount: 1500000,
    investmentRange: { min: 500, max: 2000, frequency: 'monthly' },
    riskTolerance: 'Balanced',
    goalHorizon: 'Both',
    selectedGoals: ['Home Down Payment', 'Early Retirement', 'Wealth Compounding'],
  };
}

function normalizeBudgetForRegion(profile, region) {
  if (Number.isFinite(Number(profile?.monthlyTarget)) && Number(profile.monthlyTarget) > 0) {
    const target = Number(profile.monthlyTarget);
    if (region === 'global' && target >= 4000) {
      return Math.max(250, Math.round(target / 84));
    }
    if (region === 'india' && target <= 3000) {
      return Math.max(5000, Math.round(target * 84));
    }
    return Math.round(target);
  }

  const min = Number(profile?.investmentRange?.min) || (region === 'india' ? 15000 : 500);
  const max = Number(profile?.investmentRange?.max) || (region === 'india' ? 50000 : 2000);
  const mid = min === max ? min : Math.round((min + max) / 2);

  // If user saved profile in INR (e.g. >= 5000) and switched region to global or vice versa, normalize sensibly
  if (region === 'global' && min >= 4000) {
    return Math.max(250, Math.round(mid / 84));
  }
  if (region === 'india' && max <= 3000) {
    return Math.max(5000, Math.round(mid * 84));
  }
  return mid;
}

export async function buildPersonalizedTradePlan(profileInput, region = 'india', existingOrders = []) {
  const profile = profileInput || getDefaultProfileForRegion(region);
  const { source: marketSource, quotes } = await getRegionalQuotes(region);

  const risk = profile.riskTolerance || 'Balanced';
  const horizon = profile.goalHorizon || 'Both';
  const goals = Array.isArray(profile.selectedGoals) && profile.selectedGoals.length > 0
    ? profile.selectedGoals
    : ['Wealth Compounding'];

  const yearsToRetire = Math.max(1, (profile.targetRetirementAge || 60) - (profile.age || 28));
  const deployBudget = normalizeBudgetForRegion(profile, region);
  const freqLabel = profile.investmentRange?.frequency === 'initial' ? 'Initial Lump-Sum' : 'Monthly SIP';

  const hasShortTermGoal =
    horizon === 'Short-Term' ||
    horizon === 'Both' ||
    goals.some((g) => ['Emergency Fund', 'Home Down Payment', 'Travel'].includes(g));
  const hasGrowthGoal =
    horizon === 'Long-Term' ||
    horizon === 'Both' ||
    goals.some((g) => ['Early Retirement', 'Wealth Compounding', 'Education'].includes(g));

  // Build base weights per risk tolerance
  let weights;
  if (region === 'india') {
    if (risk === 'Conservative') {
      weights = {
        'NIFTYBEES.NS': 26,
        'HDFCBANK.NS': 12,
        'TCS.NS': 10,
        'RELIANCE.NS': 6,
        'MID150BEES.NS': 0,
        'GOLDBEES.NS': 14,
        'LIQUIDBEES.NS': 32,
      };
    } else if (risk === 'Aggressive') {
      weights = {
        'NIFTYBEES.NS': 34,
        'MID150BEES.NS': 22,
        'RELIANCE.NS': 18,
        'TCS.NS': 12,
        'HDFCBANK.NS': 8,
        'GOLDBEES.NS': 6,
        'LIQUIDBEES.NS': 0,
      };
    } else {
      weights = {
        'NIFTYBEES.NS': 36,
        'RELIANCE.NS': 15,
        'TCS.NS': 13,
        'HDFCBANK.NS': 12,
        'MID150BEES.NS': 8,
        'GOLDBEES.NS': 8,
        'LIQUIDBEES.NS': 8,
      };
    }

    // Horizon & Goal adjustments
    if (horizon === 'Short-Term') {
      weights['LIQUIDBEES.NS'] += 22;
      weights['GOLDBEES.NS'] += 6;
      weights['MID150BEES.NS'] = 0;
      weights['RELIANCE.NS'] = Math.max(0, weights['RELIANCE.NS'] - 10);
      weights['NIFTYBEES.NS'] = Math.max(15, weights['NIFTYBEES.NS'] - 10);
    } else if (horizon === 'Long-Term' && yearsToRetire >= 15) {
      weights['MID150BEES.NS'] += 8;
      weights['NIFTYBEES.NS'] += 4;
      weights['LIQUIDBEES.NS'] = Math.max(0, weights['LIQUIDBEES.NS'] - 12);
    } else if (hasShortTermGoal && weights['LIQUIDBEES.NS'] < 12) {
      weights['LIQUIDBEES.NS'] += 6;
      weights['NIFTYBEES.NS'] -= 6;
    }
  } else {
    if (risk === 'Conservative') {
      weights = {
        SPY: 24,
        AAPL: 8,
        MSFT: 8,
        QQQ: 0,
        BND: 30,
        SGOV: 20,
        GLD: 10,
      };
    } else if (risk === 'Aggressive') {
      weights = {
        SPY: 32,
        QQQ: 24,
        MSFT: 18,
        AAPL: 14,
        BND: 4,
        SGOV: 2,
        GLD: 6,
      };
    } else {
      weights = {
        SPY: 34,
        MSFT: 14,
        AAPL: 12,
        QQQ: 8,
        BND: 16,
        SGOV: 10,
        GLD: 6,
      };
    }

    if (horizon === 'Short-Term') {
      weights.SGOV += 22;
      weights.BND += 8;
      weights.QQQ = 0;
      weights.AAPL = Math.max(0, weights.AAPL - 8);
      weights.SPY = Math.max(14, weights.SPY - 14);
    } else if (horizon === 'Long-Term' && yearsToRetire >= 15) {
      weights.QQQ += 8;
      weights.SPY += 4;
      weights.SGOV = Math.max(0, weights.SGOV - 10);
    } else if (hasShortTermGoal && weights.SGOV < 12) {
      weights.SGOV += 6;
      weights.SPY -= 6;
    }
  }

  // Normalize weights strictly to sum = 100
  const activeEntries = Object.entries(weights).filter(([, w]) => w > 0);
  const weightSum = activeEntries.reduce((acc, [, w]) => acc + w, 0);

  const recentExecutedSymbols = new Set(
    existingOrders
      .filter((o) => o.region === region && Date.now() - new Date(o.created_at).getTime() < 3600_000 * 12)
      .map((o) => o.symbol)
  );

  const shortGoalLabel =
    goals.find((g) => ['Emergency Fund', 'Home Down Payment', 'Travel'].includes(g)) ||
    'Short-Term Liquidity';
  const longGoalLabel =
    goals.find((g) => ['Early Retirement', 'Wealth Compounding', 'Education'].includes(g)) ||
    'Retirement Corpus';

  const recommendations = activeEntries.map(([symbol, rawWeight]) => {
    const normalizedPct = Math.round((rawWeight / weightSum) * 100);
    const quote = quotes.find((q) => q.symbol === symbol) || quotes[0];
    const allocatedAmount = Math.max(
      region === 'india' ? 500 : 25,
      Math.round((deployBudget * normalizedPct) / 100)
    );
    const quantity = Number(Math.max(0.05, allocatedAmount / quote.price).toFixed(2));
    const targetPrice = Number((quote.price * (1 + quote.targetUpsidePct / 100)).toFixed(2));

    let goalTag = longGoalLabel;
    let actionLabel = 'BUY / SIP';
    let rationale = '';

    if (symbol === 'LIQUIDBEES.NS' || symbol === 'SGOV' || symbol === 'BND') {
      goalTag = hasShortTermGoal ? shortGoalLabel : 'Capital Preservation';
      actionLabel = horizon === 'Short-Term' ? 'CORE RESERVE' : 'LIQUIDITY HEDGE';
      rationale = `Protects your "${goalTag}" milestone against market drawdowns with low volatility and steady sovereign yield, tailored to your ${horizon} horizon.`;
    } else if (symbol === 'GOLDBEES.NS' || symbol === 'GLD') {
      goalTag = 'Macro & Inflation Hedge';
      actionLabel = 'HEDGE BUY';
      rationale = `Buffers currency & geopolitical inflation spikes across your ${yearsToRetire}-year runway while keeping ${risk} volatility within policy limits.`;
    } else if (symbol === 'MID150BEES.NS' || symbol === 'QQQ') {
      goalTag = longGoalLabel;
      actionLabel = 'GROWTH ALPHA';
      rationale = `Captures multi-year compounding alpha for "${longGoalLabel}" leveraging your ${yearsToRetire}-year horizon and ${risk} risk tolerance.`;
    } else if (symbol === 'NIFTYBEES.NS' || symbol === 'SPY') {
      goalTag = longGoalLabel;
      actionLabel = freqLabel === 'Monthly SIP' ? 'CORE SIP' : 'CORE BUY';
      rationale = `Low-cost core index anchor driving steady wealth compounding toward your ${
        region === 'india' ? '₹' : '$'
      }${(profile.retirementGoalAmount || 0).toLocaleString(
        region === 'india' ? 'en-IN' : 'en-US'
      )} retirement goal.`;
    } else {
      goalTag = hasGrowthGoal ? longGoalLabel : goals[0];
      actionLabel = 'TACTICAL BUY';
      rationale = `High-conviction ${quote.assetClass} leader sized at ${normalizedPct}% of your ${freqLabel.toLowerCase()} budget for ${risk} risk-adjusted returns.`;
    }

    const datasetMetrics = getDatasetMetricsForSymbol(region, quote.symbol);
    const datasetSnippet = datasetMetrics
      ? ` [Dataset: ${datasetMetrics.cagrPct}% CAGR, ${datasetMetrics.annualVolatilityPct}% vol, Sharpe ${datasetMetrics.sharpeRatio}${
          datasetMetrics.avgDeliverablePct !== null ? `, ${datasetMetrics.avgDeliverablePct}% delivery` : ''
        } across ${datasetMetrics.rowCount.toLocaleString()} days]`
      : '';

    return {
      id: `rec-${region}-${symbol}`,
      symbol: quote.symbol,
      displaySymbol: quote.displaySymbol,
      name: quote.name,
      assetClass: quote.assetClass,
      side: 'BUY',
      actionLabel,
      allocationPct: normalizedPct,
      recommendedAmount: Number((quantity * quote.price).toFixed(2)),
      price: quote.price,
      changePct: quote.changePct,
      quantity,
      targetPrice,
      upsidePct: quote.targetUpsidePct,
      riskLevel: quote.riskLevel,
      goalTag,
      rationale: `${rationale}${datasetSnippet}`,
      datasetMetrics,
      executedRecently: recentExecutedSymbols.has(quote.symbol),
    };
  });

  // Sort highest allocation first
  recommendations.sort((a, b) => b.allocationPct - a.allocationPct);

  const datasetStatus = getDatasetStatus();
  const topDatasetPicks = getTopDatasetPicks(region, risk, 5);
  const commentary = await generateTradePlanCommentary({
    region,
    profile,
    recommendations,
    topDatasetPicks,
    datasetStatus,
  });

  return {
    region,
    marketSource,
    deployBudget,
    frequency: profile.investmentRange?.frequency || 'monthly',
    riskTolerance: risk,
    goalHorizon: horizon,
    yearsToRetire,
    selectedGoals: goals,
    recommendations,
    datasetStatus,
    topDatasetPicks,
    aiCommentary: commentary.text,
    aiProvider: commentary.provider,
  };
}
