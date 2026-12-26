import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, 'data');
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'betterment.db');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('user', 'admin')),
    created_at TEXT NOT NULL,
    last_login TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS financial_profiles (
    user_id TEXT PRIMARY KEY,
    age INTEGER NOT NULL,
    target_retirement_age INTEGER NOT NULL,
    retirement_goal_amount REAL NOT NULL,
    investment_min REAL NOT NULL,
    investment_max REAL NOT NULL,
    investment_frequency TEXT NOT NULL,
    risk_tolerance TEXT NOT NULL,
    goal_horizon TEXT NOT NULL,
    selected_goals_json TEXT NOT NULL,
    onboarding_completed INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS holdings (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    region TEXT NOT NULL CHECK(region IN ('india', 'global')),
    symbol TEXT NOT NULL,
    name TEXT NOT NULL,
    asset_class TEXT NOT NULL,
    quantity REAL NOT NULL,
    avg_price REAL NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(user_id, region, symbol),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS trade_orders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    region TEXT NOT NULL CHECK(region IN ('india', 'global')),
    symbol TEXT NOT NULL,
    name TEXT NOT NULL,
    side TEXT NOT NULL CHECK(side IN ('BUY', 'SELL')),
    order_type TEXT NOT NULL,
    quantity REAL NOT NULL,
    price REAL NOT NULL,
    total_amount REAL NOT NULL,
    rationale TEXT NOT NULL,
    goal_tag TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS admin_feedback (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    recommendation TEXT NOT NULL,
    category TEXT NOT NULL,
    priority TEXT NOT NULL,
    impact_estimate TEXT NOT NULL,
    affected_asset TEXT NOT NULL,
    dataset_name TEXT NOT NULL,
    published_at TEXT NOT NULL,
    published_by TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS dataset_records (
    id TEXT PRIMARY KEY,
    file_name TEXT NOT NULL,
    file_size TEXT NOT NULL,
    file_type TEXT NOT NULL,
    records_processed INTEGER NOT NULL,
    anomalies_detected INTEGER NOT NULL,
    insights_generated INTEGER NOT NULL,
    uploaded_at TEXT NOT NULL,
    status TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS api_keys (
    key_name TEXT PRIMARY KEY,
    key_value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS alert_settings (
    user_id TEXT PRIMARY KEY,
    enabled INTEGER NOT NULL DEFAULT 1,
    daily_drop_pct REAL NOT NULL DEFAULT 5,
    avg_buy_drop_pct REAL NOT NULL DEFAULT 10,
    portfolio_drop_pct REAL NOT NULL DEFAULT 3,
    muted INTEGER NOT NULL DEFAULT 0,
    quiet_start TEXT NOT NULL DEFAULT '22:00',
    quiet_end TEXT NOT NULL DEFAULT '08:00',
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS loss_alerts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    region TEXT NOT NULL CHECK(region IN ('india', 'global')),
    rule_type TEXT NOT NULL CHECK(rule_type IN ('DAILY_DROP', 'AVG_BUY_DROP', 'PORTFOLIO_DROP')),
    symbol TEXT NOT NULL,
    name TEXT NOT NULL,
    alert_date TEXT NOT NULL,
    loss_pct REAL NOT NULL,
    loss_amount REAL NOT NULL,
    price REAL NOT NULL,
    currency TEXT NOT NULL,
    price_time TEXT,
    market_status TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS push_subscriptions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    endpoint TEXT UNIQUE NOT NULL,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const hashBuf = Buffer.from(hash, 'hex');
  return derived.length === hashBuf.length && crypto.timingSafeEqual(derived, hashBuf);
}

// Seed default demo users, sample holdings, admin feedback & datasets if empty
function seedDatabase() {
  const now = new Date().toISOString();

  const existingFeedbackCount = db.prepare('SELECT COUNT(*) as c FROM admin_feedback').get().c;
  if (existingFeedbackCount === 0) {
    const insertFb = db.prepare(`
      INSERT INTO admin_feedback (id, title, summary, recommendation, category, priority, impact_estimate, affected_asset, dataset_name, published_at, published_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertFb.run(
      'fb-seed-1',
      'NIFTY 50 Large-Cap Drift Overweight (+4.2%)',
      'Q4 NSE institutional drift telemetry shows NIFTY 50 & Private Bank exposures exceeded policy bands by 4.2% following strong domestic FII/DII inflows.',
      'Rebalance 3.5% from overweight large-cap equities into Sovereign Gold Bonds (SGB) and Short-Duration G-Sec Liquid Funds to lock in Sharpe-optimal risk balance.',
      'Asset Drift',
      'Action Needed',
      '-1.4% Portfolio Volatility',
      'NIFTY 50 / HDFC Bank',
      'NSE_Institutional_Drift_Q4.csv',
      new Date(Date.now() - 1000 * 60 * 48).toISOString(),
      'India Portfolio Risk Desk'
    );
    insertFb.run(
      'fb-seed-2',
      'Direct Mutual Fund TER Optimization Window',
      'Cross-folio expense screening detected legacy regular-plan fund tranches carrying 1.15% TER where Direct Index equivalents trade at 0.18%.',
      'Switch non-lock-in sleeves into Direct NIFTY 50 Index tranches to capture an estimated ₹24,800 / yr net compounding alpha.',
      'Fee Optimization',
      'Optimization',
      '+₹24,800 / yr Net Alpha',
      'Core Equity & Debt Sleeves',
      'SEBI_TER_Benchmark_2026.json',
      new Date(Date.now() - 1000 * 60 * 190).toISOString(),
      'Betterment India Quant Desk'
    );
    insertFb.run(
      'fb-seed-3',
      'SEBI Suitability & LTCG Tax-Harvesting Active',
      'Automated Indian tax-harvesting monitor verified ₹1.25L annual Section 112A LTCG exemption utilization across equity holdings without wash-trade overlap.',
      'No manual action needed. Scheduled SIPs remain compliant with SEBI investment adviser suitability bands.',
      'Tax-Loss Harvesting',
      'On Track',
      '+₹15,625 Est. Tax Savings',
      'Reliance / TCS / NIFTY 50',
      'SEBI_Suitability_Audit_Dec.pdf',
      new Date(Date.now() - 1000 * 60 * 420).toISOString(),
      'Compliance & Tax Automation'
    );
  }

  const existingDsCount = db.prepare('SELECT COUNT(*) as c FROM dataset_records').get().c;
  if (existingDsCount === 0) {
    const insertDs = db.prepare(`
      INSERT INTO dataset_records (id, file_name, file_size, file_type, records_processed, anomalies_detected, insights_generated, uploaded_at, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertDs.run(
      'ds-1',
      'NSE_Institutional_Drift_Q4.csv',
      '2.4 MB',
      'CSV',
      14820,
      3,
      3,
      new Date(Date.now() - 1000 * 60 * 50).toISOString(),
      'Published'
    );
    insertDs.run(
      'ds-2',
      'SEBI_TER_Benchmark_2026.json',
      '840 KB',
      'JSON',
      4210,
      2,
      2,
      new Date(Date.now() - 1000 * 60 * 195).toISOString(),
      'Published'
    );
    insertDs.run(
      'ds-3',
      'SEBI_Suitability_Audit_Dec.pdf',
      '1.7 MB',
      'PDF',
      9340,
      0,
      1,
      new Date(Date.now() - 1000 * 60 * 425).toISOString(),
      'Published'
    );
  }

  // Seed demo user & demo admin accounts
  const demoUser = db.prepare('SELECT id FROM users WHERE id = ?').get('demo-user-01');
  if (!demoUser) {
    db.prepare(
      'INSERT INTO users (id, name, email, password_hash, role, created_at, last_login) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run('demo-user-01', 'Aarav Sharma', 'aarav.sharma@wealth.in', hashPassword('demo1234'), 'user', now, now);

    db.prepare(`
      INSERT INTO financial_profiles (user_id, age, target_retirement_age, retirement_goal_amount, investment_min, investment_max, investment_frequency, risk_tolerance, goal_horizon, selected_goals_json, onboarding_completed, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'demo-user-01',
      29,
      58,
      25000000,
      15000,
      50000,
      'monthly',
      'Balanced',
      'Both',
      JSON.stringify(['Home Down Payment', 'Early Retirement', 'Wealth Compounding']),
      1,
      now,
      now
    );
  }

  const demoAdmin = db.prepare('SELECT id FROM users WHERE id = ?').get('demo-admin-01');
  if (!demoAdmin) {
    db.prepare(
      'INSERT INTO users (id, name, email, password_hash, role, created_at, last_login) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      'demo-admin-01',
      'Vikramaditya Rao (CIO)',
      'cio@betterment-ai.in',
      hashPassword('admin1234'),
      'admin',
      now,
      now
    );
  }
}

seedDatabase();
