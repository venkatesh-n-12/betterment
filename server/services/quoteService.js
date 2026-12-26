import { deriveMarketStatus } from './marketHours.js';
import { fetchFinnhubQuote, getWebSocketStatus } from './providers/finnhubProvider.js';
import { fetchYahooIndiaQuote, normalizeIndianSymbol } from './providers/yahooIndiaProvider.js';

/**
 * Unified Live Quotes Orchestrator.
 * - Routes `.NS` / `.BO` symbols to the replaceable Yahoo India provider.
 * - Routes US symbols to the Finnhub REST + WebSocket provider.
 * - Stores last-known real quotes in memory so failed requests return the last
 *   real price with its original timestamp — never invents fake prices.
 */

const lastKnownQuotes = new Map(); // symbol -> raw quote object

export function isIndianSymbol(symbol) {
  const s = String(symbol || '').trim().toUpperCase();
  return s.endsWith('.NS') || s.endsWith('.BO');
}

function formatQuoteResponse(raw, exchange, isStale = false, error = null) {
  const nowMs = Date.now();
  const exchangeTimestampMs = raw?.exchangeTimestampMs ?? null;
  const marketStatus = deriveMarketStatus({
    exchange,
    exchangeTimestampMs,
    isStale,
    nowMs,
  });

  const ageMs = exchangeTimestampMs ? Math.max(0, nowMs - exchangeTimestampMs) : null;
  const isClosed = marketStatus === 'Market closed';

  return {
    symbol: raw.symbol,
    price: raw.price,
    currency: raw.currency,
    prevClose: raw.prevClose ?? null,
    changePct: raw.changePct ?? 0,
    source: raw.source,
    exchangeTimestamp: exchangeTimestampMs ? new Date(exchangeTimestampMs).toISOString() : null,
    fetchedAt: new Date(nowMs).toISOString(),
    ...(isClosed ? { priceAgeMs: ageMs } : { delayMs: ageMs }),
    ageLabel: isClosed ? 'price age' : 'measured delay',
    marketStatus,
    isStale,
    ...(error ? { error } : {}),
  };
}

export async function getQuote(rawSymbol) {
  const trimmed = String(rawSymbol || '').trim().toUpperCase();
  if (!trimmed) return null;

  const indian = isIndianSymbol(trimmed);
  const symbol = indian ? normalizeIndianSymbol(trimmed) : trimmed;
  const exchange = indian ? 'NSE' : 'US';

  const fresh = indian
    ? await fetchYahooIndiaQuote(symbol)
    : await fetchFinnhubQuote(symbol);

  if (fresh && typeof fresh.price === 'number' && fresh.price > 0) {
    lastKnownQuotes.set(symbol, fresh);
    const isStale = Boolean(fresh.isRateLimited);
    return formatQuoteResponse(fresh, exchange, isStale);
  }

  // Fallback ONLY to last known real price with its original timestamp (never invent one)
  const fallback = lastKnownQuotes.get(symbol);
  if (fallback) {
    return formatQuoteResponse(
      fallback,
      exchange,
      true,
      'Upstream quote request failed; showing last known real price.'
    );
  }

  return {
    symbol,
    price: null,
    currency: indian ? 'INR' : 'USD',
    prevClose: null,
    changePct: null,
    source: indian ? 'yahoo-finance' : 'finnhub',
    exchangeTimestamp: null,
    fetchedAt: new Date().toISOString(),
    delayMs: null,
    marketStatus: deriveMarketStatus({ exchange, exchangeTimestampMs: null, isStale: true }),
    isStale: true,
    error: 'Quote unavailable from upstream provider.',
  };
}

export async function getQuotes(symbols = []) {
  const unique = Array.from(
    new Set(
      symbols
        .map((s) => String(s || '').trim().toUpperCase())
        .filter(Boolean)
    )
  ).slice(0, 50);

  const quotes = await Promise.all(unique.map((sym) => getQuote(sym)));
  return {
    quotes: quotes.filter(Boolean),
    websocket: getWebSocketStatus(),
    serverTime: new Date().toISOString(),
  };
}
