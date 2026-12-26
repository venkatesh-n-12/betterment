import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveMarketStatus, getSessionCloseMinutes, isMarketOpen } from '../services/marketHours.js';

test('US early close on 2026-12-24 (Christmas Eve): open at 12:30 ET, closed at 13:30 ET', () => {
  assert.equal(getSessionCloseMinutes('US', '2026-12-24'), 13 * 60);
  // 2026-12-24 is EST (UTC-5)
  const openTime = new Date('2026-12-24T17:30:00Z'); // 12:30 ET
  const closedTime = new Date('2026-12-24T18:30:00Z'); // 13:30 ET
  assert.equal(isMarketOpen('US', openTime), true);
  assert.equal(isMarketOpen('US', closedTime), false);
});

test('US early close day after Thanksgiving 2026-11-27', () => {
  assert.equal(getSessionCloseMinutes('US', '2026-11-27'), 13 * 60);
  assert.equal(isMarketOpen('US', new Date('2026-11-27T17:45:00Z')), true); // 12:45 ET
  assert.equal(isMarketOpen('US', new Date('2026-11-27T18:15:00Z')), false); // 13:15 ET
});

test('US 2027-12-24 is a full holiday (observed Christmas Day)', () => {
  assert.equal(isMarketOpen('US', new Date('2027-12-24T16:00:00Z')), false); // 11:00 ET
});

test('US normal open session and fresh vs stale status', () => {
  const now = new Date('2026-12-22T15:00:00Z'); // Tue 10:00 ET
  assert.equal(isMarketOpen('US', now), true);
  assert.equal(
    deriveMarketStatus({ exchange: 'US', exchangeTimestampMs: now.getTime() - 30_000, nowMs: now.getTime() }),
    'Live'
  );
  assert.equal(
    deriveMarketStatus({ exchange: 'US', exchangeTimestampMs: now.getTime() - 5 * 60_000, nowMs: now.getTime() }),
    'Delayed'
  );
});

test('NSE holiday 2026-12-25 and 2027-03-22 are closed; normal weekday 10:30 IST is open', () => {
  assert.equal(isMarketOpen('NSE', new Date('2026-12-25T05:00:00Z')), false); // 10:30 IST
  assert.equal(isMarketOpen('NSE', new Date('2027-03-22T05:00:00Z')), false); // Holi 2027
  assert.equal(isMarketOpen('NSE', new Date('2026-12-28T05:00:00Z')), true); // Mon 10:30 IST
});

test('Saturday 2026-12-26 is Market closed for both US and NSE', () => {
  const sat = new Date('2026-12-26T05:00:00Z');
  assert.equal(deriveMarketStatus({ exchange: 'US', exchangeTimestampMs: sat.getTime(), nowMs: sat.getTime() }), 'Market closed');
  assert.equal(deriveMarketStatus({ exchange: 'NSE', exchangeTimestampMs: sat.getTime(), nowMs: sat.getTime() }), 'Market closed');
});
