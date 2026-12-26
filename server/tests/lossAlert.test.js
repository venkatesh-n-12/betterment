import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateLossRules, isWithinQuietHours } from '../services/lossAlertService.js';

const baseSettings = {
  enabled: true,
  dailyDropPct: 5,
  avgBuyDropPct: 10,
  portfolioDropPct: 3,
  muted: false,
  quietStart: '22:00',
  quietEnd: '08:00',
};

const now = new Date('2026-12-28T06:00:00Z'); // Mon 11:30 IST (NSE open)

test('Triggers DAILY_DROP (>=5%), AVG_BUY_DROP (>=10%), and PORTFOLIO_DROP (>=3%) with calm wording', () => {
  const holdings = [
    { symbol: 'RELIANCE.NS', name: 'Reliance Industries', quantity: 10, avg_price: 1500 },
  ];
  const quotesBySymbol = {
    'RELIANCE.NS': {
      symbol: 'RELIANCE.NS',
      price: 1200,
      prevClose: 1300, // -7.69% today, -20% from avg buy
      marketStatus: 'Live',
      isStale: false,
      exchangeTimestamp: now.toISOString(),
    },
  };

  const alerts = evaluateLossRules({ holdings, quotesBySymbol, settings: baseSettings, region: 'india', now });
  const types = alerts.map((a) => a.ruleType).sort();
  assert.deepEqual(types, ['AVG_BUY_DROP', 'DAILY_DROP', 'PORTFOLIO_DROP']);
  for (const a of alerts) {
    assert.equal(a.currency, 'INR');
    assert.equal(/\bsell\b/i.test(a.message), false, 'Alert must never tell user to sell');
  }
});

test('Deduplicates same rule/stock/day and re-alerts only after +5 percentage points deeper loss', () => {
  const holdings = [{ symbol: 'AAPL', name: 'Apple Inc.', quantity: 5, avg_price: 200 }];
  const existingAlertsToday = [
    { region: 'global', ruleType: 'DAILY_DROP', symbol: 'AAPL', lossPct: -5.5 },
  ];

  // Loss at -8% (only 2.5 points deeper) -> should NOT re-alert
  const mild = evaluateLossRules({
    holdings,
    quotesBySymbol: {
      AAPL: { symbol: 'AAPL', price: 184, prevClose: 200, marketStatus: 'Live', isStale: false, exchangeTimestamp: now.toISOString() },
    },
    settings: { ...baseSettings, avgBuyDropPct: 25, portfolioDropPct: 25 },
    region: 'global',
    existingAlertsToday,
    now,
  });
  assert.equal(mild.length, 0);

  // Loss at -11% (5.5 points deeper than -5.5%) -> SHOULD re-alert
  const deeper = evaluateLossRules({
    holdings,
    quotesBySymbol: {
      AAPL: { symbol: 'AAPL', price: 178, prevClose: 200, marketStatus: 'Live', isStale: false, exchangeTimestamp: now.toISOString() },
    },
    settings: { ...baseSettings, avgBuyDropPct: 25, portfolioDropPct: 25 },
    region: 'global',
    existingAlertsToday,
    now,
  });
  assert.equal(deeper.length, 1);
  assert.equal(deeper[0].ruleType, 'DAILY_DROP');
  assert.equal(deeper[0].currency, 'USD');
});

test('Ignores stale prices and closed markets completely', () => {
  const holdings = [{ symbol: 'TCS.NS', name: 'TCS', quantity: 2, avg_price: 4000 }];

  const stale = evaluateLossRules({
    holdings,
    quotesBySymbol: {
      'TCS.NS': { symbol: 'TCS.NS', price: 2400, prevClose: 3000, marketStatus: 'Live', isStale: true },
    },
    settings: baseSettings,
    region: 'india',
    now,
  });
  assert.equal(stale.length, 0);

  const closed = evaluateLossRules({
    holdings,
    quotesBySymbol: {
      'TCS.NS': { symbol: 'TCS.NS', price: 2400, prevClose: 3000, marketStatus: 'Market closed', isStale: false },
    },
    settings: baseSettings,
    region: 'india',
    now,
  });
  assert.equal(closed.length, 0);
});

test('Respects disabled alerts and overnight quiet hours', () => {
  const holdings = [{ symbol: 'AAPL', name: 'Apple', quantity: 1, avg_price: 200 }];
  const quotesBySymbol = {
    AAPL: { symbol: 'AAPL', price: 150, prevClose: 200, marketStatus: 'Live', isStale: false },
  };
  assert.equal(
    evaluateLossRules({ holdings, quotesBySymbol, settings: { ...baseSettings, enabled: false }, region: 'global', now }).length,
    0
  );

  // Quiet hours 22:00 - 08:00
  assert.equal(isWithinQuietHours(baseSettings, new Date('2026-12-28T23:30:00')), true);
  assert.equal(isWithinQuietHours(baseSettings, new Date('2026-12-28T07:15:00')), true);
  assert.equal(isWithinQuietHours(baseSettings, new Date('2026-12-28T11:00:00')), false);
});
