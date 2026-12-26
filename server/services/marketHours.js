/**
 * Market hours, holiday & early-close evaluator for US (NYSE/NASDAQ) and India (NSE).
 * Returns accurate 'Live' | 'Delayed' | 'Market closed' status based on
 * real exchange timestamps and market hours — never labels stale data as Live.
 */

// Official NYSE Group full-day holidays (YYYY-MM-DD)
export const US_HOLIDAYS = new Set([
  // 2025
  '2025-01-01', '2025-01-20', '2025-02-17', '2025-04-18', '2025-05-26',
  '2025-06-19', '2025-07-04', '2025-09-01', '2025-11-27', '2025-12-25',
  // 2026 (verified against nyse.com / nasdaq.com)
  '2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25',
  '2026-06-19', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25',
  // 2027 (verified against nyse.com / ICE — Dec 24 is observed Christmas Day)
  '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31',
  '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24',
]);

// Official NYSE Group early-close dates (13:00 ET = 780 minutes since midnight)
export const US_EARLY_CLOSES = new Map([
  ['2025-07-03', 13 * 60],
  ['2025-11-28', 13 * 60],
  ['2025-12-24', 13 * 60],
  ['2026-11-27', 13 * 60], // Day after Thanksgiving
  ['2026-12-24', 13 * 60], // Christmas Eve
  ['2027-11-26', 13 * 60], // Day after Thanksgiving (2027-12-24 is full holiday)
]);

// Official NSE Capital Market full-day weekday holidays (YYYY-MM-DD)
export const INDIA_NSE_HOLIDAYS = new Set([
  // 2025
  '2025-01-26', '2025-02-26', '2025-03-14', '2025-03-31', '2025-04-10',
  '2025-04-14', '2025-04-18', '2025-05-01', '2025-08-15', '2025-08-27',
  '2025-10-02', '2025-10-21', '2025-10-22', '2025-11-05', '2025-12-25',
  // 2026 (verified against nseindia.com Capital Market calendar)
  '2026-01-26', '2026-03-03', '2026-03-26', '2026-03-31', '2026-04-03',
  '2026-04-14', '2026-05-01', '2026-05-28', '2026-06-26', '2026-09-14',
  '2026-10-02', '2026-10-20', '2026-11-10', '2026-11-24', '2026-12-25',
  // 2027 (verified against nseindia.in Capital Market calendar)
  '2027-01-26', '2027-03-10', '2027-03-22', '2027-03-26', '2027-04-14',
  '2027-04-15', '2027-04-19', '2027-05-17', '2027-06-16', '2027-10-29',
]);

// NSE early-close overrides (empty by default; Muhurat Trading announced separately)
export const INDIA_NSE_EARLY_CLOSES = new Map();

function getLocalParts(timeZone, now = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const map = {};
  for (const p of parts) map[p.type] = p.value;
  const dateStr = `${map.year}-${map.month}-${map.day}`;
  const hour = Number(map.hour === '24' ? '0' : map.hour);
  const minute = Number(map.minute);
  return {
    dateStr,
    weekday: map.weekday,
    minutesSinceMidnight: hour * 60 + minute,
  };
}

export function getSessionCloseMinutes(exchange, dateStr) {
  if (exchange === 'NSE') {
    return INDIA_NSE_EARLY_CLOSES.get(dateStr) ?? 15 * 60 + 30;
  }
  return US_EARLY_CLOSES.get(dateStr) ?? 16 * 60;
}

/**
 * Returns true if the specified exchange ('US' | 'NSE') is currently in regular session.
 */
export function isMarketOpen(exchange, now = new Date()) {
  if (exchange === 'NSE') {
    const { dateStr, weekday, minutesSinceMidnight } = getLocalParts('Asia/Kolkata', now);
    if (weekday === 'Sat' || weekday === 'Sun') return false;
    if (INDIA_NSE_HOLIDAYS.has(dateStr)) return false;
    const closeMinutes = getSessionCloseMinutes('NSE', dateStr);
    return minutesSinceMidnight >= 9 * 60 + 15 && minutesSinceMidnight <= closeMinutes;
  }

  // US (NYSE/NASDAQ): 09:30 to 16:00 ET (or 13:00 ET on early-close days)
  const { dateStr, weekday, minutesSinceMidnight } = getLocalParts('America/New_York', now);
  if (weekday === 'Sat' || weekday === 'Sun') return false;
  if (US_HOLIDAYS.has(dateStr)) return false;
  const closeMinutes = getSessionCloseMinutes('US', dateStr);
  return minutesSinceMidnight >= 9 * 60 + 30 && minutesSinceMidnight <= closeMinutes;
}

/**
 * Derives human-readable status: 'Live' | 'Delayed' | 'Market closed'.
 * - Never labels stale or old timestamps as 'Live'.
 */
export function deriveMarketStatus({
  exchange,
  exchangeTimestampMs,
  isStale = false,
  nowMs = Date.now(),
}) {
  if (!isMarketOpen(exchange, new Date(nowMs))) {
    return 'Market closed';
  }
  if (isStale || !Number.isFinite(exchangeTimestampMs) || exchangeTimestampMs <= 0) {
    return 'Delayed';
  }

  const ageMs = Math.max(0, nowMs - exchangeTimestampMs);
  const liveThresholdMs = exchange === 'NSE' ? 5 * 60_000 : 2 * 60_000;
  return ageMs <= liveThresholdMs ? 'Live' : 'Delayed';
}
