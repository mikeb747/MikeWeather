import React from 'react';
import { Clock, RefreshCw, RotateCcw, Wifi, WifiOff } from 'lucide-react';
import type { StationMode, SyncSession, SyncWatermark } from '../types/weather';
import { formatDuration, formatTimestamp } from '../lib/weatherSync';

interface WifiSyncPanelProps {
  stationMode: StationMode;
  onChangeStationMode: (mode: StationMode) => void;
  espUrl: string;
  onChangeEspUrl: (url: string) => void;
  wifiConnected: boolean;
  isSyncing: boolean;
  autoSyncOnReconnect: boolean;
  onToggleAutoSync: (enabled: boolean) => void;
  watermark: SyncWatermark;
  lastSession: SyncSession | null;
  storedCount: number;
  simPendingCount: number | null;
  errorMessage: string | null;
  onConnectAndSync: () => void;
  onDisconnect: () => void;
  onSyncNow: () => void;
  onSimulateGap: (minutes: number) => void;
  onSimulateReboot: () => void;
}

export const WifiSyncPanel: React.FC<WifiSyncPanelProps> = ({
  stationMode,
  onChangeStationMode,
  espUrl,
  onChangeEspUrl,
  wifiConnected,
  isSyncing,
  autoSyncOnReconnect,
  onToggleAutoSync,
  watermark,
  lastSession,
  storedCount,
  simPendingCount,
  errorMessage,
  onConnectAndSync,
  onDisconnect,
  onSyncNow,
  onSimulateGap,
  onSimulateReboot,
}) => {
  return (
    <section
      aria-label="Wi-Fi Connection and Incremental History Sync"
      className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-900 dark:text-slate-100">
              {wifiConnected ? (
                <Wifi className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <WifiOff className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              )}
              <span>
                {isSyncing
                  ? 'Syncing missed history…'
                  : wifiConnected
                    ? 'Connected to MikeWeather Wi-Fi'
                    : 'Disconnected from MikeWeather Wi-Fi'}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {stationMode === 'simulator' ? 'Simulated ESP-12e' : espUrl}
            </span>
            {watermark.lastEspSeq !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Watermark seq #{watermark.lastEspSeq}
                </span>
              </>
            )}
          </div>

          <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Automatic History Catch-Up on Wi-Fi Connect
          </h2>

          <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Each time this app connects to the ESP-12e access point, it queries{' '}
            <code className="font-mono text-xs text-slate-800 dark:text-slate-200">
              /history?after=&lt;seq&gt;
            </code>{' '}
            and{' '}
            <code className="font-mono text-xs text-slate-800 dark:text-slate-200">/data</code> to
            download only the sensor readings recorded since your last connection, deduplicate
            them, and retain up to 60 days locally.
          </p>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Last sync:{' '}
              <strong className="font-mono font-medium text-slate-800 dark:text-slate-200">
                {watermark.lastSyncedAtMs ? formatTimestamp(watermark.lastSyncedAtMs) : 'Never'}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Local archive:{' '}
              <strong className="font-mono font-medium tabular-nums text-slate-800 dark:text-slate-200">
                {storedCount} readings
              </strong>
            </span>
            {lastSession && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Last catch-up:{' '}
                  <strong className="font-mono font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
                    +{lastSession.addedCount} new
                  </strong>
                  {lastSession.timeAwaySec !== null && (
                    <span> ({formatDuration(lastSession.timeAwaySec)} away)</span>
                  )}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:min-w-[300px] lg:items-end">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => onChangeStationMode('simulator')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                stationMode === 'simulator'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Built-in ESP-12e
            </button>
            <button
              type="button"
              onClick={() => onChangeStationMode('esp-wifi')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                stationMode === 'esp-wifi'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Real ESP Wi-Fi
            </button>
          </div>

          {stationMode === 'esp-wifi' && (
            <div className="w-full max-w-xs">
              <label
                htmlFor="esp-endpoint-input"
                className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                ESP-12e Station URL
              </label>
              <input
                id="esp-endpoint-input"
                type="url"
                value={espUrl}
                onChange={(e) => onChangeEspUrl(e.target.value)}
                placeholder="http://192.168.4.1"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {wifiConnected ? (
              <>
                <button
                  type="button"
                  onClick={onSyncNow}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-slate-800 disabled:opacity-50 dark:bg-sky-600 dark:hover:bg-sky-500"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>{isSyncing ? 'Syncing…' : 'Sync History Now'}</span>
                </button>
                <button
                  type="button"
                  onClick={onDisconnect}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <WifiOff className="h-3.5 w-3.5" />
                  <span>Disconnect Wi-Fi</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onConnectAndSync}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-sky-700 disabled:opacity-50"
              >
                <Wifi className="h-3.5 w-3.5" />
                <span>
                  {isSyncing
                    ? 'Connecting & Downloading…'
                    : simPendingCount && simPendingCount > 0
                      ? `Connect & Download ${simPendingCount} Missed`
                      : 'Connect to MikeWeather & Sync'}
                </span>
              </button>
            )}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <input
              type="checkbox"
              checked={autoSyncOnReconnect}
              onChange={(e) => onToggleAutoSync(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
            <span>Auto-download history whenever Wi-Fi reconnects</span>
          </label>
        </div>
      </div>

      {stationMode === 'simulator' && (
        <div className="mt-5 flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <Clock className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            <span>
              {wifiConnected
                ? 'Disconnect Wi-Fi to simulate leaving range while the ESP-12e keeps logging every 5 minutes.'
                : simPendingCount && simPendingCount > 0
                  ? `ESP-12e has ${simPendingCount} new readings buffered since your last connection. Click Connect to download them.`
                  : 'While disconnected, advance the ESP-12e clock to queue missed readings, then reconnect.'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { label: '+30 min', mins: 30 },
              { label: '+2 hours', mins: 120 },
              { label: '+6 hours', mins: 360 },
              { label: '+18 hours', mins: 1080 },
            ].map((step) => (
              <button
                key={step.mins}
                type="button"
                disabled={wifiConnected || isSyncing}
                onClick={() => onSimulateGap(step.mins)}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-700 whitespace-nowrap transition-colors hover:border-slate-300 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {step.label}
              </button>
            ))}
            <button
              type="button"
              disabled={wifiConnected || isSyncing}
              onClick={onSimulateReboot}
              title="Simulate ESP-12e losing power so its RAM ring buffer resets"
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 whitespace-nowrap transition-colors hover:border-slate-300 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3 w-3" />
              <span>ESP Reboot</span>
            </button>
          </div>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {errorMessage}
        </div>
      )}
    </section>
  );
};
