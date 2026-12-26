import { getApiKey } from './configStore.js';

const CACHE_TTL_MS = 5 * 60 * 1000;
const newsCache = new Map();

const SPAM_SOURCE_IDS = new Set([
  'einpresswire',
  'abnewswire',
  'prnewswire',
  'globenewswire',
  'businesswire',
  'openpr',
]);

const FINANCE_KEYWORDS = [
  'stock',
  'market',
  'nifty',
  'sensex',
  'rbi',
  'sebi',
  'fed',
  'federal reserve',
  'rate',
  'bond',
  'yield',
  'treasury',
  'inflation',
  'gdp',
  'economy',
  'economic',
  'bank',
  'fund',
  'etf',
  'equity',
  'invest',
  'rupee',
  'dollar',
  'tariff',
  'trade',
  'budget',
  'tax',
  'earnings',
  'profit',
  'revenue',
  'gold',
  'oil',
  'energy',
  'ipo',
  's&p',
  'dow',
  'nasdaq',
  'shares',
  'dividend',
  'wealth',
  'crypto',
  'ai',
  'tech',
  'semiconductor',
  'reliance',
  'tcs',
  'hdfc',
  'apple',
  'microsoft',
];

function formatRelativeTime(pubDateStr) {
  if (!pubDateStr) return 'Today';
  // NewsData.io returns "YYYY-MM-DD HH:MM:SS" in UTC
  const isoCandidate = pubDateStr.includes('T')
    ? pubDateStr
    : `${pubDateStr.replace(' ', 'T')}Z`;
  const parsed = new Date(isoCandidate);
  if (Number.isNaN(parsed.getTime())) return pubDateStr;

  const diffMins = Math.max(1, Math.floor((Date.now() - parsed.getTime()) / 60000));
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function classifyAndAnalyzeArticle(raw, region) {
  const title = String(raw.title || '').trim();
  const description = String(raw.description || raw.content || '').trim();
  const text = `${title} ${description}`.toLowerCase();

  // Classify category
  let category = 'Markets';
  if (
    text.includes('rbi') ||
    text.includes('federal reserve') ||
    text.includes('fed ') ||
    text.includes('central bank') ||
    text.includes('repo rate') ||
    text.includes('interest rate') ||
    text.includes('monetary policy')
  ) {
    category = 'Central Banks';
  } else if (
    text.includes('tariff') ||
    text.includes('budget') ||
    text.includes('sebi') ||
    text.includes('sec ') ||
    text.includes('trade deal') ||
    text.includes('trade pact') ||
    text.includes('parliament') ||
    text.includes('senate') ||
    text.includes('sanction') ||
    text.includes('geopolit') ||
    text.includes('policy') ||
    text.includes('tax')
  ) {
    category = 'Geopolitics & Policy';
  } else if (
    text.includes('ai ') ||
    text.includes('artificial intelligence') ||
    text.includes('semiconductor') ||
    text.includes('anthropic') ||
    text.includes('microsoft') ||
    text.includes('apple') ||
    text.includes('tcs') ||
    text.includes('nasdaq') ||
    text.includes('tech') ||
    text.includes('cloud')
  ) {
    category = 'Tech';
  }

  // Sentiment scoring
  const bullWords = [
    'surge',
    'rally',
    'gain',
    'win',
    'growth',
    'record',
    'advance',
    'boost',
    'bull',
    'multibagger',
    'deal',
    'rise',
    'upgrade',
    'profit',
    'high-yield',
    'momentum',
  ];
  const bearWords = [
    'drop',
    'fall',
    'slide',
    'risk',
    'tariff',
    'loss',
    'slump',
    'crisis',
    'war',
    'recession',
    'inflation',
    'red flag',
    'cut',
    'decline',
    'removal',
    'chasing repayment',
  ];

  let bullScore = 0;
  let bearScore = 0;
  for (const w of bullWords) if (text.includes(w)) bullScore++;
  for (const w of bearWords) if (text.includes(w)) bearScore++;

  const sentiment =
    bullScore > bearScore ? 'Bullish' : bearScore > bullScore ? 'Bearish' : 'Neutral';

  // Impact Score (5 - 9)
  let impactScore = 6;
  if (category === 'Central Banks' || category === 'Geopolitics & Policy') impactScore += 2;
  if (text.includes('bond') || text.includes('yield') || text.includes('dow') || text.includes('nifty')) {
    impactScore += 1;
  }
  if (bullScore + bearScore >= 2) impactScore += 1;
  impactScore = Math.min(10, Math.max(5, impactScore));

  // Affected Tickers & Portfolio Analysis
  const isIndia = region === 'india';
  let affectedTickers = isIndia
    ? ['NIFTYBEES.NS', 'RELIANCE.NS']
    : ['SPY', 'BND'];
  let portfolioEffect = '';
  let actionableAdvice = '';

  if (text.includes('bond') || text.includes('yield') || text.includes('treasury') || text.includes('rate') || text.includes('rbi') || text.includes('fed')) {
    affectedTickers = isIndia
      ? ['HDFCBANK.NS', 'LIQUIDBEES.NS', 'NIFTYBEES.NS']
      : ['BND', 'SGOV', 'SPY'];
    portfolioEffect = isIndia
      ? 'Rate & bond-yield shifts directly influence banking net interest margins (HDFCBANK.NS) and debt/liquid fund returns (LIQUIDBEES.NS).'
      : 'Bond yield fluctuations reprice discount rates on growth stocks (SPY/MSFT) while shaping carry returns on BND and SGOV.';
    actionableAdvice = isIndia
      ? 'Keep short-term milestone cash parked in LIQUIDBEES.NS and maintain your scheduled SIP into NIFTYBEES.NS & HDFCBANK.NS.'
      : 'Anchor short-term reserves in SGOV, hold BND for duration diversification, and rebalance SPY drift back to target.';
  } else if (text.includes('oil') || text.includes('energy') || text.includes('gold') || text.includes('gulf')) {
    affectedTickers = isIndia
      ? ['RELIANCE.NS', 'GOLDBEES.NS', 'NIFTYBEES.NS']
      : ['GLD', 'SPY', 'BND'];
    portfolioEffect = isIndia
      ? 'Energy & commodity moves impact Reliance refining/energy margins and reinforce Gold ETFs (GOLDBEES.NS) as an inflation cushion.'
      : 'Energy supply risks can lift headline CPI expectations, making Gold (GLD) and quality cash-flow equities valuable hedges.';
    actionableAdvice = isIndia
      ? 'Maintain 6–10% allocation in GOLDBEES.NS to hedge imported energy volatility while holding core RELIANCE.NS.'
      : 'Verify GLD sits near your 6–8% hedge weight and avoid over-reacting to short-term crude price spikes.';
  } else if (category === 'Tech') {
    affectedTickers = isIndia
      ? ['TCS.NS', 'NIFTYBEES.NS']
      : ['MSFT', 'AAPL', 'QQQ'];
    portfolioEffect = isIndia
      ? 'Global tech & AI capex shifts influence Indian IT services deal pipelines (TCS.NS) and export earnings.'
      : 'AI and enterprise cloud momentum drives earnings growth expectations across MSFT, AAPL, and QQQ.';
    actionableAdvice = isIndia
      ? 'Keep TCS.NS sized according to your risk tolerance (10–14%) and avoid single-sector concentration above 20%.'
      : 'Capture tech compounding through diversified QQQ/SPY exposure while keeping position sizing disciplined.';
  } else if (category === 'Geopolitics & Policy') {
    affectedTickers = isIndia
      ? ['NIFTYBEES.NS', 'RELIANCE.NS', 'GOLDBEES.NS']
      : ['SPY', 'AAPL', 'GLD'];
    portfolioEffect = isIndia
      ? 'Bilateral trade agreements and domestic policy reforms reshape export competitiveness and FII inflows into NSE large-caps.'
      : 'Trade & regulatory policy shifts alter cross-border supply-chain costs for multinational corporates.';
    actionableAdvice = isIndia
      ? 'Stay diversified across NIFTYBEES.NS and GOLDBEES.NS; deploy capital systematically rather than on headline spikes.'
      : 'Balance equity exposure (SPY) with defensive fixed income (BND) and GLD to absorb policy-driven volatility.';
  } else {
    portfolioEffect = isIndia
      ? 'Broad market sentiment influences NSE large-cap multiples (NIFTYBEES.NS) and mid-cap beta (MID150BEES.NS).'
      : 'Broader market breadth and earnings updates steer S&P 500 (SPY) momentum and risk-adjusted returns.';
    actionableAdvice = isIndia
      ? 'Stick to your personalized SIP weights in NIFTYBEES.NS and rebalance only when sleeve drift exceeds 3%.'
      : 'Follow your personalized monthly allocation across SPY, BND, and GLD without chasing short-term noise.';
  }

  const cleanSource = String(raw.source_name || raw.source_id || 'Financial Wire').trim();
  const summaryText =
    description.length > 260
      ? `${description.slice(0, 257).trim()}...`
      : description || title;

  return {
    id: raw.article_id || `nd-${region}-${Math.random().toString(36).slice(2, 9)}`,
    region,
    headline: title,
    source: cleanSource,
    sourceFullName: cleanSource,
    timestamp: formatRelativeTime(raw.pubDate),
    publishedAtIso: raw.pubDate || new Date().toISOString(),
    category,
    sentiment,
    impactScore,
    summary: summaryText,
    portfolioEffect,
    actionableAdvice,
    affectedTickers,
    url: raw.link || 'https://newsdata.io',
    isBreaking: formatRelativeTime(raw.pubDate).includes('m ago') || formatRelativeTime(raw.pubDate).includes('h ago'),
  };
}

export async function getRegionNews(region = 'india', { forceRefresh = false } = {}) {
  const safeRegion = region === 'global' ? 'global' : 'india';
  const apiKey = getApiKey('NEWSDATA_API_KEY');

  if (!apiKey) {
    return {
      provider: 'unconfigured',
      error: 'NEWSDATA_API_KEY is not configured on the server.',
      articles: [],
    };
  }

  const cached = newsCache.get(safeRegion);
  if (!forceRefresh && cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return {
      provider: 'newsdata.io-live (cached)',
      articles: cached.articles,
    };
  }

  const country = safeRegion === 'india' ? 'in' : 'us';
  const query =
    safeRegion === 'india'
      ? 'NIFTY OR RBI OR Sensex OR SEBI OR stocks OR economy OR mutual fund OR finance'
      : 'stock OR market OR Fed OR inflation OR economy OR earnings OR bank OR finance';

  const url = `https://newsdata.io/api/1/latest?apikey=${encodeURIComponent(
    apiKey
  )}&country=${country}&category=business&language=en&q=${encodeURIComponent(query)}`;

  const res = await fetch(url);
  const json = await res.json().catch(() => ({}));

  if (!res.ok || json.status === 'error' || !Array.isArray(json.results)) {
    if (cached) {
      return {
        provider: 'newsdata.io-cache-fallback',
        articles: cached.articles,
      };
    }
    throw new Error(json?.results?.message || json?.message || `NewsData.io error (${res.status})`);
  }

  const seenTitles = new Set();
  const filtered = [];

  for (const item of json.results) {
    if (!item || !item.title) continue;
    const srcId = String(item.source_id || '').toLowerCase();
    if (SPAM_SOURCE_IDS.has(srcId)) continue;

    const normTitle = item.title.trim().toLowerCase();
    if (seenTitles.has(normTitle)) continue;

    const hay = `${item.title} ${item.description || ''}`.toLowerCase();
    const isFinancial = FINANCE_KEYWORDS.some((kw) => hay.includes(kw));
    if (!isFinancial) continue;

    seenTitles.add(normTitle);
    filtered.push(classifyAndAnalyzeArticle(item, safeRegion));
  }

  // If strict keyword filter leaves fewer than 3 articles, include remaining non-spam business items
  if (filtered.length < 3) {
    for (const item of json.results) {
      if (!item || !item.title) continue;
      const srcId = String(item.source_id || '').toLowerCase();
      if (SPAM_SOURCE_IDS.has(srcId)) continue;
      const normTitle = item.title.trim().toLowerCase();
      if (seenTitles.has(normTitle)) continue;
      seenTitles.add(normTitle);
      filtered.push(classifyAndAnalyzeArticle(item, safeRegion));
      if (filtered.length >= 8) break;
    }
  }

  newsCache.set(safeRegion, { ts: Date.now(), articles: filtered });

  return {
    provider: 'newsdata.io-live',
    articles: filtered,
  };
}
