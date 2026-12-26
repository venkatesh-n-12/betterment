import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeTarget } from '../../shared/targetAnalysis.js';
import { calculateMinimumMonthly } from '../../shared/monthlyTarget.js';

const GOAL_1_CR = 10_000_000;
const MONTHS_30Y = 360;

test('₹1 crore, 30 yrs, 10%: holdings ₹0, target ₹4,900 -> On track', () => {
  const res = analyzeTarget({
    goal: GOAL_1_CR,
    monthsLeft: MONTHS_30Y,
    monthlyTarget: 4900,
    riskTolerance: 'Balanced',
    region: 'india',
    holdings: [],
  });
  assert.equal(res.assumedScenario.annualReturn, 0.1);
  assert.equal(res.assumedScenario.requiredMonthly, 4900);
  assert.equal(res.verdictCode, 'ON_TRACK');
  assert.equal(res.verdictLabel, 'On track');
});

test('₹1 crore, 30 yrs, 10%: holdings ₹0, target ₹3,000 -> Increase by ₹1,900 per month', () => {
  const res = analyzeTarget({
    goal: GOAL_1_CR,
    monthsLeft: MONTHS_30Y,
    monthlyTarget: 3000,
    riskTolerance: 'Balanced',
    region: 'india',
    holdings: [],
  });
  assert.equal(res.verdictCode, 'INCREASE');
  assert.equal(res.deltaMonthly, 1900);
  assert.equal(res.verdictLabel, 'Increase by ₹1,900 per month');
});

test('₹1 crore, 30 yrs, 10%: holdings ₹1,00,000 -> required is ₹4,000', () => {
  const holdings = [{ symbol: 'NIFTYBEES.NS', name: 'NIFTY 50 ETF', quantity: 100, avgPrice: 1000, livePrice: 1000 }];
  const res = analyzeTarget({
    goal: GOAL_1_CR,
    monthsLeft: MONTHS_30Y,
    monthlyTarget: 4900,
    riskTolerance: 'Balanced',
    region: 'india',
    holdings,
  });
  assert.equal(res.currentValue, 100000);
  assert.equal(res.assumedScenario.requiredMonthly, 4000);
  // calculateMinimumMonthly with currentValue agrees!
  const calc = calculateMinimumMonthly({
    age: 28,
    targetRetirementAge: 58,
    goalAmount: GOAL_1_CR,
    currentValue: 100000,
    riskTolerance: 'Balanced',
    region: 'india',
  });
  assert.equal(calc.minimumMonthly, 4000);
  // Lower case (7%) misses goal with ₹4,900 -> must NOT advise reducing
  assert.equal(res.lowerScenario.annualReturn, 0.07);
  assert.ok(res.lowerScenario.shortfallOrSurplus < 0);
  assert.equal(res.verdictCode, 'ON_TRACK');
});

test('Goal already reached returns requiredMonthly 0 and GOAL_REACHED verdict', () => {
  const res = analyzeTarget({
    goal: 100000,
    monthsLeft: 120,
    monthlyTarget: 5000,
    region: 'global',
    holdings: [{ symbol: 'SPY', name: 'S&P 500 ETF', quantity: 200, avgPrice: 500, livePrice: 600 }],
  });
  assert.equal(res.verdictCode, 'GOAL_REACHED');
  assert.equal(res.assumedScenario.requiredMonthly, 0);
  assert.equal(res.currency, 'USD');
});

test('Missing price is flagged clearly and falls back to avg buy price', () => {
  const res = analyzeTarget({
    goal: 500000,
    monthsLeft: 120,
    monthlyTarget: 2000,
    region: 'india',
    holdings: [{ symbol: 'UNKNOWN.NS', name: 'Unknown Co', quantity: 10, avgPrice: 500, livePrice: null, priceMissing: true }],
  });
  assert.equal(res.currentValue, 5000);
  assert.equal(res.staleOrMissingPrices.length, 1);
  assert.equal(res.staleOrMissingPrices[0].symbol, 'UNKNOWN.NS');
});
