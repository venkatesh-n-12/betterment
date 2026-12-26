import { getApiKey } from '../configStore.js';

/**
 * Isolated Finnhub US Quote + WebSocket Provider (free tier: max 50 WS symbols).
 * Never exposes FINNHUB_API_KEY to the browser or logs.
 */

const REST_BASE = 'https://finnhub.io/api/v1';
const WS_BASE = 'wss://ws.finnhub.io';
const MAX_WS_SYMBOLS = 50;
const REST_CACHE_TTL_MS = 60_000;

const restCache = new Map(); // symbol -> { ts, data }
const wsLatest = new Map(); // symbol -> { price, exchangeTimestampMs }
const subscribedSymbols = new Set();

let wsClient = null;
let wsConnecting = false;
let reconnectTimer = null;
let backoffUntilMs = 0;
let backoffMs = 5_000;

function getFinnhubApiKey() {
  const dedicated = getApiKey('FINNHUB_API_KEY');
  if (dedicated) return dedicated;
  const provider = (getApiKey('MARKET_DATA_PROVIDER') || '').toLowerCase();
  if (provider === 'finnhub') return getApiKey('MARKET_DATA_API_KEY');
  return '';
}

export function isFinnhubConfigured() {
  return Boolean(getFinnhubApiKey());
}

function ensureWebSocket() {
  const apiKey = getFinnhubApiKey();
  if (!apiKey || typeof WebSocket === 'undefined') return;
  if (wsClient && (wsClient.readyState === WebSocket.OPEN || wsClient.readyState === WebSocket.CONNECTING)) {
    return;
  }
  if (wsConnecting) return;

  wsConnecting = true;
  try {
    const socket = new WebSocket(`${WS_BASE}?token=${encodeURIComponent(apiKey)}`);
    wsClient = socket;

    socket.addEventListener('open', () => {
      wsConnecting = false;
      backoffMs = 5_000;
      for (const sym of subscribedSymbols) {
        try {
          socket.send(JSON.stringify({ type: 'subscribe', symbol: sym }));
        } catch {
          // Ignore single send failure
        }
      }
    });

    socket.addEventListener('message', (event) => {
      try {
        const msg = JSON.parse(String(event.data));
        if (msg?.type === 'trade' && Array.isArray(msg.data)) {
          for (const trade of msg.data) {
            if (trade?.s && typeof trade.p === 'number' && trade.p > 0) {
              wsLatest.set(String(trade.s).toUpperCase(), {
                price: Number(trade.p.toFixed(2)),
                exchangeTimestampMs: typeof trade.t === 'number' ? trade.t : Date.now(),
              });
            }
          }
        }
      } catch {
        // Ignore malformed frame
      }
    });

    const handleCloseOrErr = () => {
      wsConnecting = false;
      if (wsClient === socket) wsClient = null;
      if (!reconnectTimer && subscribedSymbols.size > 0) {
        const delay = Math.min(backoffMs, 60_000);
        backoffMs = Math.min(backoffMs * 2, 60_000);
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          ensureWebSocket();
        }, delay);
      }
    };

    socket.addEventListener('close', handleCloseOrErr);
    socket.addEventListener('error', handleCloseOrErr);
  } catch {
    wsConnecting = false;
  }
}

export function subscribeUsSymbol(symbol) {
  const sym = String(symbol || '').trim().toUpperCase();
  if (!sym) return;
  if (!subscribedSymbols.has(sym)) {
    if (subscribedSymbols.size >= MAX_WS_SYMBOLS) return;
    subscribedSymbols.add(sym);
    if (wsClient && wsClient.readyState === WebSocket.OPEN) {
      try {
        wsClient.send(JSON.stringify({ type: 'subscribe', symbol: sym }));
      } catch {
        // Will resubscribe on reconnect
      }
    }
  }
  ensureWebSocket();
}

export function getWebSocketStatus() {
  return {
    configured: isFinnhubConfigured(),
    connected: Boolean(wsClient && wsClient.readyState === WebSocket.OPEN),
    subscribedCount: subscribedSymbols.size,
    maxSymbols: MAX_WS_SYMBOLS,
  };
}

/**
 * Fetches a US quote from Finnhub (merges fresher WebSocket trade price when available).
 * Respects caching and backs off automatically on HTTP 429.
 */
export async function fetchFinnhubQuote(symbol) {
  const sym = String(symbol || '').trim().toUpperCase();
  if (!sym) return null;

  subscribeUsSymbol(sym);

  const apiKey = getFinnhubApiKey();
  if (!apiKey) return null;

  const now = Date.now();
  const cached = restCache.get(sym);
  const wsTick = wsLatest.get(sym);

  // Use cached REST quote if still fresh, overlaid with newer WebSocket tick if available
  if (cached && now - cached.ts < REST_CACHE_TTL_MS) {
    if (wsTick && wsTick.exchangeTimestampMs > (cached.data.exchangeTimestampMs || 0)) {
      const prevClose = cached.data.prevClose;
      const changePct =
        prevClose > 0 ? Number((((wsTick.price - prevClose) / prevClose) * 100).toFixed(2)) : cached.data.changePct;
      return {
        ...cached.data,
        price: wsTick.price,
        changePct,
        exchangeTimestampMs: wsTick.exchangeTimestampMs,
        source: 'finnhub-ws',
      };
    }
    return cached.data;
  }

  // Respect HTTP 429 backoff window
  if (now < backoffUntilMs) {
    return cached ? { ...cached.data, isRateLimited: true } : null;
  }

  try {
    const res = await fetch(
      `${REST_BASE}/quote?symbol=${encodeURIComponent(sym)}&token=${encodeURIComponent(apiKey)}`,
      { headers: { Accept: 'application/json' } }
    );

    if (res.status === 429) {
      backoffUntilMs = Date.now() + backoffMs;
      backoffMs = Math.min(backoffMs * 2, 120_000);
      return cached ? { ...cached.data, isRateLimited: true } : null;
    }

    if (!res.ok) return null;

    const q = await res.json();
    if (!q || typeof q.c !== 'number' || q.c <= 0) return null;

    backoffMs = 5_000;
    const prevClose = typeof q.pc === 'number' && q.pc > 0 ? Number(q.pc.toFixed(2)) : q.c;
    const restTsMs = typeof q.t === 'number' && q.t > 0 ? q.t * 1000 : Date.now();

    const useWs = wsTick && wsTick.exchangeTimestampMs > restTsMs;
    const price = useWs ? wsTick.price : Number(q.c.toFixed(2));
    const exchangeTimestampMs = useWs ? wsTick.exchangeTimestampMs : restTsMs;
    const changePct =
      prevClose > 0
        ? Number((((price - prevClose) / prevClose) * 100).toFixed(2))
        : Number((q.dp ?? 0).toFixed(2));

    const data = {
      symbol: sym,
      price,
      currency: 'USD',
      prevClose,
      changePct,
      source: useWs ? 'finnhub-ws' : 'finnhub-rest',
      exchangeTimestampMs,
    };
    restCache.set(sym, { ts: Date.now(), data });
    return data;
  } catch {
    return cached ? cached.data : null;
  }
}
