import { NewsArticle, NewsSourceBadge, Region, UserFinancialProfile } from '../types';
import { formatCompactCurrency } from '../utils/currency';

/**
 * Region-Aware News & Geopolitical Intelligence Service
 * - India Region: Strictly routed to The Times of India & The Hindu
 * - Global Region: Strictly routed to The New York Times, CNN & ABC News
 */

export const REGION_NEWS_SOURCES: Record<Region, NewsSourceBadge[]> = {
  india: ['Times of India', 'The Hindu'],
  global: ['NYT', 'CNN', 'ABC News'],
};

export const REGION_RSS_ENDPOINTS: Record<Region, { source: NewsSourceBadge; rssUrl: string }[]> = {
  india: [
    {
      source: 'Times of India',
      rssUrl: 'https://timesofindia.indiatimes.com/rssfeeds/1898055.cms',
    },
    {
      source: 'The Hindu',
      rssUrl: 'https://www.thehindu.com/business/markets/feeder/default.rss',
    },
  ],
  global: [
    {
      source: 'NYT',
      rssUrl: 'https://rss.nytimes.com/services/xml/rss/nyt/Business.xml',
    },
    {
      source: 'CNN',
      rssUrl: 'http://rss.cnn.com/rss/money_latest.rss',
    },
    {
      source: 'ABC News',
      rssUrl: 'https://abcnews.go.com/abcnews/moneyheadlines',
    },
  ],
};

const INDIA_INITIAL_FEED: NewsArticle[] = [
  {
    id: 'in-news-1',
    region: 'india',
    headline: 'RBI MPC Holds Repo Rate Steady at 6.50%, Shifts Stance to Neutral Ahead of Q4 Liquidity Review',
    source: 'Times of India',
    sourceFullName: 'The Times of India',
    timestamp: '5m ago',
    publishedAtIso: new Date(Date.now() - 5 * 60000).toISOString(),
    category: 'Central Banks',
    sentiment: 'Bullish',
    impactScore: 9,
    summary:
      'The Reserve Bank of India Monetary Policy Committee retained the benchmark repo rate at 6.50% while opening room for calibrated easing as food inflation cools and domestic credit demand stays resilient.',
    portfolioEffect:
      'Constructive for Indian rate-sensitive financials (HDFC Bank) and long-duration G-Sec debt, while supporting NIFTY 50 valuation multiples.',
    actionableAdvice:
      'Maintain 18% weight in quality private banking (HDFCBANK) and consider locking 6.78% 10Y G-Sec / Sovereign Gold Bond yields before potential repo cuts.',
    affectedTickers: ['NIFTY50', 'HDFCBANK', 'IN10Y'],
    url: 'https://timesofindia.indiatimes.com/business/india-business',
    isBreaking: true,
  },
  {
    id: 'in-news-2',
    region: 'india',
    headline: 'Union Budget Capex Roadmap Accelerates Railways, Green Energy & Sovereign Infrastructure Spending',
    source: 'The Hindu',
    sourceFullName: 'The Hindu',
    timestamp: '18m ago',
    publishedAtIso: new Date(Date.now() - 18 * 60000).toISOString(),
    category: 'Geopolitics & Policy',
    sentiment: 'Bullish',
    impactScore: 8,
    summary:
      'Finance Ministry briefing confirmed ₹11.11 lakh crore infrastructure outlay targeting grid modernization, solar PLI incentives, and port logistics corridors without breaching the 4.5% fiscal glide path.',
    portfolioEffect:
      'Boosts multi-year earnings visibility across domestic conglomerates (Reliance Industries) and NIFTY 50 capital goods constituents.',
    actionableAdvice:
      'Stay invested in core NIFTY 50 Index Fund (42%) and Reliance Industries (16%) via systematic monthly SIPs rather than timing post-budget spikes.',
    affectedTickers: ['RELIANCE', 'NIFTY50', 'SENSEX'],
    url: 'https://www.thehindu.com/business/',
    isBreaking: true,
  },
  {
    id: 'in-news-3',
    region: 'india',
    headline: 'SEBI Tightens F&O Lot Sizes and Retail Risk Disclosures to Curb Derivatives Speculation',
    source: 'Times of India',
    sourceFullName: 'The Times of India',
    timestamp: '36m ago',
    publishedAtIso: new Date(Date.now() - 36 * 60000).toISOString(),
    category: 'Geopolitics & Policy',
    sentiment: 'Neutral',
    impactScore: 7,
    summary:
      'Market regulator SEBI raised minimum index derivative contract sizes and mandated real-time margin monitoring across NSE and BSE clearing members.',
    portfolioEffect:
      'Reduces intraday speculative noise on expiry days, improving price discovery and lowering volatility drag for long-term NIFTY 50 SIP investors.',
    actionableAdvice:
      'Keep 90%+ of equity wealth in cash-settled Index Funds and blue-chip compounders (TCS, HDFCBANK) instead of short-term derivatives.',
    affectedTickers: ['NIFTY50', 'SENSEX', 'HDFCBANK'],
    url: 'https://timesofindia.indiatimes.com/business/markets',
  },
  {
    id: 'in-news-4',
    region: 'india',
    headline: 'NIFTY IT Index Advances 2.1% as TCS Wins Multi-Year European Cloud & AI Transformation Mandate',
    source: 'The Hindu',
    sourceFullName: 'The Hindu',
    timestamp: '54m ago',
    publishedAtIso: new Date(Date.now() - 54 * 60000).toISOString(),
    category: 'Tech',
    sentiment: 'Bullish',
    impactScore: 8,
    summary:
      'Tata Consultancy Services reported a $1.4B total contract value expansion in enterprise AI modernization, lifting Indian Tier-1 IT exporters on NSE.',
    portfolioEffect:
      'Strengthens your 14% TCS allocation and provides a natural USD-revenue currency hedge if INR experiences mild FX softness.',
    actionableAdvice:
      'Hold target 14% TCS allocation; trim only if IT sector drift exceeds +3% above your IPS rebalancing threshold.',
    affectedTickers: ['TCS', 'NIFTY50'],
    url: 'https://www.thehindu.com/business/Industry/',
  },
  {
    id: 'in-news-5',
    region: 'india',
    headline: 'FII Net Selling Offset by Record ₹24,800 Crore Monthly Domestic SIP Inflows on NSE',
    source: 'Times of India',
    sourceFullName: 'The Times of India',
    timestamp: '1h 20m ago',
    publishedAtIso: new Date(Date.now() - 80 * 60000).toISOString(),
    category: 'Markets',
    sentiment: 'Neutral',
    impactScore: 7,
    summary:
      'Foreign institutional outflows amid global bond yield swings were fully absorbed by domestic mutual fund SIP inflows, keeping NIFTY 50 drawdowns shallow.',
    portfolioEffect:
      'Demonstrates structural domestic liquidity resilience, reducing downside tail risk in NIFTY 50 and Reliance holdings.',
    actionableAdvice:
      'Continue disciplined monthly SIP contributions (₹15,000–₹50,000/mo) to capture rupee-cost averaging during FII-driven dips.',
    affectedTickers: ['NIFTY50', 'RELIANCE', 'HDFCBANK'],
    url: 'https://timesofindia.indiatimes.com/business/markets',
  },
  {
    id: 'in-news-6',
    region: 'india',
    headline: 'Sovereign Gold Bond Secondary Tranches Trade at Premium Amid Festive & Geopolitical Demand',
    source: 'The Hindu',
    sourceFullName: 'The Hindu',
    timestamp: '2h 05m ago',
    publishedAtIso: new Date(Date.now() - 125 * 60000).toISOString(),
    category: 'Markets',
    sentiment: 'Bullish',
    impactScore: 6,
    summary:
      'Domestic investors accumulated Sovereign Gold Bonds (SGB) on NSE for tax-exempt maturity gains and 2.5% annual sovereign interest.',
    portfolioEffect:
      'Your 10% SGB sleeve provides tax-efficient inflation protection and cushions equity volatility during global geopolitical flare-ups.',
    actionableAdvice:
      'Maintain 8–10% portfolio allocation in SGBs as a core macro hedge rather than physical gold jewelry.',
    affectedTickers: ['SGB', 'IN10Y'],
    url: 'https://www.thehindu.com/business/markets/',
  },
];

const GLOBAL_INITIAL_FEED: NewsArticle[] = [
  {
    id: 'gl-news-1',
    region: 'global',
    headline: 'Federal Reserve Signals Measured Rate Cut Path Amid Sticky US Services Inflation',
    source: 'NYT',
    sourceFullName: 'The New York Times',
    timestamp: '4m ago',
    publishedAtIso: new Date(Date.now() - 4 * 60000).toISOString(),
    category: 'Central Banks',
    sentiment: 'Neutral',
    impactScore: 9,
    summary:
      'FOMC policy notes indicate officials favor gradual rate normalization until core PCE trends sustainably toward 2.0%, nudging 10-year US Treasury yields to 4.18%.',
    portfolioEffect:
      'Long-duration Treasuries see modest rate sensitivity while core US Treasury Bonds (BND) preserve attractive 4.5%+ carry.',
    actionableAdvice:
      'Keep 18% fixed-income anchor in US Treasury Bonds (BND) and avoid chasing speculative leverage ahead of next CPI print.',
    affectedTickers: ['BND', 'SPY', 'US10Y'],
    url: 'https://www.nytimes.com/section/business',
    isBreaking: true,
  },
  {
    id: 'gl-news-2',
    region: 'global',
    headline: 'US Trade Representatives Review Targeted Semiconductor & Clean-Tech Import Tariffs',
    source: 'CNN',
    sourceFullName: 'CNN Business',
    timestamp: '16m ago',
    publishedAtIso: new Date(Date.now() - 16 * 60000).toISOString(),
    category: 'Geopolitics & Policy',
    sentiment: 'Bearish',
    impactScore: 8,
    summary:
      'New bipartisan trade proposals target imported hardware supply chains, raising input-cost questions for multinational hardware assemblers ahead of Q1.',
    portfolioEffect:
      'Apple (AAPL) hardware margins could face 1.5–2.5% tariff sensitivity if supply-chain exemptions are narrowed.',
    actionableAdvice:
      'Hedge 4–5% of concentrated mega-cap hardware risk into US Treasury Bonds (BND) or SPDR Gold Trust (GLD).',
    affectedTickers: ['AAPL', 'SPY', 'GLD'],
    url: 'https://www.cnn.com/business',
    isBreaking: true,
  },
  {
    id: 'gl-news-3',
    region: 'global',
    headline: 'Microsoft & Cloud Hyperscalers Raise 2027 Enterprise AI Data-Center Capex by 18%',
    source: 'ABC News',
    sourceFullName: 'ABC News',
    timestamp: '34m ago',
    publishedAtIso: new Date(Date.now() - 34 * 60000).toISOString(),
    category: 'Tech',
    sentiment: 'Bullish',
    impactScore: 8,
    summary:
      'Strong enterprise AI copilot adoption drove upward revisions to cloud infrastructure spending, lifting S&P 500 technology leadership.',
    portfolioEffect:
      'Directly benefits Microsoft (MSFT) and broad S&P 500 ETF (SPY) earnings growth expectations.',
    actionableAdvice:
      'Maintain core SPY (42%) and MSFT (14%) weights; rebalance automatically only if equity drift exceeds +3.5%.',
    affectedTickers: ['MSFT', 'SPY', 'AAPL'],
    url: 'https://abcnews.go.com/Business',
  },
  {
    id: 'gl-news-4',
    region: 'global',
    headline: 'US Treasury Quarterly Refunding Keeps Long-Bond Auction Sizes Unchanged, Calming Markets',
    source: 'NYT',
    sourceFullName: 'The New York Times',
    timestamp: '58m ago',
    publishedAtIso: new Date(Date.now() - 58 * 60000).toISOString(),
    category: 'Markets',
    sentiment: 'Bullish',
    impactScore: 7,
    summary:
      'Predictable Treasury issuance eased primary-dealer supply concerns and compressed bond market volatility across the 10Y–30Y curve.',
    portfolioEffect:
      'Stabilizes stock-bond diversification so US Treasury Bonds (BND) continue cushioning equity drawdowns.',
    actionableAdvice:
      'Direct scheduled monthly contributions into BND and SPY according to your target risk bands.',
    affectedTickers: ['BND', 'SPY'],
    url: 'https://www.nytimes.com/section/business/economy',
  },
  {
    id: 'gl-news-5',
    region: 'global',
    headline: 'Maritime Corridor Risks & OPEC+ Supply Discipline Lift Crude Above $78/bbl',
    source: 'CNN',
    sourceFullName: 'CNN Business',
    timestamp: '1h 22m ago',
    publishedAtIso: new Date(Date.now() - 82 * 60000).toISOString(),
    category: 'Geopolitics & Policy',
    sentiment: 'Bearish',
    impactScore: 7,
    summary:
      'Energy shipping insurance surcharges and extended production caps revived headline inflation concerns across North American and European markets.',
    portfolioEffect:
      'Higher transport costs can nudge headline CPI higher, underscoring the value of a 5–10% Gold (GLD) real-asset hedge.',
    actionableAdvice:
      'Verify SPDR Gold Trust (GLD) remains near target allocation to offset geopolitical energy shocks.',
    affectedTickers: ['GLD', 'SPY', 'BND'],
    url: 'https://www.cnn.com/markets',
  },
  {
    id: 'gl-news-6',
    region: 'global',
    headline: 'Apple Services Revenue Hits All-Time Record, Offsetting Slower Handset Upgrades',
    source: 'ABC News',
    sourceFullName: 'ABC News',
    timestamp: '2h 05m ago',
    publishedAtIso: new Date(Date.now() - 125 * 60000).toISOString(),
    category: 'Tech',
    sentiment: 'Bullish',
    impactScore: 7,
    summary:
      'High-margin recurring software and payments subscriptions accounted for over 28% of quarterly gross profit, reinforcing balance-sheet resilience.',
    portfolioEffect:
      'Supports your Apple (AAPL) and S&P 500 ETF (SPY) positions with durable free-cash-flow buybacks.',
    actionableAdvice:
      'Hold AAPL within diversified index weights; avoid over-concentration above 18% of total portfolio.',
    affectedTickers: ['AAPL', 'SPY'],
    url: 'https://abcnews.go.com/Technology',
  },
];

const LIVE_WIRE_BY_REGION: Record<
  Region,
  Omit<NewsArticle, 'id' | 'timestamp' | 'publishedAtIso'>[]
> = {
  india: [
    {
      region: 'india',
      headline: 'Parliament Clears Key Manufacturing & Semiconductor PLI Disbursement Tranche',
      source: 'Times of India',
      sourceFullName: 'The Times of India',
      category: 'Geopolitics & Policy',
      sentiment: 'Bullish',
      impactScore: 8,
      summary:
        'Cabinet approval fast-tracks domestic fab and electronics assembly subsidies, boosting NSE industrial and tech supply-chain sentiment.',
      portfolioEffect:
        'Supports domestic capex leaders inside NIFTY 50 and Reliance industrial ecosystems.',
      actionableAdvice:
        'Continue automated SIPs in NIFTY 50 Index Fund and avoid chasing single-session gap-ups.',
      affectedTickers: ['NIFTY50', 'RELIANCE', 'TCS'],
      url: 'https://timesofindia.indiatimes.com/business',
      isBreaking: true,
    },
    {
      region: 'india',
      headline: 'RBI Reports Record Forex Reserves Above $695B, Cushioning Rupee Against Global Volatility',
      source: 'The Hindu',
      sourceFullName: 'The Hindu',
      category: 'Central Banks',
      sentiment: 'Bullish',
      impactScore: 7,
      summary:
        'Strong external buffers help stabilize USD/INR near ₹84.40 despite elevated US Treasury yields.',
      portfolioEffect:
        'Lowers imported inflation pressure and stabilizes FII confidence in HDFC Bank and NIFTY 50 financials.',
      actionableAdvice:
        'Maintain balanced exposure across NIFTY 50 equities and Sovereign Gold Bonds (SGB).',
      affectedTickers: ['HDFCBANK', 'NIFTY50', 'SGB'],
      url: 'https://www.thehindu.com/business/Economy/',
      isBreaking: true,
    },
  ],
  global: [
    {
      region: 'global',
      headline: 'US Senate Finance Committee Advances Bi-Partisan R&D Tax Credit Restoration Bill',
      source: 'NYT',
      sourceFullName: 'The New York Times',
      category: 'Geopolitics & Policy',
      sentiment: 'Bullish',
      impactScore: 8,
      summary:
        'Proposed legislation restores immediate R&D expensing for domestic software and hardware innovators, improving free-cash-flow outlook.',
      portfolioEffect:
        'Direct tailwind for Microsoft (MSFT), Apple (AAPL), and S&P 500 ETF (SPY) earnings.',
      actionableAdvice:
        'Stay fully invested in SPY and MSFT core allocations while harvesting tax losses on underperforming lots.',
      affectedTickers: ['SPY', 'MSFT', 'AAPL'],
      url: 'https://www.nytimes.com/section/politics',
      isBreaking: true,
    },
    {
      region: 'global',
      headline: 'Major Central Banks Coordinate Cross-Border Liquidity Swap Lines Ahead of Year-End',
      source: 'ABC News',
      sourceFullName: 'ABC News',
      category: 'Central Banks',
      sentiment: 'Neutral',
      impactScore: 7,
      summary:
        'Federal Reserve, ECB, and Bank of England confirmed standing dollar liquidity facilities remain ample through Q1.',
      portfolioEffect:
        'Prevents year-end funding stress in US Treasury Bonds (BND) and global equity markets.',
      actionableAdvice:
        'Keep emergency liquidity in short-term Treasury instruments and maintain disciplined rebalancing.',
      affectedTickers: ['BND', 'SPY', 'GLD'],
      url: 'https://abcnews.go.com/Business',
      isBreaking: true,
    },
  ],
};

let liveCursorIndia = 0;
let liveCursorGlobal = 0;

export async function fetchFinancialNews(region: Region = 'india'): Promise<NewsArticle[]> {
  const endpoint = import.meta.env.VITE_NEWS_API_ENDPOINT as string | undefined;
  if (endpoint) {
    try {
      const res = await fetch(`${endpoint}?region=${region}`);
      if (res.ok) {
        const data = (await res.json()) as NewsArticle[];
        const allowedSources = REGION_NEWS_SOURCES[region];
        const filtered = data.filter((item) => allowedSources.includes(item.source));
        if (filtered.length > 0) {
          return filtered;
        }
      }
    } catch {
      // Fall back cleanly to region-specific institutional news feed
    }
  }
  return region === 'india' ? INDIA_INITIAL_FEED : GLOBAL_INITIAL_FEED;
}

export function pullSimulatedBreakingWire(
  current: NewsArticle[],
  region: Region = 'india'
): NewsArticle[] {
  const pool = LIVE_WIRE_BY_REGION[region];
  const idx = region === 'india' ? liveCursorIndia++ : liveCursorGlobal++;
  const template = pool[idx % pool.length];

  if (current.some((n) => n.headline === template.headline)) {
    return current;
  }

  const newArticle: NewsArticle = {
    ...template,
    id: `${region}-live-${Date.now()}`,
    timestamp: 'Just now',
    publishedAtIso: new Date().toISOString(),
  };

  return [newArticle, ...current];
}

export function generateAiAdvisorReply(
  question: string,
  newsFeed: NewsArticle[],
  profile: UserFinancialProfile | null,
  region: Region = 'india'
): { text: string; tickers: string[] } {
  const q = question.toLowerCase();
  const risk = profile?.riskTolerance ?? 'Balanced';
  const horizon = profile?.goalHorizon ?? 'Both';
  const yearsToRetire = profile
    ? Math.max(1, profile.targetRetirementAge - profile.age)
    : 28;
  const goalDisplay = profile
    ? formatCompactCurrency(profile.retirementGoalAmount, region)
    : region === 'india'
    ? '₹1.50 Cr'
    : '$1.50M';

  if (region === 'india') {
    if (q.includes('rbi') || q.includes('repo') || q.includes('rate') || q.includes('inflation')) {
      return {
        text: `Based on Times of India & The Hindu coverage of the RBI holding the repo rate at 6.50% (Neutral stance) and your ${risk} profile (${horizon} horizon, ${goalDisplay} goal): Indian private banks like HDFCBANK benefit from lower funding stress, while Sovereign Gold Bonds (SGB) and G-Sec debt lock in attractive real yields ahead of any easing cycle.`,
        tickers: ['HDFCBANK', 'NIFTY50', 'SGB'],
      };
    }

    if (q.includes('budget') || q.includes('sebi') || q.includes('tax') || q.includes('fii') || q.includes('sip')) {
      return {
        text: `With ₹11.11L Cr Union Budget infrastructure capex and SEBI tightening F&O speculation, structural domestic SIP inflows (₹24,800 Cr/mo) continue cushioning NIFTY 50 dips. For your ${yearsToRetire}-year runway, stay disciplined with monthly SIPs into NIFTY 50 Index Fund and Reliance Industries while utilizing your ₹1.25L annual LTCG tax-harvesting exemption.`,
        tickers: ['NIFTY50', 'RELIANCE', 'TCS'],
      };
    }

    if (q.includes('gold') || q.includes('sgb') || q.includes('tcs') || q.includes('it')) {
      return {
        text: `TCS's $1.4B European AI cloud win strengthens your IT sleeve, while Sovereign Gold Bonds (SGB) provide 2.5% interest plus tax-free maturity appreciation. For a ${risk} investor targeting ${goalDisplay}, keeping 8–10% in SGBs balances equity volatility cleanly.`,
        tickers: ['TCS', 'SGB', 'NIFTY50'],
      };
    }

    const topHeadline = newsFeed[0];
    return {
      text: `Evaluating live Indian market wires from Times of India & The Hindu—including "${
        topHeadline?.headline ?? 'RBI policy guidance'
      }"—for your ${risk} portfolio (${yearsToRetire} yrs to retirement, ${goalDisplay} goal): keep core equity compounding via NIFTY 50 Index Fund, Reliance, TCS, and HDFC Bank, and maintain 8–10% Sovereign Gold Bonds (SGB) for macro resilience.`,
      tickers: ['NIFTY50', 'RELIANCE', 'SGB'],
    };
  }

  // Global Region Replies
  if (q.includes('tariff') || q.includes('trade') || q.includes('geopolit') || q.includes('cnn')) {
    return {
      text: `Based on CNN & NYT coverage of US tariff reviews (Impact 8/10) and your ${risk} profile (${horizon} horizon, ${goalDisplay} goal): multinational hardware names like AAPL face mild margin sensitivity. Keep international/hardware concentration bounded and buffer 5–10% with US Treasury Bonds (BND) and Gold (GLD).`,
      tickers: ['AAPL', 'BND', 'GLD'],
    };
  }

  if (q.includes('fed') || q.includes('rate') || q.includes('inflation') || q.includes('bond')) {
    return {
      text: `With the Federal Reserve signaling a measured rate path (per NYT, Impact 9/10), your 18% US Treasury Bonds (BND) sleeve captures ~4.5% income carry while protecting against equity drawdowns across your ${yearsToRetire}-year horizon.`,
      tickers: ['BND', 'SPY', 'GLD'],
    };
  }

  if (q.includes('tech') || q.includes('msft') || q.includes('aapl') || q.includes('ai')) {
    return {
      text: `ABC News & market wires highlight +18% higher hyperscaler AI capex benefiting MSFT and SPY. For a ${risk} investor targeting ${goalDisplay}, stay invested in SPY, AAPL, and MSFT while trimming drift >3.5% into BND.`,
      tickers: ['MSFT', 'AAPL', 'SPY'],
    };
  }

  const topHeadline = newsFeed[0];
  return {
    text: `Evaluating live Global wires from NYT, CNN & ABC News—including "${
      topHeadline?.headline ?? 'Federal Reserve guidance'
    }"—for your ${risk} portfolio (${yearsToRetire} yrs to retirement, ${goalDisplay} goal): anchor growth in SPY, AAPL, and MSFT while maintaining BND and GLD buffers for policy shocks.`,
    tickers: ['SPY', 'BND', 'GLD'],
  };
}
