import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import dotenv from 'dotenv';
import { db } from '../db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const vapidPath = path.resolve(__dirname, '../secrets/vapid.env');

let webPushModule = null;
let vapidKeys = null;
let loadAttempted = false;

async function ensureWebPush() {
  if (loadAttempted) return webPushModule;
  loadAttempted = true;
  try {
    const mod = await import('web-push');
    webPushModule = mod.default || mod;
  } catch {
    webPushModule = null;
  }
  return webPushModule;
}

function loadOrCreateVapidKeys() {
  if (vapidKeys) return vapidKeys;

  if (fs.existsSync(vapidPath)) {
    const parsed = dotenv.parse(fs.readFileSync(vapidPath, 'utf8'));
    if (parsed.VAPID_PUBLIC_KEY && parsed.VAPID_PRIVATE_KEY) {
      vapidKeys = {
        publicKey: parsed.VAPID_PUBLIC_KEY.trim(),
        privateKey: parsed.VAPID_PRIVATE_KEY.trim(),
        subject: (parsed.VAPID_SUBJECT || 'mailto:alerts@betterment-ai.local').trim(),
      };
      return vapidKeys;
    }
  }

  return null;
}

export async function initVapidKeys() {
  const existing = loadOrCreateVapidKeys();
  const wp = await ensureWebPush();
  if (existing && wp) {
    wp.setVapidDetails(existing.subject, existing.publicKey, existing.privateKey);
    return existing;
  }

  if (wp) {
    const generated = wp.generateVAPIDKeys();
    const subject = 'mailto:alerts@betterment-ai.local';
    fs.mkdirSync(path.dirname(vapidPath), { recursive: true });
    fs.writeFileSync(
      vapidPath,
      `# Betterment AI - Server-Only VAPID Keys (Gitignored)\nVAPID_PUBLIC_KEY=${generated.publicKey}\nVAPID_PRIVATE_KEY=${generated.privateKey}\nVAPID_SUBJECT=${subject}\n`,
      'utf8'
    );
    vapidKeys = { publicKey: generated.publicKey, privateKey: generated.privateKey, subject };
    wp.setVapidDetails(subject, generated.publicKey, generated.privateKey);
    return vapidKeys;
  }

  return null;
}

export async function getVapidPublicKey() {
  const keys = await initVapidKeys();
  return keys ? keys.publicKey : null;
}

export function savePushSubscription(userId, subscription) {
  const endpoint = String(subscription?.endpoint || '').trim();
  const p256dh = String(subscription?.keys?.p256dh || '').trim();
  const auth = String(subscription?.keys?.auth || '').trim();
  if (!endpoint || !p256dh || !auth) {
    throw new Error('Invalid push subscription payload.');
  }

  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET
      user_id = excluded.user_id,
      p256dh = excluded.p256dh,
      auth = excluded.auth
  `).run(`psub-${crypto.randomUUID().slice(0, 8)}`, userId, endpoint, p256dh, auth, now);
}

export async function sendPushToUser(userId, payload) {
  const wp = await ensureWebPush();
  const keys = await initVapidKeys();
  if (!wp || !keys) return { sent: 0, available: false };

  const subs = db
    .prepare('SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?')
    .all(userId);
  if (subs.length === 0) return { sent: 0, available: true };

  let sent = 0;
  for (const sub of subs) {
    try {
      await wp.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        JSON.stringify(payload)
      );
      sent += 1;
    } catch (err) {
      if (err && (err.statusCode === 404 || err.statusCode === 410)) {
        db.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(sub.id);
      }
    }
  }
  return { sent, available: true };
}
