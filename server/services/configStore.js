import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { db } from '../db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiKeysSecretsPath = path.resolve(__dirname, '../secrets/api_keys.env');

if (fs.existsSync(apiKeysSecretsPath)) {
  dotenv.config({ path: apiKeysSecretsPath, override: true });
}

export const MANAGED_KEY_NAMES = [
  'NEWSDATA_API_KEY',
  'FINNHUB_API_KEY',
  'GROWW_ACCESS_TOKEN',
  'GROWW_HISTORICAL_TOKEN',
  'GEMINI_API_KEY',
  'GEMINI_MODEL',
  'OPENAI_API_KEY',
  'NEWS_API_KEY',
  'MARKET_DATA_API_KEY',
  'MARKET_DATA_PROVIDER',
];

export function getApiKey(name) {
  const row = db.prepare('SELECT key_value FROM api_keys WHERE key_name = ?').get(name);
  if (row && row.key_value && row.key_value.trim().length > 0) {
    return row.key_value.trim();
  }
  const envVal = process.env[name];
  return envVal ? envVal.trim() : '';
}

export function setApiKeys(updates) {
  const now = new Date().toISOString();
  const upsert = db.prepare(`
    INSERT INTO api_keys (key_name, key_value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key_name) DO UPDATE SET key_value = excluded.key_value, updated_at = excluded.updated_at
  `);
  const del = db.prepare('DELETE FROM api_keys WHERE key_name = ?');

  for (const name of MANAGED_KEY_NAMES) {
    if (Object.prototype.hasOwnProperty.call(updates, name)) {
      const val = String(updates[name] ?? '').trim();
      if (val === '') {
        del.run(name);
      } else {
        upsert.run(name, val, now);
      }
    }
  }
}

export function maskSecret(val) {
  if (!val) return '';
  if (val.length <= 8) return '••••••••';
  return `${val.slice(0, 4)}••••${val.slice(-4)}`;
}

export function getApiKeysStatus() {
  const newsdata = getApiKey('NEWSDATA_API_KEY');
  const finnhub = getApiKey('FINNHUB_API_KEY') || (getApiKey('MARKET_DATA_PROVIDER') === 'finnhub' ? getApiKey('MARKET_DATA_API_KEY') : '');
  const groww = getApiKey('GROWW_ACCESS_TOKEN');
  const growwHistorical = getApiKey('GROWW_HISTORICAL_TOKEN');
  const gemini = getApiKey('GEMINI_API_KEY');
  const openai = getApiKey('OPENAI_API_KEY');
  const news = getApiKey('NEWS_API_KEY');
  const market = getApiKey('MARKET_DATA_API_KEY');
  const marketProvider = getApiKey('MARKET_DATA_PROVIDER') || 'alphavantage';

  return {
    NEWSDATA_API_KEY: {
      configured: Boolean(newsdata),
      masked: maskSecret(newsdata),
      source: db.prepare('SELECT 1 FROM api_keys WHERE key_name = ?').get('NEWSDATA_API_KEY')
        ? 'admin-ui'
        : newsdata
        ? 'secrets-env'
        : 'none',
    },
    FINNHUB_API_KEY: {
      configured: Boolean(finnhub),
      masked: maskSecret(finnhub),
      source: db.prepare('SELECT 1 FROM api_keys WHERE key_name = ?').get('FINNHUB_API_KEY')
        ? 'admin-ui'
        : finnhub
        ? 'secrets-env'
        : 'none',
    },
    GROWW_ACCESS_TOKEN: {
      configured: Boolean(groww),
      masked: maskSecret(groww),
      source: db.prepare('SELECT 1 FROM api_keys WHERE key_name = ?').get('GROWW_ACCESS_TOKEN')
        ? 'admin-ui'
        : groww
        ? 'secrets-env'
        : 'none',
    },
    GROWW_HISTORICAL_TOKEN: {
      configured: Boolean(growwHistorical),
      masked: maskSecret(growwHistorical),
      source: db.prepare('SELECT 1 FROM api_keys WHERE key_name = ?').get('GROWW_HISTORICAL_TOKEN')
        ? 'admin-ui'
        : growwHistorical
        ? 'secrets-env'
        : 'none',
    },
    GEMINI_API_KEY: {
      configured: Boolean(gemini),
      masked: maskSecret(gemini),
      source: db.prepare('SELECT 1 FROM api_keys WHERE key_name = ?').get('GEMINI_API_KEY')
        ? 'admin-ui'
        : gemini
        ? 'env'
        : 'none',
    },
    OPENAI_API_KEY: {
      configured: Boolean(openai),
      masked: maskSecret(openai),
      source: db.prepare('SELECT 1 FROM api_keys WHERE key_name = ?').get('OPENAI_API_KEY')
        ? 'admin-ui'
        : openai
        ? 'env'
        : 'none',
    },
    NEWS_API_KEY: {
      configured: Boolean(news),
      masked: maskSecret(news),
      source: db.prepare('SELECT 1 FROM api_keys WHERE key_name = ?').get('NEWS_API_KEY')
        ? 'admin-ui'
        : news
        ? 'env'
        : 'none',
    },
    MARKET_DATA_API_KEY: {
      configured: Boolean(market),
      masked: maskSecret(market),
      provider: marketProvider,
      source: db.prepare('SELECT 1 FROM api_keys WHERE key_name = ?').get('MARKET_DATA_API_KEY')
        ? 'admin-ui'
        : market
        ? 'env'
        : 'none',
    },
    activeProviders: {
      ai: gemini ? 'gemini-live' : openai ? 'openai-live' : 'quantitative-fallback',
      news: newsdata ? 'newsdata.io-live' : news ? 'newsapi-live' : 'unconfigured',
      marketData: finnhub
        ? 'finnhub-live'
        : groww
        ? 'groww-live'
        : market
        ? `${marketProvider}-live`
        : 'yahoo-finance-live',
    },
  };
}
