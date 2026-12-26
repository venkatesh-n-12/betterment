/**
 * Single source of truth for Smart Monthly Target return assumptions & math.
 * Returns are planning assumptions, not guarantees.
 */

export const ASSUMED_ANNUAL_RETURNS = {
  under3Years: 0.06,
  from3To7Years: 0.08,
  over7Years: {
    Conservative: 0.08,
    Balanced: 0.10,
    Aggressive: 0.12,
  },
};

export function getAssumedAnnualReturn(years, riskTolerance = 'Balanced') {
  if (years < 3) {
    return ASSUMED_ANNUAL_RETURNS.under3Years;
  }
  if (years <= 7) {
    return ASSUMED_ANNUAL_RETURNS.from3To7Years;
  }
  return (
    ASSUMED_ANNUAL_RETURNS.over7Years[riskTolerance] ??
    ASSUMED_ANNUAL_RETURNS.over7Years.Balanced
  );
}

export function getRoundingStep(region = 'india') {
  return region === 'global' ? 10 : 100;
}

export function calculateMinimumMonthly({
  age,
  targetRetirementAge,
  goalAmount,
  currentValue = 0,
  riskTolerance = 'Balanced',
  region = 'india',
}) {
  const numericAge = Number(age);
  const numericRetAge = Number(targetRetirementAge);
  const numericGoal = Number(goalAmount);
  const numericCurrent = Math.max(0, Number(currentValue) || 0);

  if (!Number.isFinite(numericAge) || numericAge < 18) {
    return { valid: false, error: 'Current age must be 18 or older.' };
  }
  if (!Number.isFinite(numericRetAge) || numericRetAge <= numericAge) {
    return { valid: false, error: 'Target retirement age must be greater than current age.' };
  }
  if (!Number.isFinite(numericGoal) || numericGoal <= 0) {
    return { valid: false, error: 'Goal amount must be greater than zero.' };
  }

  const years = numericRetAge - numericAge;
  const n = years * 12;
  const annualReturn = getAssumedAnnualReturn(years, riskTolerance);
  const r = Math.pow(1 + annualReturn, 1 / 12) - 1;

  // Annuity-due factor: A = ((1 + r)^n - 1) / r * (1 + r)
  const growthFactor = Math.pow(1 + r, n);
  const annuityFactor = r === 0 ? n : ((growthFactor - 1) / r) * (1 + r);
  const remainingGoal = Math.max(0, numericGoal - numericCurrent * growthFactor);
  const rawMinimum = remainingGoal / annuityFactor;
  const step = getRoundingStep(region);
  const minimumMonthly = rawMinimum <= 0 ? 0 : Math.ceil(rawMinimum / step) * step;

  return {
    valid: true,
    years,
    months: n,
    annualReturn,
    monthlyRate: r,
    currentValue: numericCurrent,
    rawMinimum,
    minimumMonthly,
    roundingStep: step,
  };
}

export function getAdjustmentOptions({
  age,
  targetRetirementAge,
  goalAmount,
  riskTolerance = 'Balanced',
  region = 'india',
}) {
  const laterRetirement = [];
  for (const addYears of [5, 10]) {
    const candidateAge = Math.min(85, Number(targetRetirementAge) + addYears);
    if (candidateAge > Number(targetRetirementAge)) {
      const calc = calculateMinimumMonthly({
        age,
        targetRetirementAge: candidateAge,
        goalAmount,
        riskTolerance,
        region,
      });
      if (calc.valid && !laterRetirement.some((o) => o.targetRetirementAge === candidateAge)) {
        laterRetirement.push({
          label: `Retire at ${candidateAge} (+${candidateAge - Number(targetRetirementAge)} yrs)`,
          targetRetirementAge: candidateAge,
          minimumMonthly: calc.minimumMonthly,
          annualReturn: calc.annualReturn,
        });
      }
    }
  }

  const smallerGoals = [];
  const step = region === 'global' ? 10000 : 100000;
  for (const ratio of [0.75, 0.5]) {
    const candidateGoal = Math.max(step, Math.round((Number(goalAmount) * ratio) / step) * step);
    if (candidateGoal > 0 && candidateGoal < Number(goalAmount)) {
      const calc = calculateMinimumMonthly({
        age,
        targetRetirementAge,
        goalAmount: candidateGoal,
        riskTolerance,
        region,
      });
      if (calc.valid && !smallerGoals.some((o) => o.goalAmount === candidateGoal)) {
        smallerGoals.push({
          ratioLabel: `${Math.round(ratio * 100)}% goal`,
          goalAmount: candidateGoal,
          minimumMonthly: calc.minimumMonthly,
          annualReturn: calc.annualReturn,
        });
      }
    }
  }

  return { laterRetirement, smallerGoals };
}
