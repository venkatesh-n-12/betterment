import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INDIA_DIR = path.resolve(__dirname, '../data/datasets/india');
const GLOBAL_DIR = path.resolve(__dirname, '../data/datasets/global');

const SKIP_INDIA_FILES = new Set(['NIFTY50_all.csv', 'stock_metadata.csv', 'INFRATEL.csv']);

const SYMBOL_TO_DATASET_KEY = {
  // India NSE tickers
  'NIFTYBEES.NS': null, // Index benchmark summary synthesized from NIFTY 50 basket
  'RELIANCE.NS': 'RELIANCE',
  'TCS.NS': 'TCS',
  'HDFCBANK.NS': 'HDFCBANK',
  'INFY.NS': 'INFY',
  'ICICIBANK.NS': 'ICICIBANK',
  'SBIN.NS': 'SBIN',
  'BHARTIARTL.NS': 'BHARTIARTL',
  'ITC.NS': 'ITC',
  'LT.NS': 'LT',
  'KOTAKBANK.NS': 'KOTAKBANK',
  'HINDUNILVR.NS': 'HINDUNILVR',
  'AXISBANK.NS': 'AXISBANK',
  'BAJFINANCE.NS': 'BAJFINANCE',
  'MARUTI.NS': 'MARUTI',
  'TATAMOTORS.NS': 'TATAMOTORS',
  'M&M.NS': 'MM',
  'SUNPHARMA.NS': 'SUNPHARMA',
  'HCLTECH.NS': 'HCLTECH',
  'WIPRO.NS': 'WIPRO',
  'TITAN.NS': 'TITAN',
  'ASIANPAINT.NS': 'ASIANPAINT',
  'ADANIPORTS.NS': 'ADANIPORTS',
  'NTPC.NS': 'NTPC',
  'POWERGRID.NS': 'POWERGRID',
  // Global tickers mapped to provided index/crypto CSVs
  SPY: 'SP500',
  VOO: 'SP500',
  QQQ: 'NASDAQ',
  AAPL: 'NASDAQ',
  MSFT: 'NASDAQ',
  NVDA: 'NASDAQ',
  BTC: 'BITCOIN',
  ETH: 'ETHEREUM',
};

let cache = null;

function parseNumber(val) {
  if (val === undefined || val === null || val === '') return NaN;
  const n = Number(val);
  return Number.isFinite(n) ? n : NaN;
}

function analyzeSeries(key, region, points) {
  if (!points || points.length < 30) return null;

  const first = points[0];
  const last = points[points.length - 1];
  const startDate = new Date(first.date);
  const endDate = new Date(last.date);
  const yearsSpan = Math.max(0.25, (endDate.getTime() - startDate.getTime()) / (365.25 * 86400 * 1000));

  // Total & annualized return
  const cagrPct = Number(((Math.pow(last.close / first.close, 1 / yearsSpan) - 1) * 100).toFixed(2));

  // Trailing 1-year (~252 trading days) return
  const idx1y = Math.max(0, points.length - 253);
  const base1y = points[idx1y].close;
  const recent1yReturnPct = Number((((last.close - base1y) / base1y) * 100).toFixed(2));

  // Daily returns, volatility, max drawdown
  const dailyReturns = [];
  let peak = points[0].close;
  let maxDrawdown = 0;

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1].close;
    const curr = points[i].close;
    if (prev > 0 && curr > 0) {
      dailyReturns.push((curr - prev) / prev);
      if (curr > peak) peak = curr;
      const dd = (peak - curr) / peak;
      if (dd > maxDrawdown) maxDrawdown = dd;
    }
  }

  const mean = dailyReturns.reduce((a, b) => a + b, 0) / Math.max(1, dailyReturns.length);
  const variance =
    dailyReturns.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / Math.max(1, dailyReturns.length - 1);
  const annualVolatilityPct = Number((Math.sqrt(variance) * Math.sqrt(252) * 100).toFixed(2));
  const maxDrawdownPct = Number((maxDrawdown * 100).toFixed(2));

  const riskFree = region === 'india' ? 6.5 : 4.0;
  const sharpeRatio =
    annualVolatilityPct > 0
      ? Number(((cagrPct - riskFree) / annualVolatilityPct).toFixed(2))
      : 0;

  // Average deliverable % for trailing 252 rows (India NSE only)
  const trailing = points.slice(-252);
  const delivVals = trailing.map((p) => p.deliverablePct).filter((v) => Number.isFinite(v) && v > 0);
  const avgDeliverablePct =
    delivVals.length > 0
      ? Number(((delivVals.reduce((a, b) => a + b, 0) / delivVals.length) * 100).toFixed(1))
      : null;

  return {
    key,
    region,
    rowCount: points.length,
    startDate: first.date,
    endDate: last.date,
    lastClose: Number(last.close.toFixed(2)),
    cagrPct,
    recent1yReturnPct,
    annualVolatilityPct,
    maxDrawdownPct,
    sharpeRatio,
    avgDeliverablePct,
  };
}

function loadIndiaDatasets() {
  const result = {};
  if (!fs.existsSync(INDIA_DIR)) return result;

  const files = fs.readdirSync(INDIA_DIR).filter((f) => f.endsWith('.csv') && !SKIP_INDIA_FILES.has(f));
  for (const file of files) {
    try {
      const content = fs.readFileSync(path.join(INDIA_DIR, file), 'utf8');
      const lines = content.split(/\r?\n/);
      if (lines.length < 35) continue;
      const header = lines[0].split(',').map((h) => h.trim());
      const dateIdx = header.indexOf('Date');
      const closeIdx = header.indexOf('Close');
      const delivIdx = header.indexOf('%Deliverble');
      if (dateIdx === -1 || closeIdx === -1) continue;

      const points = [];
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i];
        if (!line) continue;
        const cols = line.split(',');
        const date = cols[dateIdx];
        const close = parseNumber(cols[closeIdx]);
        if (!date || !Number.isFinite(close) || close <= 0) continue;
        const deliverablePct = delivIdx >= 0 ? parseNumber(cols[delivIdx]) : NaN;
        points.push({ date, close, deliverablePct });
      }

      const key = path.basename(file, '.csv').toUpperCase();
      const metrics = analyzeSeries(key, 'india', points);
      if (metrics) result[key] = metrics;
    } catch {
      // Skip malformed CSV safely
    }
  }
  return result;
}

function loadGlobalDatasets() {
  const result = {};
  if (!fs.existsSync(GLOBAL_DIR)) return result;

  const files = fs.readdirSync(GLOBAL_DIR).filter((f) => f.endsWith('.csv'));
  for (const file of files) {
    try {
      const content = fs.readFileSync(path.join(GLOBAL_DIR, file), 'utf8');
      const lines = content.split(/\r?\n/);
      if (lines.length < 35) continue;
      const header = lines[0].split(',').map((h) => h.trim());
      const dateIdx = header.indexOf('Date');
      const closeIdx = header.indexOf('Close');
      if (dateIdx === -1 || closeIdx === -1) continue;

      const points = [];
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i];
        if (!line) continue;
        const cols = line.split(',');
        const date = cols[dateIdx];
        // Skip yfinance ticker subtitle row where date is empty
        if (!date || !/^\d{4}-\d{2}-\d{2}/.test(date)) continue;
        const close = parseNumber(cols[closeIdx]);
        if (!Number.isFinite(close) || close <= 0) continue;
        points.push({ date: date.slice(0, 10), close, deliverablePct: NaN });
      }

      const key = path.basename(file, '.csv').replace(/_historical_data$/i, '').toUpperCase();
      const metrics = analyzeSeries(key, 'global', points);
      if (metrics) result[key] = metrics;
    } catch {
      // Skip malformed CSV safely
    }
  }
  return result;
}

function ensureLoaded() {
  if (cache) return cache;
  const india = loadIndiaDatasets();
  const global = loadGlobalDatasets();

  // Compute aggregate NIFTY 50 basket benchmark stats for NIFTYBEES.NS
  const indiaList = Object.values(india);
  if (indiaList.length > 0) {
    const avg = (fn) => Number((indiaList.reduce((a, b) => a + fn(b), 0) / indiaList.length).toFixed(2));
    india.NIFTY50_BASKET = {
      key: 'NIFTY50_BASKET',
      region: 'india',
      rowCount: indiaList.reduce((a, b) => a + b.rowCount, 0),
      startDate: '2000-01-03',
      endDate: indiaList[0]?.endDate || '2021-04-30',
      lastClose: 0,
      cagrPct: avg((x) => x.cagrPct),
      recent1yReturnPct: avg((x) => x.recent1yReturnPct),
      annualVolatilityPct: avg((x) => x.annualVolatilityPct),
      maxDrawdownPct: avg((x) => x.maxDrawdownPct),
      sharpeRatio: avg((x) => x.sharpeRatio),
      avgDeliverablePct: null,
    };
  }

  cache = { india, global, loadedAt: new Date().toISOString() };
  return cache;
}

export function getDatasetMetricsForSymbol(region, symbol) {
  const data = ensureLoaded();
  const bucket = region === 'global' ? data.global : data.india;
  if (region === 'india' && symbol === 'NIFTYBEES.NS') {
    return bucket.NIFTY50_BASKET || null;
  }
  const cleanKey =
    SYMBOL_TO_DATASET_KEY[symbol] ??
    String(symbol || '').replace(/\.NS$/i, '').replace(/\.BO$/i, '').toUpperCase();
  return bucket[cleanKey] || null;
}

export function scoreForRisk(metrics, riskTolerance = 'Balanced') {
  if (!metrics) return 0;
  if (riskTolerance === 'Conservative') {
    return Number((metrics.sharpeRatio * 40 - metrics.annualVolatilityPct * 0.8 + metrics.cagrPct * 0.6).toFixed(2));
  }
  if (riskTolerance === 'Aggressive') {
    return Number((metrics.cagrPct * 1.4 + metrics.recent1yReturnPct * 0.4 + metrics.sharpeRatio * 15).toFixed(2));
  }
  // Balanced
  return Number((metrics.sharpeRatio * 30 + metrics.cagrPct * 1.0 - metrics.maxDrawdownPct * 0.15).toFixed(2));
}

export function getTopDatasetPicks(region = 'india', riskTolerance = 'Balanced', limit = 5) {
  const data = ensureLoaded();
  const bucket = region === 'global' ? data.global : data.india;
  return Object.values(bucket)
    .filter((m) => m.key !== 'NIFTY50_BASKET')
    .map((m) => ({ ...m, riskScore: scoreForRisk(m, riskTolerance) }))
    .sort((a, b) => b.riskScore - a.riskScore)
    .slice(0, limit);
}

export function getDatasetStatus() {
  const data = ensureLoaded();
  const indiaCount = Object.keys(data.india).filter((k) => k !== 'NIFTY50_BASKET').length;
  const globalCount = Object.keys(data.global).length;
  const indiaRows = Object.values(data.india)
    .filter((m) => m.key !== 'NIFTY50_BASKET')
    .reduce((sum, m) => sum + m.rowCount, 0);
  const globalRows = Object.values(data.global).reduce((sum, m) => sum + m.rowCount, 0);

  return {
    loadedAt: data.loadedAt,
    india: { files: indiaCount, rows: indiaRows },
    global: { files: globalCount, rows: globalRows },
    totalFiles: indiaCount + globalCount,
    totalRows: indiaRows + globalRows,
  };
}
