import { isMarketOpen } from '../marketHours.js';

/**
 * Isolated Yahoo Finance India (.NS) Quote Provider.
 * Replaceable module: swap this file to change Indian market data source later.
 * - Normalizes NSE symbols with `.NS` suffix.
 * - Polls every 20 seconds only while NSE is open.
 * - Caches results and backs off cleanly on HTTP 429.
 */

const CACHE_TTL_MS = 20_000;
const POLL_INTERVAL_MS = 20_000;

const quoteCache = new Map(); // normalizedSymbol -> { ts, data }
const watchedSymbols = new Set();

let pollTimer = null;
let backoffUntilMs = 0;
let backoffMs = 10_000;

export function normalizeIndianSymbol(symbol) {
  const s = String(symbol || '').trim().toUpperCase();
  if (!s) return '';
  if (s.endsWith('.NS') || s.endsWith('.BO')) return s;
  return `${s}.NS`;
}

export async function fetchYahooIndiaQuote(rawSymbol) {
  const symbol = normalizeIndianSymbol(rawSymbol);
  if (!symbol) return null;

  watchedSymbols.add(symbol);
  ensureIndiaPolling();

  const now = Date.now();
  const cached = quoteCache.get(symbol);
  if (cached && now - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  if (now < backoffUntilMs) {
    return cached ? { ...cached.data, isRateLimited: true } : null;
  }

  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`,
      { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' } }
    );

    if (res.status === 429) {
      backoffUntilMs = Date.now() + backoffMs;
      backoffMs = Math.min(backoffMs * 2, 180_000);
      return cached ? { ...cached.data, isRateLimited: true } : null;
    }

    if (!res.ok) return null;

    const json = await res.json();
    const meta = json?.chart?.result?.[0]?.meta;
    const price = meta?.regularMarketPrice;
    if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) return null;

    backoffMs = 10_000;
    const prevClose =
      typeof meta?.chartPreviousClose === 'number' && meta.chartPreviousClose > 0
        ? meta.chartPreviousClose
        : typeof meta?.previousClose === 'number' && meta.previousClose > 0
        ? meta.previousClose
        : price;

    const exchangeTimestampMs =
      typeof meta?.regularMarketTime === 'number' && meta.regularMarketTime > 0
        ? meta.regularMarketTime * 1000
        : Date.now();

    const changePct =
      prevClose > 0 ? Number((((price - prevClose) / prevClose) * 100).toFixed(2)) : 0;

    const data = {
      symbol,
      price: Number(price.toFixed(2)),
      currency: meta?.currency || 'INR',
      prevClose: Number(prevClose.toFixed(2)),
      changePct,
      source: 'yahoo-finance',
      exchangeTimestampMs,
    };

    quoteCache.set(symbol, { ts: Date.now(), data });
    return data;
  } catch {
    return cached ? cached.data : null;
  }
}

export function ensureIndiaPolling() {
  if (pollTimer) return;
  pollTimer = setInterval(async () => {
    if (!isMarketOpen('NSE')) return;
    if (Date.now() < backoffUntilMs) return;
    for (const sym of watchedSymbols) {
      await fetchYahooIndiaQuote(sym);
    }
  }, POLL_INTERVAL_MS);
  // Don't block Node exit
  if (typeof pollTimer.unref === 'function') pollTimer.unref();
}

export function stopIndiaPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}
