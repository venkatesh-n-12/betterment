import crypto from 'node:crypto';
import { db } from '../db.js';
import { getQuotes } from './quoteService.js';
import { sendPushToUser } from './pushService.js';

const DEFAULT_SETTINGS = {
  enabled: true,
  dailyDropPct: 5,
  avgBuyDropPct: 10,
  portfolioDropPct: 3,
  muted: false,
  quietStart: '22:00',
  quietEnd: '08:00',
};

const REALERT_STEP_PCT = 5;

function parseTimeMinutes(hhmm) {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function isWithinQuietHours(settings, now = new Date()) {
  if (!settings?.quietStart || !settings?.quietEnd) return false;
  if (settings.quietStart === settings.quietEnd) return false;

  const nowMin = now.getHours() * 60 + now.getMinutes();
  const start = parseTimeMinutes(settings.quietStart);
  const end = parseTimeMinutes(settings.quietEnd);

  if (start < end) {
    return nowMin >= start && nowMin < end;
  }
  // Overnight range (e.g., 22:00 to 08:00)
  return nowMin >= start || nowMin < end;
}

export function getAlertSettings(userId) {
  const row = db.prepare('SELECT * FROM alert_settings WHERE user_id = ?').get(userId);
  if (!row) return { ...DEFAULT_SETTINGS, userId };
  return {
    userId: row.user_id,
    enabled: Boolean(row.enabled),
    dailyDropPct: Number(row.daily_drop_pct),
    avgBuyDropPct: Number(row.avg_buy_drop_pct),
    portfolioDropPct: Number(row.portfolio_drop_pct),
    muted: Boolean(row.muted),
    quietStart: row.quiet_start,
    quietEnd: row.quiet_end,
    updatedAt: row.updated_at,
  };
}

export function saveAlertSettings(userId, input = {}) {
  const prev = getAlertSettings(userId);
  const clampPct = (val, fallback) => {
    const n = Number(val);
    return Number.isFinite(n) && n >= 0.5 && n <= 90 ? Number(n.toFixed(2)) : fallback;
  };
  const cleanTime = (val, fallback) =>
    /^\d{2}:\d{2}$/.test(String(val || '')) ? String(val) : fallback;

  const next = {
    enabled: typeof input.enabled === 'boolean' ? input.enabled : prev.enabled,
    dailyDropPct: clampPct(input.dailyDropPct, prev.dailyDropPct),
    avgBuyDropPct: clampPct(input.avgBuyDropPct, prev.avgBuyDropPct),
    portfolioDropPct: clampPct(input.portfolioDropPct, prev.portfolioDropPct),
    muted: typeof input.muted === 'boolean' ? input.muted : prev.muted,
    quietStart: cleanTime(input.quietStart, prev.quietStart),
    quietEnd: cleanTime(input.quietEnd, prev.quietEnd),
  };

  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO alert_settings (
      user_id, enabled, daily_drop_pct, avg_buy_drop_pct, portfolio_drop_pct,
      muted, quiet_start, quiet_end, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      enabled = excluded.enabled,
      daily_drop_pct = excluded.daily_drop_pct,
      avg_buy_drop_pct = excluded.avg_buy_drop_pct,
      portfolio_drop_pct = excluded.portfolio_drop_pct,
      muted = excluded.muted,
      quiet_start = excluded.quiet_start,
      quiet_end = excluded.quiet_end,
      updated_at = excluded.updated_at
  `).run(
    userId,
    next.enabled ? 1 : 0,
    next.dailyDropPct,
    next.avgBuyDropPct,
    next.portfolioDropPct,
    next.muted ? 1 : 0,
    next.quietStart,
    next.quietEnd,
    now
  );

  return getAlertSettings(userId);
}

export function getUserLossAlerts(userId, limit = 40) {
  const rows = db
    .prepare('SELECT * FROM loss_alerts WHERE user_id = ? ORDER BY created_at DESC LIMIT ?')
    .all(userId, limit);

  return rows.map((r) => ({
    id: r.id,
    region: r.region,
    ruleType: r.rule_type,
    symbol: r.symbol,
    name: r.name,
    alertDate: r.alert_date,
    lossPct: Number(r.loss_pct),
    lossAmount: Number(r.loss_amount),
    price: Number(r.price),
    currency: r.currency,
    priceTime: r.price_time,
    marketStatus: r.market_status,
    message: r.message,
    isRead: Boolean(r.is_read),
    createdAt: r.created_at,
  }));
}

export function markAllAlertsRead(userId) {
  db.prepare('UPDATE loss_alerts SET is_read = 1 WHERE user_id = ?').run(userId);
}

function formatMoney(amount, currency) {
  const sym = currency === 'INR' ? '₹' : '$';
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return `${sym}${Math.abs(amount).toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatPriceTime(iso) {
  if (!iso) return 'time unavailable';
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Pure deterministic rule evaluator (no LLM).
 * Returns candidate alerts for a single user & region.
 * Strictly ignores stale, missing, or closed-market prices.
 */
export function evaluateLossRules({
  holdings = [],
  quotesBySymbol = {},
  settings = DEFAULT_SETTINGS,
  region = 'india',
  existingAlertsToday = [],
  now = new Date(),
}) {
  if (!settings?.enabled) return [];

  const currency = region === 'india' ? 'INR' : 'USD';
  const alertDate = now.toISOString().slice(0, 10);

  // Deduplication helper: fire once per rule/symbol/day; re-alert only if loss grows by >= +5 percentage points
  const shouldFire = (ruleType, symbol, currentLossPct) => {
    const prior = existingAlertsToday
      .filter((a) => a.ruleType === ruleType && a.symbol === symbol && a.region === region)
      .sort((a, b) => Math.abs(b.lossPct) - Math.abs(a.lossPct))[0];
    if (!prior) return true;
    return Math.abs(currentLossPct) >= Math.abs(prior.lossPct) + REALERT_STEP_PCT;
  };

  const candidates = [];
  let totalPrevValue = 0;
  let totalCurrValue = 0;
  let latestPriceTime = null;
  let hasFreshPortfolioQuote = false;

  for (const h of holdings) {
    const qty = Number(h.quantity) || 0;
    const avgPrice = Number(h.avg_price ?? h.avgPrice) || 0;
    if (qty <= 0 || avgPrice <= 0) continue;

    const quote = quotesBySymbol[String(h.symbol).toUpperCase()];
    if (!quote || typeof quote.price !== 'number' || quote.price <= 0) continue;
    // Alert only on fresh prices during market hours — never on stale or closed market
    if (quote.isStale || quote.marketStatus !== 'Live') continue;

    const price = Number(quote.price);
    const prevClose = typeof quote.prevClose === 'number' && quote.prevClose > 0 ? quote.prevClose : null;
    const priceTime = quote.exchangeTimestamp || quote.fetchedAt || now.toISOString();

    if (!latestPriceTime || new Date(priceTime) > new Date(latestPriceTime)) {
      latestPriceTime = priceTime;
    }

    if (prevClose) {
      totalPrevValue += prevClose * qty;
      totalCurrValue += price * qty;
      hasFreshPortfolioQuote = true;

      const dayChangePct = ((price - prevClose) / prevClose) * 100;
      if (dayChangePct <= -settings.dailyDropPct && shouldFire('DAILY_DROP', h.symbol, dayChangePct)) {
        const lossAmount = Number(((prevClose - price) * qty).toFixed(2));
        const lossPct = Number(dayChangePct.toFixed(2));
        candidates.push({
          region,
          ruleType: 'DAILY_DROP',
          symbol: h.symbol,
          name: h.name || h.symbol,
          alertDate,
          lossPct,
          lossAmount,
          price,
          currency,
          priceTime,
          marketStatus: quote.marketStatus,
          message: `${h.name || h.symbol} is down ${Math.abs(lossPct).toFixed(2)}% today (${formatMoney(lossAmount, currency)}) at ${formatMoney(price, currency)} as of ${formatPriceTime(priceTime)}. This is an automated price notice for your review.`,
        });
      }
    }

    const avgBuyDropPct = ((price - avgPrice) / avgPrice) * 100;
    if (avgBuyDropPct <= -settings.avgBuyDropPct && shouldFire('AVG_BUY_DROP', h.symbol, avgBuyDropPct)) {
      const lossAmount = Number(((avgPrice - price) * qty).toFixed(2));
      const lossPct = Number(avgBuyDropPct.toFixed(2));
      candidates.push({
        region,
        ruleType: 'AVG_BUY_DROP',
        symbol: h.symbol,
        name: h.name || h.symbol,
        alertDate,
        lossPct,
        lossAmount,
        price,
        currency,
        priceTime,
        marketStatus: quote.marketStatus,
        message: `${h.name || h.symbol} is down ${Math.abs(lossPct).toFixed(2)}% from your average buy price (${formatMoney(lossAmount, currency)}) at ${formatMoney(price, currency)} as of ${formatPriceTime(priceTime)}. This is an automated price notice for your review.`,
      });
    }
  }

  // Portfolio-level daily drop rule (calculated separately per region)
  if (hasFreshPortfolioQuote && totalPrevValue > 0) {
    const portfolioDayPct = ((totalCurrValue - totalPrevValue) / totalPrevValue) * 100;
    if (
      portfolioDayPct <= -settings.portfolioDropPct &&
      shouldFire('PORTFOLIO_DROP', 'PORTFOLIO', portfolioDayPct)
    ) {
      const lossAmount = Number((totalPrevValue - totalCurrValue).toFixed(2));
      const lossPct = Number(portfolioDayPct.toFixed(2));
      candidates.push({
        region,
        ruleType: 'PORTFOLIO_DROP',
        symbol: 'PORTFOLIO',
        name: region === 'india' ? 'India Portfolio (₹)' : 'Global Portfolio ($)',
        alertDate,
        lossPct,
        lossAmount,
        price: Number(totalCurrValue.toFixed(2)),
        currency,
        priceTime: latestPriceTime,
        marketStatus: 'Live',
        message: `Your ${region === 'india' ? 'India' : 'Global'} portfolio is down ${Math.abs(lossPct).toFixed(2)}% today (${formatMoney(lossAmount, currency)}) with a current value of ${formatMoney(totalCurrValue, currency)} as of ${formatPriceTime(latestPriceTime)}. This is an automated notice for your review.`,
      });
    }
  }

  return candidates;
}

export async function runLossAlertCheckForUser(userId) {
  const settings = getAlertSettings(userId);
  if (!settings.enabled) return { created: 0, alerts: [] };

  const holdings = db
    .prepare('SELECT symbol, name, region, quantity, avg_price FROM holdings WHERE user_id = ? AND quantity > 0')
    .all(userId);
  if (holdings.length === 0) return { created: 0, alerts: [] };

  const symbols = Array.from(new Set(holdings.map((h) => String(h.symbol).toUpperCase())));
  const { quotes } = await getQuotes(symbols);
  const quotesBySymbol = {};
  for (const q of quotes) {
    quotesBySymbol[q.symbol.toUpperCase()] = q;
  }

  const today = new Date().toISOString().slice(0, 10);
  const existingRows = db
    .prepare('SELECT region, rule_type, symbol, loss_pct FROM loss_alerts WHERE user_id = ? AND alert_date = ?')
    .all(userId, today);
  const existingAlertsToday = existingRows.map((r) => ({
    region: r.region,
    ruleType: r.rule_type,
    symbol: r.symbol,
    lossPct: Number(r.loss_pct),
  }));

  const createdAlerts = [];
  const insertAlert = db.prepare(`
    INSERT INTO loss_alerts (
      id, user_id, region, rule_type, symbol, name, alert_date,
      loss_pct, loss_amount, price, currency, price_time, market_status, message, is_read, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
  `);

  for (const region of ['india', 'global']) {
    const regionHoldings = holdings.filter((h) => h.region === region);
    if (regionHoldings.length === 0) continue;

    const candidates = evaluateLossRules({
      holdings: regionHoldings,
      quotesBySymbol,
      settings,
      region,
      existingAlertsToday,
    });

    const quiet = isWithinQuietHours(settings);
    for (const c of candidates) {
      const id = `lalert-${crypto.randomUUID().slice(0, 8)}`;
      const createdAt = new Date().toISOString();
      insertAlert.run(
        id,
        userId,
        c.region,
        c.ruleType,
        c.symbol,
        c.name,
        c.alertDate,
        c.lossPct,
        c.lossAmount,
        c.price,
        c.currency,
        c.priceTime,
        c.marketStatus,
        c.message,
        createdAt
      );
      const saved = { id, ...c, isRead: false, createdAt };
      createdAlerts.push(saved);

      // Deliver Web Push if not muted & outside quiet hours
      if (!settings.muted && !quiet) {
        void sendPushToUser(userId, {
          title: `Betterment AI Price Notice (${c.symbol})`,
          body: c.message,
          tag: `${c.region}-${c.ruleType}-${c.symbol}`,
          url: '/',
        });
      }
    }
  }

  return { created: createdAlerts.length, alerts: createdAlerts };
}

let monitorTimer = null;

export function startLossAlertMonitor(intervalMs = 60_000) {
  if (monitorTimer) return;
  monitorTimer = setInterval(async () => {
    try {
      const users = db
        .prepare('SELECT DISTINCT user_id FROM holdings WHERE quantity > 0')
        .all();
      for (const u of users) {
        await runLossAlertCheckForUser(u.user_id);
      }
    } catch {
      // Keep monitor running cleanly
    }
  }, intervalMs);
  if (typeof monitorTimer.unref === 'function') monitorTimer.unref();
}
