import { getApiKey } from './configStore.js';
import {
  getGrowwBatchLtp,
  getGrowwBatchOhlc,
  isGrowwConfigured,
  toGrowwExchangeSymbol,
} from './growwService.js';

const BASELINE_QUOTES = {
  india: [
    {
      symbol: 'NIFTYBEES.NS',
      displaySymbol: 'NIFTY 50 ETF',
      name: 'Nippon India ETF Nifty 50 BeES',
      assetClass: 'Core Equity Index',
      price: 274.8,
      changePct: 0.92,
      targetUpsidePct: 13.5,
      riskLevel: 'Moderate',
    },
    {
      symbol: 'RELIANCE.NS',
      displaySymbol: 'RELIANCE',
      name: 'Reliance Industries Ltd.',
      assetClass: 'Large-Cap Growth',
      price: 1314.8,
      changePct: 1.34,
      targetUpsidePct: 16.2,
      riskLevel: 'Moderate-High',
    },
    {
      symbol: 'TCS.NS',
      displaySymbol: 'TCS',
      name: 'Tata Consultancy Services',
      assetClass: 'IT & Export Compounder',
      price: 4286.5,
      changePct: 0.71,
      targetUpsidePct: 14.8,
      riskLevel: 'Moderate',
    },
    {
      symbol: 'HDFCBANK.NS',
      displaySymbol: 'HDFCBANK',
      name: 'HDFC Bank Ltd.',
      assetClass: 'Financials & Banking',
      price: 1792.25,
      changePct: -0.28,
      targetUpsidePct: 15.0,
      riskLevel: 'Moderate',
    },
    {
      symbol: 'GOLDBEES.NS',
      displaySymbol: 'SGB / GOLD ETF',
      name: 'Nippon Gold ETF / Sovereign Gold Hedge',
      assetClass: 'Inflation Hedge',
      price: 66.4,
      changePct: 0.64,
      targetUpsidePct: 9.4,
      riskLevel: 'Low-Moderate',
    },
    {
      symbol: 'LIQUIDBEES.NS',
      displaySymbol: 'LIQUID G-SEC',
      name: 'Nippon India Liquid BeES (T-Bill Reserve)',
      assetClass: 'Short-Term Liquidity',
      price: 1000.0,
      changePct: 0.02,
      targetUpsidePct: 6.75,
      riskLevel: 'Low',
    },
    {
      symbol: 'MID150BEES.NS',
      displaySymbol: 'NIFTY MIDCAP 150',
      name: 'Nippon India ETF Nifty Midcap 150',
      assetClass: 'High-Growth Midcap',
      price: 214.6,
      changePct: 1.48,
      targetUpsidePct: 19.2,
      riskLevel: 'High',
    },
  ],
  global: [
    {
      symbol: 'SPY',
      displaySymbol: 'SPY',
      name: 'SPDR S&P 500 ETF Trust',
      assetClass: 'Core Equity Index',
      price: 598.42,
      changePct: 0.84,
      targetUpsidePct: 11.4,
      riskLevel: 'Moderate',
    },
    {
      symbol: 'AAPL',
      displaySymbol: 'AAPL',
      name: 'Apple Inc.',
      assetClass: 'Mega-Cap Quality',
      price: 237.6,
      changePct: 1.12,
      targetUpsidePct: 14.0,
      riskLevel: 'Moderate-High',
    },
    {
      symbol: 'MSFT',
      displaySymbol: 'MSFT',
      name: 'Microsoft Corp.',
      assetClass: 'AI & Cloud Compounder',
      price: 428.9,
      changePct: 0.95,
      targetUpsidePct: 16.5,
      riskLevel: 'Moderate-High',
    },
    {
      symbol: 'BND',
      displaySymbol: 'BND',
      name: 'Vanguard Total Bond Market ETF',
      assetClass: 'Investment Grade Debt',
      price: 73.45,
      changePct: 0.19,
      targetUpsidePct: 5.8,
      riskLevel: 'Low',
    },
    {
      symbol: 'SGOV',
      displaySymbol: 'SGOV',
      name: 'iShares 0-3 Month Treasury Bond ETF',
      assetClass: 'Short-Term Liquidity',
      price: 100.41,
      changePct: 0.02,
      targetUpsidePct: 4.65,
      riskLevel: 'Low',
    },
    {
      symbol: 'GLD',
      displaySymbol: 'GLD',
      name: 'SPDR Gold Shares',
      assetClass: 'Inflation Hedge',
      price: 244.8,
      changePct: 0.61,
      targetUpsidePct: 8.5,
      riskLevel: 'Low-Moderate',
    },
    {
      symbol: 'QQQ',
      displaySymbol: 'QQQ',
      name: 'Invesco QQQ Trust (Nasdaq-100)',
      assetClass: 'High-Growth Tech',
      price: 514.18,
      changePct: 1.26,
      targetUpsidePct: 17.8,
      riskLevel: 'High',
    },
  ],
};

const quoteCache = new Map();

async function fetchLiveQuote(symbol, apiKey, provider) {
  const cacheKey = `${provider}:${symbol}`;
  const cached = quoteCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < 60_000) {
    return cached.data;
  }

  try {
    if (provider === 'finnhub') {
      const cleanSym = symbol.replace('.NS', '');
      const res = await fetch(
        `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(cleanSym)}&token=${encodeURIComponent(apiKey)}`
      );
      if (res.ok) {
        const q = await res.json();
        if (q && typeof q.c === 'number' && q.c > 0) {
          const data = { price: q.c, changePct: Number((q.dp ?? 0).toFixed(2)) };
          quoteCache.set(cacheKey, { ts: Date.now(), data });
          return data;
        }
      }
    } else {
      // Alpha Vantage GLOBAL_QUOTE
      const res = await fetch(
        `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(symbol)}&apikey=${encodeURIComponent(apiKey)}`
      );
      if (res.ok) {
        const json = await res.json();
        const gq = json['Global Quote'];
        if (gq && gq['05. price']) {
          const price = Number(gq['05. price']);
          const changeStr = String(gq['10. change percent'] || '0').replace('%', '');
          const data = { price, changePct: Number(Number(changeStr).toFixed(2)) };
          quoteCache.set(cacheKey, { ts: Date.now(), data });
          return data;
        }
      }
    }
  } catch {
    // Fallback cleanly
  }
  return null;
}

async function fetchYahooLiveQuote(symbol) {
  const cacheKey = `yahoo:${symbol}`;
  const cached = quoteCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < 60_000) {
    return cached.data;
  }

  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`,
      { headers: { 'User-Agent': 'Mozilla/5.0' } }
    );
    if (!res.ok) return null;
    const json = await res.json();
    const meta = json?.chart?.result?.[0]?.meta;
    const price = meta?.regularMarketPrice;
    const prevClose = meta?.chartPreviousClose ?? meta?.previousClose;
    if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) return null;

    const changePct =
      typeof prevClose === 'number' && prevClose > 0
        ? Number((((price - prevClose) / prevClose) * 100).toFixed(2))
        : 0;
    const data = { price: Number(price.toFixed(2)), changePct };
    quoteCache.set(cacheKey, { ts: Date.now(), data });
    return data;
  } catch {
    return null;
  }
}

export async function getLiveQuoteForSymbol(symbol) {
  return fetchYahooLiveQuote(symbol);
}

export async function getRegionalQuotes(region = 'india') {
  const baseList = BASELINE_QUOTES[region] || BASELINE_QUOTES.india;

  // 1) Prefer Groww live NSE/BSE feed for India when a valid daily access token is active
  if (region === 'india' && isGrowwConfigured()) {
    const symbols = baseList.map((item) => item.symbol);
    const [ltpMap, ohlcMap] = await Promise.all([
      getGrowwBatchLtp(symbols, 'CASH'),
      getGrowwBatchOhlc(symbols, 'CASH'),
    ]);

    if (ltpMap || ohlcMap) {
      let updatedCount = 0;
      const enriched = baseList.map((item) => {
        const key = toGrowwExchangeSymbol(item.symbol);
        const rawLtp = ltpMap?.[key];
        const ltp =
          typeof rawLtp === 'number'
            ? rawLtp
            : typeof rawLtp?.ltp === 'number'
            ? rawLtp.ltp
            : null;
        const ohlc = ohlcMap?.[key];
        const open = typeof ohlc?.open === 'number' ? ohlc.open : null;
        const close = typeof ohlc?.close === 'number' ? ohlc.close : null;
        const livePrice = ltp && ltp > 0 ? ltp : close && close > 0 ? close : null;

        if (!livePrice) return item;
        updatedCount += 1;
        const refBase = open && open > 0 ? open : close && close > 0 ? close : livePrice;
        const changePct =
          refBase > 0 ? Number((((livePrice - refBase) / refBase) * 100).toFixed(2)) : item.changePct;

        return {
          ...item,
          price: Number(livePrice.toFixed(2)),
          changePct,
        };
      });

      if (updatedCount > 0) {
        return {
          source: 'groww-live',
          quotes: enriched,
        };
      }
    }
  }

  // 1b) Prefer Finnhub live feed for Global stocks/ETFs when configured
  const apiKey = getApiKey('MARKET_DATA_API_KEY');
  const provider = getApiKey('MARKET_DATA_PROVIDER') || 'finnhub';

  if (region === 'global' && apiKey) {
    let liveCount = 0;
    const finnEnriched = await Promise.all(
      baseList.map(async (item) => {
        const live = await fetchLiveQuote(item.symbol, apiKey, provider);
        if (!live) return item;
        liveCount += 1;
        return {
          ...item,
          price: Number(live.price.toFixed(2)),
          changePct: live.changePct,
        };
      })
    );
    if (liveCount > 0) {
      return {
        source: `${provider}-live`,
        quotes: finnEnriched,
      };
    }
  }

  // 2) Live Yahoo Finance quotes (no API key required, works for both NSE .NS and US stocks/ETFs)
  let yahooUpdated = 0;
  const yahooEnriched = await Promise.all(
    baseList.map(async (item) => {
      const live = await fetchYahooLiveQuote(item.symbol);
      if (!live) return item;
      yahooUpdated += 1;
      return {
        ...item,
        price: live.price,
        changePct: live.changePct,
      };
    })
  );
  if (yahooUpdated > 0) {
    return {
      source: 'yahoo-finance-live',
      quotes: yahooEnriched,
    };
  }

  // 3) Final baseline fallback
  return {
    source: 'institutional-baseline',
    quotes: baseList,
  };
}
