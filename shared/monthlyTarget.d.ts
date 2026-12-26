import type { Region, RiskTolerance } from '../src/types';

export const ASSUMED_ANNUAL_RETURNS: {
  under3Years: number;
  from3To7Years: number;
  over7Years: Record<RiskTolerance, number>;
};

export function getAssumedAnnualReturn(years: number, riskTolerance?: RiskTolerance): number;

export function getRoundingStep(region?: Region): number;

export interface MonthlyTargetCalculation {
  valid: boolean;
  error?: string;
  years?: number;
  months?: number;
  annualReturn?: number;
  monthlyRate?: number;
  rawMinimum?: number;
  minimumMonthly?: number;
  roundingStep?: number;
}

export function calculateMinimumMonthly(params: {
  age: number;
  targetRetirementAge: number;
  goalAmount: number;
  riskTolerance?: RiskTolerance;
  region?: Region;
}): MonthlyTargetCalculation;

export interface LaterRetirementOption {
  label: string;
  targetRetirementAge: number;
  minimumMonthly: number;
  annualReturn: number;
}

export interface SmallerGoalOption {
  ratioLabel: string;
  goalAmount: number;
  minimumMonthly: number;
  annualReturn: number;
}

export function getAdjustmentOptions(params: {
  age: number;
  targetRetirementAge: number;
  goalAmount: number;
  riskTolerance?: RiskTolerance;
  region?: Region;
}): {
  laterRetirement: LaterRetirementOption[];
  smallerGoals: SmallerGoalOption[];
};
