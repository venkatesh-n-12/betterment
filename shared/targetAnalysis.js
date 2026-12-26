import { getAssumedAnnualReturn, getRoundingStep } from './monthlyTarget.js';

/**
 * Pure deterministic Target Analysis engine (NO LLM math).
 * Uses the app's assumed annual return rates from monthlyTarget.js.
 * Returns are planning assumptions, not guarantees.
 */

function computeProjected(currentValue, monthlyTarget, months, annualReturn) {
  const r = Math.pow(1 + annualReturn, 1 / 12) - 1;
  const growthFactor = Math.pow(1 + r, months);
  const A = r === 0 ? months : ((growthFactor - 1) / r) * (1 + r);
  const projected = currentValue * growthFactor + monthlyTarget * A;
  return { r, growthFactor, A, projected };
}

function solveRequiredAnnualReturn({ currentValue, monthlyTarget, goal, months }) {
  if (goal <= 0 || months <= 0) {
    return { rate: 0, realistic: true, note: 'Goal already met or no time remaining.' };
  }
  if (currentValue >= goal) {
    return { rate: 0, realistic: true, note: 'Current holdings already meet or exceed your goal.' };
  }
  if (currentValue <= 0 && monthlyTarget <= 0) {
    return { rate: null, realistic: false, note: 'Add holdings or a monthly target to compute a required return.' };
  }

  const totalContrib = currentValue + monthlyTarget * months;
  if (totalContrib >= goal) {
    return { rate: 0, realistic: true, note: 'Contributions alone cover your goal even at 0% return.' };
  }

  let lo = 0;
  let hi = 1.0; // 100%/yr cap
  if (computeProjected(currentValue, monthlyTarget, months, hi).projected < goal) {
    return {
      rate: null,
      realistic: false,
      note: 'Not realistic — would require over 100% annual return. Consider increasing your monthly target or horizon.',
    };
  }

  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    const val = computeProjected(currentValue, monthlyTarget, months, mid).projected;
    if (val >= goal) hi = mid;
    else lo = mid;
  }

  const solved = Number(((lo + hi) / 2).toFixed(4));
  const realistic = solved <= 0.18;
  return {
    rate: solved,
    realistic,
    note: realistic
      ? `${(solved * 100).toFixed(2)}% per year required to reach your goal.`
      : `${(solved * 100).toFixed(2)}% per year required — this is aggressive and may not be realistic.`,
  };
}

export function analyzeTarget({
  goal,
  monthsLeft,
  monthlyTarget,
  riskTolerance = 'Balanced',
  region = 'india',
  holdings = [],
  investedThisMonth = 0,
  assumedAnnualReturnOverride = null,
}) {
  const currency = region === 'global' ? 'USD' : 'INR';
  const step = getRoundingStep(region);
  const n = Math.max(1, Math.round(Number(monthsLeft) || 12));
  const yearsLeft = Number((n / 12).toFixed(1));
  const targetGoal = Math.max(0, Number(goal) || 0);
  const targetMonthly = Math.max(0, Number(monthlyTarget) || 0);
  const assumedRate =
    typeof assumedAnnualReturnOverride === 'number' && assumedAnnualReturnOverride >= 0
      ? assumedAnnualReturnOverride
      : getAssumedAnnualReturn(n / 12, riskTolerance);
  const lowerRate = Math.max(0, Number((assumedRate - 0.03).toFixed(4)));

  // Holdings metrics & concentration risk
  let amountInvested = 0;
  let currentValue = 0;
  const staleOrMissing = [];

  for (const h of holdings) {
    const qty = Number(h.quantity) || 0;
    const avg = Number(h.avgPrice ?? h.avg_price) || 0;
    if (qty <= 0) continue;
    amountInvested += qty * avg;
    const hasPrice = typeof h.livePrice === 'number' && h.livePrice > 0 && !h.priceMissing;
    const price = hasPrice ? h.livePrice : avg;
    currentValue += qty * price;
    if (!hasPrice || h.isStale) {
      staleOrMissing.push({
        symbol: h.displaySymbol || h.symbol,
        reason: !hasPrice ? 'missing price (using avg buy price)' : 'older price',
        priceTime: h.priceTime || null,
      });
    }
  }

  amountInvested = Number(amountInvested.toFixed(2));
  currentValue = Number(currentValue.toFixed(2));
  const gainOrLoss = Number((currentValue - amountInvested).toFixed(2));
  const gainOrLossPct = amountInvested > 0 ? Number(((gainOrLoss / amountInvested) * 100).toFixed(2)) : 0;

  const holdingsBreakdown = holdings
    .filter((h) => (Number(h.quantity) || 0) > 0)
    .map((h) => {
      const qty = Number(h.quantity) || 0;
      const avg = Number(h.avgPrice ?? h.avg_price) || 0;
      const hasPrice = typeof h.livePrice === 'number' && h.livePrice > 0 && !h.priceMissing;
      const val = qty * (hasPrice ? h.livePrice : avg);
      const sharePct = currentValue > 0 ? Number(((val / currentValue) * 100).toFixed(1)) : 0;
      const concentrationRisk =
        sharePct >= 40 ? 'High' : sharePct >= 25 ? 'Moderate' : 'Diversified';
      return {
        symbol: h.displaySymbol || h.symbol,
        name: h.name || h.symbol,
        value: Number(val.toFixed(2)),
        sharePct,
        concentrationRisk,
      };
    })
    .sort((a, b) => b.value - a.value);

  const highestShare = holdingsBreakdown[0]?.sharePct ?? 0;
  const overallConcentrationRisk =
    holdingsBreakdown.length === 0
      ? 'No holdings'
      : highestShare >= 40
      ? 'High'
      : highestShare >= 25
      ? 'Moderate'
      : 'Diversified';

  const buildScenario = (rate) => {
    const { growthFactor, A, projected } = computeProjected(currentValue, targetMonthly, n, rate);
    const remaining = Math.max(0, targetGoal - currentValue * growthFactor);
    const rawRequired = remaining / A;
    const requiredMonthly = rawRequired <= 0 ? 0 : Math.ceil(rawRequired / step) * step;
    const shortfallOrSurplus = Number((projected - targetGoal).toFixed(2));
    return {
      annualReturn: rate,
      projectedValue: Number(projected.toFixed(2)),
      shortfallOrSurplus,
      requiredMonthly,
    };
  };

  const assumedScenario = buildScenario(assumedRate);
  const lowerScenario = buildScenario(lowerRate);
  const requiredAnnualReturn = solveRequiredAnnualReturn({
    currentValue,
    monthlyTarget: targetMonthly,
    goal: targetGoal,
    months: n,
  });

  // Verdict logic
  let verdictCode = 'ON_TRACK';
  let verdictLabel = 'On track';
  let suggestedMonthlyTarget = targetMonthly;
  let deltaMonthly = 0;

  if (currentValue >= targetGoal && targetGoal > 0) {
    verdictCode = 'GOAL_REACHED';
    verdictLabel = 'Goal already reached';
    suggestedMonthlyTarget = 0;
    deltaMonthly = 0;
  } else if (targetMonthly < assumedScenario.requiredMonthly) {
    verdictCode = 'INCREASE';
    deltaMonthly = assumedScenario.requiredMonthly - targetMonthly;
    verdictLabel = `Increase by ${currency === 'INR' ? '₹' : '$'}${deltaMonthly.toLocaleString(
      currency === 'INR' ? 'en-IN' : 'en-US'
    )} per month`;
    suggestedMonthlyTarget = assumedScenario.requiredMonthly;
  } else if (targetMonthly > assumedScenario.requiredMonthly * 1.1) {
    // Do not advise reducing if the 3-point lower case would miss the goal
    if (lowerScenario.shortfallOrSurplus < 0) {
      verdictCode = 'ON_TRACK';
      verdictLabel = 'On track';
      suggestedMonthlyTarget = targetMonthly;
      deltaMonthly = 0;
    } else {
      verdictCode = 'REDUCE';
      const safeReduction = Math.floor((targetMonthly - assumedScenario.requiredMonthly) / step) * step;
      deltaMonthly = Math.max(0, safeReduction);
      if (deltaMonthly > 0) {
        verdictLabel = `You could reduce by up to ${currency === 'INR' ? '₹' : '$'}${deltaMonthly.toLocaleString(
          currency === 'INR' ? 'en-IN' : 'en-US'
        )}`;
        suggestedMonthlyTarget = targetMonthly - deltaMonthly;
      } else {
        verdictCode = 'ON_TRACK';
        verdictLabel = 'On track';
      }
    }
  }

  return {
    region,
    currency,
    roundingStep: step,
    goal: targetGoal,
    monthsLeft: n,
    yearsLeft,
    monthlyTarget: targetMonthly,
    investedThisMonth: Number((Number(investedThisMonth) || 0).toFixed(2)),
    amountInvested,
    currentValue,
    gainOrLoss,
    gainOrLossPct,
    holdingsBreakdown,
    overallConcentrationRisk,
    assumedScenario,
    lowerScenario,
    requiredAnnualReturn,
    verdictCode,
    verdictLabel,
    suggestedMonthlyTarget,
    deltaMonthly,
    staleOrMissingPrices: staleOrMissing,
    disclaimer:
      'Returns shown are planning assumptions, not guarantees. Actual market returns can be lower or negative.',
  };
}
