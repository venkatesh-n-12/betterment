import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCheck,
  Clock,
  Settings2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AlertSettings, LossAlertItem } from '../types';
import {
  apiCheckLossAlerts,
  apiGetAlerts,
  apiGetVapidPublicKey,
  apiMarkAlertsRead,
  apiSaveAlertSettings,
  apiSubscribePush,
} from '../services/apiClient';
import { playAlertSound, unlockAlertAudio } from '../utils/alertAudio';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

const DEFAULT_SETTINGS: AlertSettings = {
  enabled: true,
  dailyDropPct: 5,
  avgBuyDropPct: 10,
  portfolioDropPct: 3,
  muted: false,
  quietStart: '22:00',
  quietEnd: '08:00',
};

function isQuietNow(settings: AlertSettings): boolean {
  if (!settings.quietStart || !settings.quietEnd || settings.quietStart === settings.quietEnd) {
    return false;
  }
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = settings.quietStart.split(':').map(Number);
  const [eh, em] = settings.quietEnd.split(':').map(Number);
  const start = sh * 60 + sm;
  const end = eh * 60 + em;
  return start < end ? nowMin >= start && nowMin < end : nowMin >= start || nowMin < end;
}

export const LossAlertsPanel: React.FC = () => {
  const [alerts, setAlerts] = useState<LossAlertItem[]>([]);
  const [settings, setSettings] = useState<AlertSettings>(DEFAULT_SETTINGS);
  const [showSettings, setShowSettings] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const seenIdsRef = useRef<Set<string>>(new Set());

  const notifyAlert = useCallback(
    (item: LossAlertItem, currentSettings: AlertSettings) => {
      if (currentSettings.muted || isQuietNow(currentSettings)) return;
      void playAlertSound();

      if (
        typeof document !== 'undefined' &&
        document.hidden &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(`Betterment AI Price Notice (${item.symbol})`, {
            body: item.message,
            tag: `${item.region}-${item.ruleType}-${item.symbol}`,
          });
        } catch {
          // Service worker handles background push when app is closed
        }
      }
    },
    []
  );

  const loadAlerts = useCallback(async () => {
    try {
      const data = await apiGetAlerts();
      setSettings(data.settings);
      setAlerts(() => {
        for (const a of data.alerts) {
          if (!a.isRead && !seenIdsRef.current.has(a.id) && seenIdsRef.current.size > 0) {
            notifyAlert(a, data.settings);
          }
          seenIdsRef.current.add(a.id);
        }
        return data.alerts;
      });
    } catch {
      // Non-fatal if offline
    }
  }, [notifyAlert]);

  useEffect(() => {
    void loadAlerts();
    const timer = window.setInterval(() => {
      void apiCheckLossAlerts().catch(() => {});
      void loadAlerts();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [loadAlerts]);

  const handleEnableAlerts = async () => {
    const unlocked = await unlockAlertAudio();
    setAudioUnlocked(unlocked);

    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported');
      setStatusNote('In-app banners and sound are enabled. Browser notifications are not supported on this device.');
      return;
    }

    const perm = await Notification.requestPermission();
    setPermission(perm);

    if (perm === 'denied') {
      setStatusNote(
        'Browser notifications are blocked in your browser settings. You will still see calm red banners and hear in-app sounds while the tab is open.'
      );
      return;
    }

    if (perm === 'granted') {
      setStatusNote('Notifications and alert sound enabled.');
      // Register service worker & subscribe to Web Push for closed-app alerts
      if ('serviceWorker' in navigator && 'PushManager' in window) {
        try {
          const reg = await navigator.serviceWorker.register('/sw.js');
          const { publicKey } = await apiGetVapidPublicKey();
          if (publicKey) {
            const sub = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(publicKey) as unknown as ArrayBuffer,
            });
            await apiSubscribePush(sub.toJSON());
            setStatusNote('Notifications, sound, and background Web Push alerts are active.');
          }
        } catch {
          setStatusNote('Browser notifications and sound are active. Background Web Push could not register here.');
        }
      }
    }
  };

  const handleSaveSettings = async (patch: Partial<AlertSettings>) => {
    setSaving(true);
    try {
      const next = { ...settings, ...patch };
      setSettings(next);
      const res = await apiSaveAlertSettings(next);
      setSettings(res.settings);
    } finally {
      setSaving(false);
    }
  };

  const handleDismissAll = async () => {
    setAlerts((prev) => prev.map((a) => ({ ...a, isRead: true })));
    try {
      await apiMarkAlertsRead();
    } catch {
      // Ignore transient error
    }
  };

  const unreadAlerts = alerts.filter((a) => !a.isRead);

  return (
    <div className="space-y-3">
      {/* Calm Red Banner for Unread Loss Alerts */}
      {unreadAlerts.length > 0 && (
        <div
          role="alert"
          className="rounded-2xl bg-[#FEF2F2] dark:bg-[#EF4444]/15 border border-[#FCA5A5] dark:border-[#EF4444]/40 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#DC2626] dark:text-[#EF4444] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold text-[#991B1B] dark:text-red-200">
                  Price Loss Notice ({unreadAlerts.length})
                </span>
              </div>
              <p className="text-xs text-[#7F1D1D] dark:text-red-100 leading-relaxed">
                {unreadAlerts[0].message}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleDismissAll()}
            className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#111827] border border-[#FCA5A5] text-xs font-bold text-[#991B1B] dark:text-red-200 hover:bg-red-50 transition-colors shrink-0"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Mark read</span>
          </button>
        </div>
      )}

      {/* Compact Control Bar */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
            {settings.enabled ? (
              <Bell className="w-4 h-4 text-[#1B6BC2]" />
            ) : (
              <BellOff className="w-4 h-4 text-slate-400" />
            )}
            <span>Loss Alerts</span>
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Day -{settings.dailyDropPct}% • Avg -{settings.avgBuyDropPct}% • Portfolio -{settings.portfolioDropPct}%
          </span>
          {settings.muted && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-[#0B1120] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#1F2937]">
              Muted
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleEnableAlerts()}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
              permission === 'granted' && audioUnlocked
                ? 'bg-[#10B981]/15 text-[#059669] border border-[#10B981]/30'
                : 'bg-[#1B6BC2] hover:bg-[#13549D] text-white'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>
              {permission === 'granted' && audioUnlocked ? 'Alerts Enabled' : 'Enable alerts'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleSaveSettings({ muted: !settings.muted })}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-[#1F2937] bg-slate-50 dark:bg-[#0B1120] text-xs font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1"
            title={settings.muted ? 'Unmute alert sound' : 'Mute alert sound'}
          >
            {settings.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>{settings.muted ? 'Muted' : 'Sound'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-[#1F2937] bg-slate-50 dark:bg-[#0B1120] text-xs font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>History ({alerts.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-[#1F2937] bg-slate-50 dark:bg-[#0B1120] text-xs font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>Settings</span>
          </button>
        </div>
      </div>

      {/* Permission Explanation / Status Note */}
      {(permission === 'denied' || statusNote) && (
        <div className="px-3.5 py-2.5 rounded-xl bg-[#F0F6FC] dark:bg-[#0B1120] border border-blue-200 dark:border-[#1F2937] text-xs text-slate-700 dark:text-slate-300 flex items-start justify-between gap-2">
          <span>
            {permission === 'denied'
              ? 'Browser notification permission is denied. To enable background alerts, allow notifications for this site in your browser settings. In-app banners and sounds still work here.'
              : statusNote}
          </span>
          {statusNote && (
            <button
              type="button"
              onClick={() => setStatusNote(null)}
              className="text-slate-400 hover:text-slate-600"
              aria-label="Dismiss note"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Settings Panel */}
      {showSettings && (
        <div className="p-4 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-slate-900 dark:text-white">Loss Alert Settings</h4>
            <label className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.enabled}
                onChange={(e) => void handleSaveSettings({ enabled: e.target.checked })}
                className="rounded border-slate-300"
              />
              <span>Alerts On</span>
            </label>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <label className="space-y-1">
              <span className="text-slate-500 block">Stock daily drop (%)</span>
              <input
                type="number"
                min="0.5"
                max="90"
                step="0.5"
                value={settings.dailyDropPct}
                onChange={(e) => void handleSaveSettings({ dailyDropPct: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white dark:bg-[#0B1120] dark:border-[#1F2937] tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500 block">From avg buy (%)</span>
              <input
                type="number"
                min="0.5"
                max="90"
                step="0.5"
                value={settings.avgBuyDropPct}
                onChange={(e) => void handleSaveSettings({ avgBuyDropPct: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white dark:bg-[#0B1120] dark:border-[#1F2937] tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500 block">Portfolio daily (%)</span>
              <input
                type="number"
                min="0.5"
                max="90"
                step="0.5"
                value={settings.portfolioDropPct}
                onChange={(e) => void handleSaveSettings({ portfolioDropPct: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white dark:bg-[#0B1120] dark:border-[#1F2937] tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500 block">Quiet start</span>
              <input
                type="time"
                value={settings.quietStart}
                onChange={(e) => void handleSaveSettings({ quietStart: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white dark:bg-[#0B1120] dark:border-[#1F2937] tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500 block">Quiet end</span>
              <input
                type="time"
                value={settings.quietEnd}
                onChange={(e) => void handleSaveSettings({ quietEnd: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white dark:bg-[#0B1120] dark:border-[#1F2937] tabular-nums"
              />
            </label>
          </div>
          {saving && <p className="text-[11px] text-slate-400">Saving settings...</p>}
        </div>
      )}

      {/* Alert History */}
      {showHistory && (
        <div className="p-4 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Alert History
          </h4>
          {alerts.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              No loss alerts triggered yet. Alerts fire only on fresh prices during open market hours.
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {alerts.map((a) => (
                <div
                  key={a.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] text-xs space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {a.symbol} • {a.lossPct.toFixed(2)}%
                    </span>
                    <span className="text-[10px] text-slate-400 tabular-nums">
                      {a.marketStatus} • {new Date(a.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{a.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
