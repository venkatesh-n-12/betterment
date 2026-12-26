import { getApiKey } from './configStore.js';

const GROWW_BASE_URL = 'https://api.groww.in/v1';
const CACHE_TTL_MS = 15_000;
const responseCache = new Map();

function getGrowwLiveToken() {
  return getApiKey('GROWW_ACCESS_TOKEN');
}

function getGrowwHistoricalToken() {
  return getApiKey('GROWW_HISTORICAL_TOKEN') || getApiKey('GROWW_ACCESS_TOKEN');
}

export function isGrowwConfigured() {
  return Boolean(getGrowwLiveToken());
}

export function isGrowwHistoricalConfigured() {
  return Boolean(getGrowwHistoricalToken());
}

/**
 * Converts internal symbol format (e.g. RELIANCE.NS, SENSEX.BO, NIFTY)
 * into Groww exchange_symbols format (e.g. NSE_RELIANCE, BSE_SENSEX, NSE_NIFTY).
 */
export function toGrowwExchangeSymbol(symbol) {
  const s = String(symbol || '').trim().toUpperCase();
  if (!s) return '';
  if (s.startsWith('NSE_') || s.startsWith('BSE_')) return s;
  if (s.endsWith('.BO')) return `BSE_${s.slice(0, -3)}`;
  if (s.endsWith('.NS')) return `NSE_${s.slice(0, -3)}`;
  if (s === 'SENSEX') return 'BSE_SENSEX';
  return `NSE_${s}`;
}

export function toGrowwTradingSymbol(symbol) {
  return String(symbol || '')
    .trim()
    .toUpperCase()
    .replace(/^(NSE|BSE)_/, '')
    .replace(/\.(NS|BO)$/, '');
}

async function growwGet(endpointPath, params = {}, tokenOverride = '') {
  const token = tokenOverride || getGrowwLiveToken();
  if (!token) return null;

  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v) !== '') {
      qs.set(k, String(v));
    }
  }
  const url = `${GROWW_BASE_URL}${endpointPath}${qs.toString() ? `?${qs.toString()}` : ''}`;
  const cached = responseCache.get(url);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        'X-API-VERSION': '1.0',
      },
    });
    if (!res.ok) return null;
    const json = await res.json();
    const payload = json?.payload ?? json?.data ?? json;
    if (payload) {
      responseCache.set(url, { ts: Date.now(), data: payload });
    }
    return payload;
  } catch {
    return null;
  }
}

/**
 * Batch LTP via GET /v1/live-data/ltp
 * Returns a map: { 'NSE_RELIANCE': 1314.8, ... }
 */
export async function getGrowwBatchLtp(symbols = [], segment = 'CASH') {
  const mapped = symbols.map(toGrowwExchangeSymbol).filter(Boolean);
  if (mapped.length === 0) return null;
  return growwGet('/live-data/ltp', {
    segment,
    exchange_symbols: mapped.join(','),
  });
}

/**
 * Batch OHLC via GET /v1/live-data/ohlc
 * Returns a map: { 'NSE_RELIANCE': { open, high, low, close }, ... }
 */
export async function getGrowwBatchOhlc(symbols = [], segment = 'CASH') {
  const mapped = symbols.map(toGrowwExchangeSymbol).filter(Boolean);
  if (mapped.length === 0) return null;
  return growwGet('/live-data/ohlc', {
    segment,
    exchange_symbols: mapped.join(','),
  });
}

/**
 * Full Quote via GET /v1/live-data/quote
 */
export async function getGrowwQuote(tradingSymbol, exchange = 'NSE', segment = 'CASH') {
  const cleanSymbol = toGrowwTradingSymbol(tradingSymbol);
  if (!cleanSymbol) return null;
  return growwGet('/live-data/quote', {
    exchange: String(exchange).toUpperCase(),
    segment: String(segment).toUpperCase(),
    trading_symbol: cleanSymbol,
  });
}

/**
 * Historical Candles via GET /v1/historical/candles
 */
export async function getGrowwHistoricalCandles({
  growwSymbol,
  exchange = 'NSE',
  segment = 'CASH',
  startTime,
  endTime,
  candleInterval = '1day',
}) {
  if (!growwSymbol || !startTime || !endTime) return null;
  return growwGet(
    '/historical/candles',
    {
      exchange: String(exchange).toUpperCase(),
      segment: String(segment).toUpperCase(),
      groww_symbol: growwSymbol,
      start_time: startTime,
      end_time: endTime,
      candle_interval: candleInterval,
    },
    getGrowwHistoricalToken()
  );
}
